export const TREE_CONSTANTS = {
  CARD_W: 196,
  CARD_H: 108,
  COUPLE_GAP: 40,
  SIBLING_GAP: 28,
  TREE_GAP: 72,
  ROW_HEIGHT: 196,
};

export function computeFamilyTreeLayout({
  members = [],
  relationships = [],
  marriages = [],
  mode = 'full', // 'full' | 'ancestor' | 'descendant' | 'branch'
  focusMemberId = null,
  branchId = null,
  collapsedIds = new Set(),
}) {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  if (members.length === 0) {
    return { nodes: [], marriageEdges: [], parentEdges: [], generationRows: [], bounds: { width: 800, height: 400 } };
  }

  // Build adjacency maps
  const parentsOf = new Map();
  const childrenOf = new Map();
  const marriagesOf = new Map();

  for (const m of members) {
    parentsOf.set(m.id, []);
    childrenOf.set(m.id, []);
    marriagesOf.set(m.id, []);
  }

  for (const r of relationships) {
    if (memberMap.has(r.parent_id) && memberMap.has(r.child_id)) {
      parentsOf.get(r.child_id).push(r.parent_id);
      childrenOf.get(r.parent_id).push(r.child_id);
    }
  }

  for (const mr of marriages) {
    if (memberMap.has(mr.partner1_id) && memberMap.has(mr.partner2_id)) {
      marriagesOf.get(mr.partner1_id).push({ ...mr, spouseId: mr.partner2_id });
      marriagesOf.get(mr.partner2_id).push({ ...mr, spouseId: mr.partner1_id });
    }
  }

  // Helper: sort member ids chronologically by birth_date then id
  const sortIds = (ids) =>
    [...ids].sort((a, b) => {
      const ma = memberMap.get(a);
      const mb = memberMap.get(b);
      const da = ma?.birth_date || '9999';
      const db = mb?.birth_date || '9999';
      if (da !== db) return da.localeCompare(db);
      return a - b;
    });

  // ANCESTOR MODE: Bottom-up pedigree placed top-down (oldest ancestors at row 0)
  if (mode === 'ancestor') {
    const focus = memberMap.get(Number(focusMemberId)) || members[0];
    return computeAncestorLayout(focus, memberMap, parentsOf, marriagesOf);
  }

  // Filter member set for 'branch' or 'descendant' mode
  let allowedIds = new Set(members.map((m) => m.id));
  if (mode === 'branch' && branchId) {
    const bId = Number(branchId);
    const inBranch = new Set(members.filter((m) => m.branch_id === bId).map((m) => m.id));
    // Include spouses of branch members so couple units remain intact
    for (const id of [...inBranch]) {
      for (const mr of marriagesOf.get(id) || []) {
        inBranch.add(mr.spouseId);
      }
    }
    allowedIds = inBranch;
  } else if (mode === 'descendant') {
    const rootId = Number(focusMemberId) || members[0].id;
    const desc = new Set();
    const queue = [rootId];
    while (queue.length) {
      const curr = queue.shift();
      if (desc.has(curr) || !memberMap.has(curr)) continue;
      desc.add(curr);
      for (const mr of marriagesOf.get(curr) || []) desc.add(mr.spouseId);
      for (const cid of childrenOf.get(curr) || []) queue.push(cid);
    }
    allowedIds = desc;
  }

  // Determine roots for top-down tree
  let rootCandidates = [];
  if (mode === 'descendant') {
    const rId = Number(focusMemberId) || members[0].id;
    if (allowedIds.has(rId)) rootCandidates = [rId];
  } else {
    const noParentsInAllowed = members
      .filter((m) => allowedIds.has(m.id))
      .filter((m) => (parentsOf.get(m.id) || []).filter((p) => allowedIds.has(p)).length === 0);

    const rootSet = new Set();
    const handled = new Set();

    for (const m of noParentsInAllowed) {
      if (handled.has(m.id)) continue;
      const spouses = (marriagesOf.get(m.id) || []).filter((mr) => allowedIds.has(mr.spouseId));
      // If any spouse HAS parents inside allowedIds, skip m as a standalone root (m will appear with that spouse)
      const spouseHasParents = spouses.some(
        (mr) => (parentsOf.get(mr.spouseId) || []).filter((p) => allowedIds.has(p)).length > 0
      );
      if (spouseHasParents) {
        handled.add(m.id);
        continue;
      }
      // Prefer partner with earlier id (or male) as unit anchor when both have no parents
      rootSet.add(m.id);
      handled.add(m.id);
      for (const sp of spouses) handled.add(sp.spouseId);
    }
    rootCandidates = sortIds([...rootSet]);
  }

  const { CARD_W, CARD_H, COUPLE_GAP, SIBLING_GAP, TREE_GAP, ROW_HEIGHT } = TREE_CONSTANTS;
  const placed = new Map(); // memberId -> { x, y, member, row, hiddenDescendantsCount }
  const marriageEdges = [];
  const parentEdges = [];
  const visitedPrimary = new Set();

  function countDescendants(memberId, seen = new Set()) {
    let count = 0;
    for (const cid of childrenOf.get(memberId) || []) {
      if (!allowedIds.has(cid) || seen.has(cid)) continue;
      seen.add(cid);
      count += 1 + countDescendants(cid, seen);
    }
    return count;
  }

  // Build recursive layout unit for a primary person
  function buildUnit(primaryId, depth) {
    if (visitedPrimary.has(primaryId) || !allowedIds.has(primaryId)) {
      return null;
    }
    visitedPrimary.add(primaryId);

    const primary = memberMap.get(primaryId);
    const isCollapsed = collapsedIds.has(primaryId);

    // Get ordered spouses in allowedIds who aren't already placed as another primary
    const spouseMarriages = (marriagesOf.get(primaryId) || [])
      .filter((mr) => allowedIds.has(mr.spouseId) && !visitedPrimary.has(mr.spouseId));

    // Mark spouses as visited so they don't spawn duplicate subtrees
    for (const sm of spouseMarriages) {
      visitedPrimary.add(sm.spouseId);
    }

    // Group children by union (which spouse is the other parent)
    const allChildren = sortIds((childrenOf.get(primaryId) || []).filter((c) => allowedIds.has(c)));
    const assignedChildren = new Set();

    const unions = [];
    for (const sm of spouseMarriages) {
      const spouseId = sm.spouseId;
      const unionChildren = allChildren.filter((cid) => {
        if (assignedChildren.has(cid)) return false;
        const cParents = parentsOf.get(cid) || [];
        return cParents.includes(spouseId);
      });
      for (const cid of unionChildren) assignedChildren.add(cid);

      const childUnits = isCollapsed
        ? []
        : unionChildren.map((cid) => buildUnit(cid, depth + 1)).filter(Boolean);

      unions.push({
        marriage: sm,
        spouseId,
        childUnits,
      });
    }

    // Any children of primaryId without a tracked spouse in spouseMarriages
    const orphanChildren = allChildren.filter((cid) => !assignedChildren.has(cid));
    const singleChildUnits = isCollapsed
      ? []
      : orphanChildren.map((cid) => buildUnit(cid, depth + 1)).filter(Boolean);

    // Measure width of this unit
    let width = CARD_W;
    let coupleBlockW = CARD_W;
    if (unions.length === 1) {
      coupleBlockW = CARD_W * 2 + COUPLE_GAP;
    } else if (unions.length >= 2) {
      coupleBlockW = CARD_W * (1 + unions.length) + COUPLE_GAP * unions.length;
    }

    const allChildUnits = [...unions.flatMap((u) => u.childUnits), ...singleChildUnits];
    let childrenRowW = 0;
    if (unions.length >= 2) {
      // Measure each union's subtree width separately so subtrees align under their respective parents
      const unionWidths = unions.map((u) => {
        const cw = u.childUnits.length
          ? u.childUnits.reduce((acc, cu) => acc + cu.width, 0) + SIBLING_GAP * (u.childUnits.length - 1)
          : 0;
        return Math.max(CARD_W, cw);
      });
      const singleW = singleChildUnits.length
        ? singleChildUnits.reduce((acc, cu) => acc + cu.width, 0) + SIBLING_GAP * (singleChildUnits.length - 1)
        : 0;
      childrenRowW = unionWidths.reduce((a, b) => a + b, 0) + SIBLING_GAP * Math.max(0, unionWidths.length - 1) + (singleW ? singleW + SIBLING_GAP : 0);
    } else if (allChildUnits.length > 0) {
      childrenRowW = allChildUnits.reduce((acc, cu) => acc + cu.width, 0) + SIBLING_GAP * (allChildUnits.length - 1);
    }

    width = Math.max(coupleBlockW, childrenRowW);

    return {
      primaryId,
      primary,
      depth,
      isCollapsed,
      hiddenCount: isCollapsed ? countDescendants(primaryId) : 0,
      hasChildren: allChildren.length > 0,
      unions,
      singleChildUnits,
      coupleBlockW,
      width,
    };
  }

  function layoutUnit(unit, leftX) {
    const y = unit.depth * ROW_HEIGHT + 40;
    const centerX = leftX + unit.width / 2;

    if (unit.unions.length === 0) {
      // Single person centered
      const px = centerX - CARD_W / 2;
      placed.set(unit.primaryId, {
        id: unit.primaryId,
        member: unit.primary,
        x: px,
        y,
        row: unit.depth,
        hasChildren: unit.hasChildren,
        isCollapsed: unit.isCollapsed,
        hiddenCount: unit.hiddenCount,
        isPrimary: true,
      });

      layoutChildrenRow(unit.singleChildUnits, leftX, unit.width, centerX, y + CARD_H, 0, false, [unit.primaryId]);
      return centerX;
    }

    if (unit.unions.length === 1) {
      const u = unit.unions[0];
      const coupleStart = centerX - unit.coupleBlockW / 2;
      const px = coupleStart;
      const sx = coupleStart + CARD_W + COUPLE_GAP;

      placed.set(unit.primaryId, {
        id: unit.primaryId,
        member: unit.primary,
        x: px,
        y,
        row: unit.depth,
        hasChildren: unit.hasChildren,
        isCollapsed: unit.isCollapsed,
        hiddenCount: unit.hiddenCount,
        isPrimary: true,
      });
      placed.set(u.spouseId, {
        id: u.spouseId,
        member: memberMap.get(u.spouseId),
        x: sx,
        y,
        row: unit.depth,
        hasChildren: false,
        isCollapsed: false,
        hiddenCount: 0,
        isPrimary: false,
      });

      const midX = px + CARD_W + COUPLE_GAP / 2;
      const barY = y + CARD_H / 2;
      marriageEdges.push({
        id: `m-${u.marriage.id}`,
        x1: px + CARD_W,
        x2: sx,
        y: barY,
        midX,
        partnerIds: [unit.primaryId, u.spouseId],
        marriage: u.marriage,
      });

      const combinedChildren = [...u.childUnits, ...unit.singleChildUnits];
      layoutChildrenRow(combinedChildren, leftX, unit.width, midX, barY, 0, true, [unit.primaryId, u.spouseId]);
      return px + CARD_W / 2;
    }

    // Multiple marriages (2+ spouses): place S1 -- P -- S2 ... so lines never cross!
    const startX = centerX - unit.coupleBlockW / 2;
    // Order: [S1, P, S2, S3...]
    const slots = [
      { type: 'spouse', unionIdx: 0 },
      { type: 'primary' },
      ...unit.unions.slice(1).map((_, idx) => ({ type: 'spouse', unionIdx: idx + 1 })),
    ];

    let primaryCenterX = centerX;
    const spouseCoords = new Map();
    slots.forEach((slot, idx) => {
      const xPos = startX + idx * (CARD_W + COUPLE_GAP);
      if (slot.type === 'primary') {
        primaryCenterX = xPos + CARD_W / 2;
        placed.set(unit.primaryId, {
          id: unit.primaryId,
          member: unit.primary,
          x: xPos,
          y,
          row: unit.depth,
          hasChildren: unit.hasChildren,
          isCollapsed: unit.isCollapsed,
          hiddenCount: unit.hiddenCount,
          isPrimary: true,
        });
      } else {
        const u = unit.unions[slot.unionIdx];
        spouseCoords.set(slot.unionIdx, xPos);
        placed.set(u.spouseId, {
          id: u.spouseId,
          member: memberMap.get(u.spouseId),
          x: xPos,
          y,
          row: unit.depth,
          hasChildren: false,
          isCollapsed: false,
          hiddenCount: 0,
          isPrimary: false,
        });
      }
    });

    const pNode = placed.get(unit.primaryId);
    const barY = y + CARD_H / 2;

    // Draw marriage bars & lay out each union's children cleanly side by side
    const unionWidths = unit.unions.map((u) => {
      const cw = u.childUnits.length
        ? u.childUnits.reduce((acc, cu) => acc + cu.width, 0) + SIBLING_GAP * (u.childUnits.length - 1)
        : 0;
      return Math.max(CARD_W, cw);
    });
    const totalUnionsW = unionWidths.reduce((a, b) => a + b, 0) + SIBLING_GAP * Math.max(0, unionWidths.length - 1);
    let curChildX = centerX - totalUnionsW / 2;

    unit.unions.forEach((u, idx) => {
      const sx = spouseCoords.get(idx);
      const isLeftOfPrimary = sx < pNode.x;
      const x1 = isLeftOfPrimary ? sx + CARD_W : pNode.x + CARD_W;
      const x2 = isLeftOfPrimary ? pNode.x : sx;
      const midX = (x1 + x2) / 2;

      marriageEdges.push({
        id: `m-${u.marriage.id}`,
        x1,
        x2,
        y: barY,
        midX,
        partnerIds: [unit.primaryId, u.spouseId],
        marriage: u.marriage,
      });

      const uw = unionWidths[idx];
      layoutChildrenRow(u.childUnits, curChildX, uw, midX, barY, idx * 8, true, [unit.primaryId, u.spouseId]);
      curChildX += uw + SIBLING_GAP;
    });

    return primaryCenterX;
  }

  function layoutChildrenRow(childUnits, containerLeftX, containerW, sourceX, sourceY, busOffset = 0, fromMarriageBar = false, parentIds = []) {
    if (!childUnits || childUnits.length === 0) return;
    const totalChildW = childUnits.reduce((acc, cu) => acc + cu.width, 0) + SIBLING_GAP * (childUnits.length - 1);
    let cursorX = containerLeftX + (containerW - totalChildW) / 2;

    const childAnchors = [];
    for (const cu of childUnits) {
      const childCenterX = layoutUnit(cu, cursorX);
      const childNode = placed.get(cu.primaryId);
      if (childNode) {
        childAnchors.push({ id: cu.primaryId, x: childNode.x + CARD_W / 2, y: childNode.y });
      } else {
        childAnchors.push({ id: cu.primaryId, x: childCenterX, y: (cu.depth * ROW_HEIGHT) + 40 });
      }
      cursorX += cu.width + SIBLING_GAP;
    }

    const rowBottomY = fromMarriageBar ? sourceY + CARD_H / 2 : sourceY;
    const busY = rowBottomY + 34 + busOffset;
    parentEdges.push({
      id: `pe-${Math.round(sourceX)}-${Math.round(sourceY)}-${childAnchors.length}`,
      parentIds,
      sourceX,
      sourceY,
      busY,
      children: childAnchors,
    });
  }

  const rootUnits = rootCandidates.map((rid) => buildUnit(rid, 0)).filter(Boolean);
  let cursorRootX = 48;
  for (const ru of rootUnits) {
    layoutUnit(ru, cursorRootX);
    cursorRootX += ru.width + TREE_GAP;
  }

  // Compute bounds and generation bands
  const nodes = [...placed.values()];
  let maxX = 800;
  let maxY = 420;
  const rowsMap = new Map();

  for (const n of nodes) {
    maxX = Math.max(maxX, n.x + CARD_W + 64);
    maxY = Math.max(maxY, n.y + CARD_H + 64);
    if (!rowsMap.has(n.row)) {
      rowsMap.set(n.row, {
        row: n.row,
        y: n.y,
        label: n.member?.generation_name ? `Gen ${n.member.generation_level}: ${n.member.generation_name}` : `Tingkat ${n.row + 1}`,
        labelEn: n.member?.generation_name_en ? `Gen ${n.member.generation_level}: ${n.member.generation_name_en}` : `Level ${n.row + 1}`,
      });
    }
  }

  return {
    nodes,
    marriageEdges,
    parentEdges,
    generationRows: [...rowsMap.values()].sort((a, b) => a.row - b.row),
    bounds: { width: maxX, height: maxY },
  };
}

