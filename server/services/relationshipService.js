import { db } from '../db.js';

/**
 * Checks whether adding parentId -> childId would create a cycle in the family graph.
 * A cycle exists if childId is already an ancestor of parentId (or parentId === childId).
 */
export function wouldCreateCycle(parentId, childId) {
  if (Number(parentId) === Number(childId)) return true;

  const visited = new Set();
  const queue = [Number(parentId)];
  const stmt = db.prepare('SELECT parent_id FROM relationships WHERE child_id = ?');

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === Number(childId)) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const parents = stmt.all(current);
    for (const row of parents) {
      if (!visited.has(row.parent_id)) {
        queue.push(row.parent_id);
      }
    }
  }
  return false;
}

/**
 * Returns full family links for a given memberId:
 * parents, children, spouses/marriages, and siblings (full + half).
 */
export function getMemberFamilyLinks(memberId) {
  const id = Number(memberId);

  const parents = db.prepare(`
    SELECT m.*, r.id AS relationship_id, r.relationship_type, g.level_number, g.name_id AS generation_name, b.name AS branch_name
    FROM relationships r
    JOIN members m ON m.id = r.parent_id
    LEFT JOIN generations g ON g.id = m.generation_id
    LEFT JOIN family_branches b ON b.id = m.branch_id
    WHERE r.child_id = ?
    ORDER BY m.gender DESC, m.birth_date ASC
  `).all(id);

  const children = db.prepare(`
    SELECT m.*, r.id AS relationship_id, r.relationship_type, g.level_number, g.name_id AS generation_name, b.name AS branch_name
    FROM relationships r
    JOIN members m ON m.id = r.child_id
    LEFT JOIN generations g ON g.id = m.generation_id
    LEFT JOIN family_branches b ON b.id = m.branch_id
    WHERE r.parent_id = ?
    ORDER BY m.birth_date ASC, m.id ASC
  `).all(id);

  const marriages = db.prepare(`
    SELECT mr.*,
      CASE WHEN mr.partner1_id = ? THEN mr.partner2_id ELSE mr.partner1_id END AS spouse_id
    FROM marriages mr
    WHERE mr.partner1_id = ? OR mr.partner2_id = ?
    ORDER BY mr.order_index ASC, mr.marriage_date ASC
  `).all(id, id, id);

  const spouseStmt = db.prepare(`
    SELECT m.*, g.level_number, g.name_id AS generation_name, b.name AS branch_name
    FROM members m
    LEFT JOIN generations g ON g.id = m.generation_id
    LEFT JOIN family_branches b ON b.id = m.branch_id
    WHERE m.id = ?
  `);

  const spouses = marriages.map((mr) => ({
    marriage_id: mr.id,
    marriage_date: mr.marriage_date,
    marriage_place: mr.marriage_place,
    divorce_date: mr.divorce_date,
    status: mr.status,
    order_index: mr.order_index,
    notes: mr.notes,
    member: spouseStmt.get(mr.spouse_id),
  })).filter((s) => Boolean(s.member));

  const parentIds = parents.map((p) => p.id);
  let siblings = [];
  if (parentIds.length > 0) {
    const placeholders = parentIds.map(() => '?').join(',');
    const siblingRows = db.prepare(`
      SELECT m.*, COUNT(DISTINCT r.parent_id) AS shared_parents,
        g.level_number, g.name_id AS generation_name, b.name AS branch_name
      FROM relationships r
      JOIN members m ON m.id = r.child_id
      LEFT JOIN generations g ON g.id = m.generation_id
      LEFT JOIN family_branches b ON b.id = m.branch_id
      WHERE r.parent_id IN (${placeholders}) AND r.child_id != ?
      GROUP BY m.id
      ORDER BY m.birth_date ASC, m.id ASC
    `).all(...parentIds, id);

    siblings = siblingRows.map((s) => ({
      ...s,
      sibling_type: parentIds.length >= 2 && s.shared_parents >= 2 ? 'full' : 'half',
    }));
  }

  return { parents, children, spouses, siblings };
}

/**
 * Generates next unique member code e.g. MBR-0027
 */
export function generateMemberCode() {
  const row = db.prepare('SELECT MAX(id) AS max_id FROM members').get();
  const nextNum = (row?.max_id || 0) + 1;
  return `MBR-${String(nextNum).padStart(4, '0')}`;
}