/**
 * Ancestor tree layout (pedigree): oldest known ancestors at row 0, focus member at bottom.
 */
function computeAncestorLayout(focus, memberMap, parentsOf, marriagesOf) {
  const { CARD_W, CARD_H, COUPLE_GAP, SIBLING_GAP, ROW_HEIGHT } = TREE_CONSTANTS;
  if (!focus) return { nodes: [], marriageEdges: [], parentEdges: [], generationRows: [], bounds: { width: 800, height: 400 } };

  // Build ancestor tree recursively upward (limit depth 8 to be safe)
  function buildAncNode(memberId, depth = 0, seen = new Set()) {
    if (seen.has(memberId) || depth > 8 || !memberMap.has(memberId)) return null;
    const nextSeen = new Set(seen);
    nextSeen.add(memberId);

    const pIds = (parentsOf.get(memberId) || []).slice(0, 2);
    const parentSubtrees = pIds.map((pid) => buildAncNode(pid, depth + 1, nextSeen)).filter(Boolean);

    const subW = parentSubtrees.length
      ? parentSubtrees.reduce((a, b) => a + b.width, 0) + (parentSubtrees.length - 1) * COUPLE_GAP
      : 0;
    const width = Math.max(CARD_W, subW);
    const maxChildDepth = parentSubtrees.length ? Math.max(...parentSubtrees.map((p) => p.maxDepth)) : depth;

    return {
      memberId,
      depthFromFocus: depth,
      maxDepth: maxChildDepth,
      parents: parentSubtrees,
      width,
    };
  }

  const root = buildAncNode(focus.id);
  const maxDepth = root.maxDepth;
  const placed = new Map();
  const marriageEdges = [];
  const parentEdges = [];

  function placeAnc(node, leftX) {
    const row = maxDepth - node.depthFromFocus;
    const y = row * ROW_HEIGHT + 40;
    const centerX = leftX + node.width / 2;
    const x = centerX - CARD_W / 2;

    placed.set(node.memberId, {
      id: node.memberId,
      member: memberMap.get(node.memberId),
      x,
      y,
      row,
      hasChildren: false,
      isCollapsed: false,
      hiddenCount: 0,
      isPrimary: true,
    });

    if (node.parents.length > 0) {
      const totalP = node.parents.reduce((a, b) => a + b.width, 0) + (node.parents.length - 1) * COUPLE_GAP;
      let curX = centerX - totalP / 2;
      const pCoords = [];
      for (const p of node.parents) {
        const pcx = placeAnc(p, curX);
        pCoords.push({ id: p.memberId, cx: pcx, y: (maxDepth - p.depthFromFocus) * ROW_HEIGHT + 40 });
        curX += p.width + COUPLE_GAP;
      }

      if (pCoords.length === 2) {
        const barY = pCoords[0].y + CARD_H / 2;
        const x1 = Math.min(pCoords[0].cx, pCoords[1].cx) + CARD_W / 2;
        const x2 = Math.max(pCoords[0].cx, pCoords[1].cx) - CARD_W / 2;
        const midX = (x1 + x2) / 2;
        const mr = (marriagesOf.get(pCoords[0].id) || []).find((m) => m.spouseId === pCoords[1].id);
        marriageEdges.push({ id: `am-${node.memberId}`, x1, x2, y: barY, midX, partnerIds: [pCoords[0].id, pCoords[1].id], marriage: mr || { status: 'married' } });
        parentEdges.push({
          id: `ape-${node.memberId}`,
          parentIds: [pCoords[0].id, pCoords[1].id],
          sourceX: midX,
          sourceY: barY,
          busY: barY + CARD_H / 2 + 34,
          children: [{ id: node.memberId, x: centerX, y }],
        });
      } else if (pCoords.length === 1) {
        parentEdges.push({
          id: `ape-${node.memberId}`,
          parentIds: [pCoords[0].id],
          sourceX: pCoords[0].cx,
          sourceY: pCoords[0].y + CARD_H,
          busY: pCoords[0].y + CARD_H + 34,
          children: [{ id: node.memberId, x: centerX, y }],
        });
      }
    }
    return centerX;
  }

  placeAnc(root, 48);

  const nodes = [...placed.values()];
  let maxX = 800;
  let maxY = 420;
  const rowsMap = new Map();
  for (const n of nodes) {
    maxX = Math.max(maxX, n.x + CARD_W + 64);
    maxY = Math.max(maxY, n.y + CARD_H + 64);
    if (!rowsMap.has(n.row)) {
      rowsMap.set(n.row, {
        row: n.row,
        y: n.y,
        label: n.member?.generation_name ? `Gen ${n.member.generation_level}: ${n.member.generation_name}` : `Tingkat ${n.row + 1}`,
        labelEn: n.member?.generation_name_en ? `Gen ${n.member.generation_level}: ${n.member.generation_name_en}` : `Level ${n.row + 1}`,
      });
    }
  }

  return {
    nodes,
    marriageEdges,
    parentEdges,
    generationRows: [...rowsMap.values()].sort((a, b) => a.row - b.row),
    bounds: { width: maxX, height: maxY },
  };
}

/**
 * Computes direct ancestor + descendant + focus spouse IDs for lineage highlighting.
 */
export function computeLineageSet(memberId, relationships = [], marriages = []) {
  const target = Number(memberId);
  if (!target) return new Set();

  const parentsOf = new Map();
  const childrenOf = new Map();
  for (const r of relationships) {
    if (!parentsOf.has(r.child_id)) parentsOf.set(r.child_id, []);
    parentsOf.get(r.child_id).push(r.parent_id);
    if (!childrenOf.has(r.parent_id)) childrenOf.set(r.parent_id, []);
    childrenOf.get(r.parent_id).push(r.child_id);
  }

  const lineage = new Set([target]);

  // Traverse all ancestors upward
  const upQueue = [target];
  while (upQueue.length) {
    const curr = upQueue.shift();
    for (const pid of parentsOf.get(curr) || []) {
      if (!lineage.has(pid)) {
        lineage.add(pid);
        upQueue.push(pid);
      }
    }
  }

  // Traverse all descendants downward
  const downQueue = [target];
  while (downQueue.length) {
    const curr = downQueue.shift();
    for (const cid of childrenOf.get(curr) || []) {
      if (!lineage.has(cid)) {
        lineage.add(cid);
        downQueue.push(cid);
      }
    }
  }

  // Include direct spouses of the focus member (and co-parents of highlighted children)
  for (const mr of marriages) {
    if (mr.partner1_id === target) lineage.add(mr.partner2_id);
    if (mr.partner2_id === target) lineage.add(mr.partner1_id);
  }

  return lineage;
}
