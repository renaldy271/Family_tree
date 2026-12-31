import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Search,
  Layers,
  GitBranch,
  Printer,
  FileDown,
  Info,
  ChevronDown,
  ChevronUp,
  Heart,
  X,
  Map as MapIcon,
  Route,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { TREE_CONSTANTS, computeFamilyTreeLayout, computeLineageSet } from '../../utils/treeLayout.js';
import { Avatar } from '../ui/Avatar.jsx';
import { useApp } from '../../context/AppContext.jsx';

async function renderCircularAvatarDataUrl(url, fullName = '', gender = 'M') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const drawFallback = () => {
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
    ctx.fillStyle = gender === 'F' ? '#EAE2D3' : '#1B3B2B';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = gender === 'F' ? '#C59B43' : '#B0893E';
    ctx.stroke();

    const initials = (fullName || '?')
      .replace(/^(R\.M\.|R\.Ay\.|Ir\.|Dra\.|Prof\. Dr\.|Hj\.|Dr\.|Drs\.|drg\.|dr\.|Raden)\s+/i, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
    ctx.fillStyle = gender === 'F' ? '#7A541C' : '#FAF7F2';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials || '?', size / 2, size / 2 + 2);
    ctx.restore();
    return canvas.toDataURL('image/png');
  };

  if (!url) return drawFallback();

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        // Cover fit
        const scale = Math.max(size / img.width, size / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
        ctx.lineWidth = 5;
        ctx.strokeStyle = gender === 'F' ? '#C59B43' : '#1B3B2B';
        ctx.stroke();

        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(drawFallback());
      }
    };
    img.onerror = () => resolve(drawFallback());
    img.src = url;
  });
}

export function FamilyTreeCanvas({
  treeData,
  onSelectMember,
  initialFocusId = null,
  compactPreview = false,
  onOpenFullTree = null,
}) {
  const { t, lang, tr, settings, addToast } = useApp();
  const containerRef = useRef(null);

  const [mode, setMode] = useState('full');
  const [focusMemberId, setFocusMemberId] = useState(initialFocusId || null);
  const [branchId, setBranchId] = useState(null);
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [showLegend, setShowLegend] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedId, setHighlightedId] = useState(initialFocusId || null);
  const [hoveredId, setHoveredId] = useState(null);
  const [pinnedLineageId, setPinnedLineageId] = useState(null);

  const [zoom, setZoom] = useState(compactPreview ? 0.62 : 0.85);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });
  const [viewportSize, setViewportSize] = useState({ width: 900, height: 560 });
  const minimapDragging = useRef(false);

  const members = treeData?.members || [];
  const branches = treeData?.branches || [];

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) setViewportSize({ width, height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (initialFocusId) {
      setFocusMemberId(initialFocusId);
      setHighlightedId(initialFocusId);
    } else if (!focusMemberId && members.length > 0) {
      // Default focus for ancestor/descendant mode
      const middle = members.find((m) => m.generation_level === 4) || members[0];
      setFocusMemberId(middle?.id || null);
    }
    if (!branchId && branches.length > 0) {
      setBranchId(branches[0].id);
    }
  }, [initialFocusId, members, branches, focusMemberId, branchId]);

  const layout = useMemo(() => {
    return computeFamilyTreeLayout({
      members: treeData?.members || [],
      relationships: treeData?.relationships || [],
      marriages: treeData?.marriages || [],
      mode,
      focusMemberId,
      branchId,
      collapsedIds,
    });
  }, [treeData, mode, focusMemberId, branchId, collapsedIds]);

  const fitToScreen = () => {
    const el = containerRef.current;
    if (!el || !layout.bounds.width) return;
    const rect = el.getBoundingClientRect();
    const scaleX = (rect.width - 48) / layout.bounds.width;
    const scaleY = (rect.height - 48) / layout.bounds.height;
    const nextZoom = Math.max(0.25, Math.min(1.05, Math.min(scaleX, scaleY)));
    const offsetX = Math.max(16, (rect.width - layout.bounds.width * nextZoom) / 2);
    setZoom(Number(nextZoom.toFixed(2)));
    setPan({ x: offsetX, y: 20 });
  };

  useEffect(() => {
    fitToScreen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, branchId, focusMemberId, layout.bounds.width]);

  const centerOnMember = (memberId) => {
    const node = layout.nodes.find((n) => n.id === Number(memberId));
    const el = containerRef.current;
    if (!node || !el) return;
    const rect = el.getBoundingClientRect();
    const targetZoom = Math.max(zoom, 0.92);
    const nodeCx = node.x + TREE_CONSTANTS.CARD_W / 2;
    const nodeCy = node.y + TREE_CONSTANTS.CARD_H / 2;
    setZoom(targetZoom);
    setPan({
      x: rect.width / 2 - nodeCx * targetZoom,
      y: rect.height / 2 - nodeCy * targetZoom,
    });
    setHighlightedId(node.id);
  };

  useEffect(() => {
    if (initialFocusId && layout.nodes.length > 0) {
      centerOnMember(initialFocusId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFocusId]);

  const toggleCollapse = (e, memberId) => {
    e.stopPropagation();
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  };

  const handleWheel = (e) => {
    if (compactPreview) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((z) => Math.max(0.22, Math.min(1.75, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDown = (e) => {
    if (e.target.closest('button') || e.target.closest('[data-member-card="true"]')) return;
    setIsPanning(true);
    panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handlePointerMove = (e) => {
    if (!isPanning) return;
    setPan({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
  };

  const handlePointerUp = () => setIsPanning(false);

  const activeLineageTarget = !compactPreview ? (pinnedLineageId || hoveredId) : null;
  const lineageSet = useMemo(() => {
    if (!activeLineageTarget) return null;
    return computeLineageSet(activeLineageTarget, treeData?.relationships || [], treeData?.marriages || []);
  }, [activeLineageTarget, treeData]);

  const pinnedMember = useMemo(
    () => (pinnedLineageId ? members.find((m) => m.id === pinnedLineageId) : null),
    [pinnedLineageId, members]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return members
      .filter((m) => m.full_name.toLowerCase().includes(q) || (m.nickname || '').toLowerCase().includes(q))
      .slice(0, 7);
  }, [searchQuery, members]);

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const avatarEntries = await Promise.all(
        layout.nodes.map(async (n) => {
          const dataUrl = await renderCircularAvatarDataUrl(
            n.member.profile_thumb_url || n.member.profile_photo_url,
            n.member.full_name,
            n.member.gender
          );
          return [n.id, dataUrl];
        })
      );
      const avatarMap = new Map(avatarEntries);

      const w = layout.bounds.width;
      const h = layout.bounds.height;
      const orientation = w >= h ? 'landscape' : 'portrait';
      const pdf = new jsPDF({ orientation, unit: 'px', format: [w, h + 80] });

      // Cream background
      pdf.setFillColor(250, 247, 242);
      pdf.rect(0, 0, w, h + 80, 'F');

      // Header
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(22);
      pdf.setTextColor(27, 59, 43);
      pdf.text(settings?.family_name || 'Silsilah Keluarga', 36, 36);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.setTextColor(120, 110, 95);
      pdf.text(
        `${t.tree.modes[mode]} • ${layout.nodes.length} ${tr('Anggota', 'Members')} • ${new Date().toLocaleDateString()}`,
        36,
        54
      );

      const yBase = 62;

      // Draw marriage lines
      pdf.setDrawColor(176, 137, 62);
      pdf.setLineWidth(2.2);
      for (const me of layout.marriageEdges) {
        pdf.line(me.x1, me.y + yBase, me.x2, me.y + yBase);
      }

      // Draw parent-child lines
      pdf.setDrawColor(45, 74, 62);
      pdf.setLineWidth(1.6);
      for (const pe of layout.parentEdges) {
        pdf.line(pe.sourceX, pe.sourceY + yBase, pe.sourceX, pe.busY + yBase);
        if (pe.children.length > 0) {
          const minCx = Math.min(...pe.children.map((c) => c.x), pe.sourceX);
          const maxCx = Math.max(...pe.children.map((c) => c.x), pe.sourceX);
          pdf.line(minCx, pe.busY + yBase, maxCx, pe.busY + yBase);
          for (const ch of pe.children) {
            pdf.line(ch.x, pe.busY + yBase, ch.x, ch.y + yBase);
          }
        }
      }

      // Draw member cards with circular profile avatars
      for (const n of layout.nodes) {
        const yOff = n.y + yBase;
        pdf.setFillColor(255, 255, 255);
        pdf.setDrawColor(n.member.gender === 'F' ? 197 : 27, n.member.gender === 'F' ? 155 : 59, n.member.gender === 'F' ? 67 : 43);
        pdf.setLineWidth(1.5);
        pdf.roundedRect(n.x, yOff, TREE_CONSTANTS.CARD_W, TREE_CONSTANTS.CARD_H, 10, 10, 'FD');

        const avatarData = avatarMap.get(n.id);
        if (avatarData) {
          pdf.addImage(avatarData, 'PNG', n.x + 10, yOff + 14, 38, 38);
        }

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(20, 34, 28);
        const nameLines = pdf.splitTextToSize(n.member.full_name, TREE_CONSTANTS.CARD_W - 64);
        pdf.text(nameLines.slice(0, 2), n.x + 54, yOff + 26);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(82, 97, 90);
        const birthYear = n.member.birth_date ? n.member.birth_date.slice(0, 4) : '—';
        const deathYear = n.member.death_date ? ` - ${n.member.death_date.slice(0, 4)}` : '';
        pdf.text(`${birthYear}${deathYear}`, n.x + 54, yOff + 54);

        pdf.setDrawColor(241, 236, 225);
        pdf.setLineWidth(0.8);
        pdf.line(n.x + 10, yOff + 73, n.x + TREE_CONSTANTS.CARD_W - 10, yOff + 73);

        pdf.setFontSize(7.5);
        const footerLeft = n.member.branch_name || n.member.domicile || n.member.member_code || '';
        pdf.text(String(footerLeft).slice(0, 24), n.x + 10, yOff + 90);
        if (n.member.generation_level) {
          pdf.setTextColor(27, 59, 43);
          pdf.text(`Gen ${n.member.generation_level}`, n.x + TREE_CONSTANTS.CARD_W - 34, yOff + 90);
        }
      }

      pdf.save('silsilah-pohon-keluarga.pdf');
      addToast(lang === 'id' ? 'PDF Pohon Keluarga beserta foto berhasil diunduh.' : 'Family Tree PDF with photos exported.', 'success');
    } catch (err) {
      addToast(tr(`Gagal mengekspor PDF: ${err.message}`, `Failed to export PDF: ${err.message}`), 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#E4DDD0] dark:border-[#263830] bg-white dark:bg-[#14201B] shadow-sm overflow-hidden">
      {/* Toolbar */}
      {!compactPreview && (
        <div className="no-print p-3.5 sm:px-5 border-b border-[#E4DDD0] dark:border-[#263830] bg-[#FAF7F2]/80 dark:bg-[#0D1512]/60 flex flex-wrap items-center justify-between gap-3">
          {/* Visualization Modes */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['full', 'ancestor', 'descendant', 'branch']).map((mKey) => (
              <button
                key={mKey}
                type="button"
                onClick={() => setMode(mKey)}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                  mode === mKey
                    ? 'bg-[#1B3B2B] text-[#FAF7F2] shadow-xs'
                    : 'bg-white dark:bg-[#1A2923] text-[#52615A] dark:text-[#A3B3AC] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]'
                }`}
              >
                {t.tree.modes[mKey]}
              </button>
            ))}

            {(mode === 'ancestor' || mode === 'descendant') && (
              <select
                value={focusMemberId || ''}
                onChange={(e) => setFocusMemberId(Number(e.target.value))}
                className="ml-1 px-3 py-1.5 rounded-xl text-xs sm:text-sm bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] font-medium"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            )}

            {mode === 'branch' && (
              <select
                value={branchId || ''}
                onChange={(e) => setBranchId(Number(e.target.value))}
                className="ml-1 px-3 py-1.5 rounded-xl text-xs sm:text-sm bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] font-medium"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Search & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#52615A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.tree.searchMember}
                className="pl-9 pr-7 py-1.5 w-52 sm:w-60 rounded-xl text-sm bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] focus:outline-none focus:ring-2 focus:ring-[#1B3B2B]/30"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#52615A] hover:text-black"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {searchResults.length > 0 && (
                <div className="absolute right-0 mt-1.5 w-72 rounded-xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-xl z-30 py-1">
                  {searchResults.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMode('full');
                        setCollapsedIds(new Set());
                        setPinnedLineageId(m.id);
                        setTimeout(() => centerOnMember(m.id), 40);
                        setSearchQuery('');
                      }}
                      className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]"
                    >
                      <Avatar src={m.profile_thumb_url} name={m.full_name} gender={m.gender} size="xs" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{m.full_name}</p>
                        <p className="text-[11px] text-[#52615A] dark:text-[#A3B3AC]">
                          {(lang === 'en' ? m.generation_name_en : m.generation_name) || m.generation_name || ''} {m.birth_date ? `• ${m.birth_date.slice(0, 4)}` : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {pinnedMember && (
              <button
                type="button"
                onClick={() => setPinnedLineageId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#D4AE60]/20 text-[#8C6A2B] dark:text-[#E8CA82] border border-[#D4AE60]/60"
                title={tr('Hapus sorotan jalur keturunan', 'Clear lineage highlight')}
              >
                <Route className="w-3.5 h-3.5" />
                <span className="max-w-[120px] truncate">{pinnedMember.full_name}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowMinimap((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                showMinimap
                  ? 'bg-[#1B3B2B] text-white border-[#1B3B2B]'
                  : 'bg-white dark:bg-[#1A2923] border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]'
              }`}
              title={tr('Tampilkan/Sembunyikan Minimap', 'Toggle Minimap')}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Minimap</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLegend((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                showLegend
                  ? 'bg-[#1A2B42] text-white border-[#1A2B42]'
                  : 'bg-white dark:bg-[#1A2923] border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              {t.tree.legend}
            </button>

            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1] disabled:opacity-60"
            >
              <FileDown className="w-3.5 h-3.5" />
              {exportingPdf ? tr('Menyiapkan...', 'Exporting...') : 'PDF'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>
      )}

      {/* Legend Drawer */}
      {showLegend && !compactPreview && (
        <div className="no-print px-5 py-3 bg-[#F1ECE1]/70 dark:bg-[#1A2923]/70 border-b border-[#E4DDD0] dark:border-[#263830] flex flex-wrap items-center gap-5 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded border-2 border-[#1B3B2B] bg-white inline-block" />
            <span>{tr('Anggota Laki-laki', 'Male Member')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded border-2 border-[#C59B43] bg-white inline-block" />
            <span>{tr('Anggota Perempuan', 'Female Member')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-0.5 bg-[#B0893E] inline-block" />
            <span>{tr('Garis Horizontal: Pasangan Menikah', 'Horizontal Line: Married Couple')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-0.5 border-t-2 border-dashed border-[#B0893E] inline-block" />
            <span>{tr('Pernikahan Terdahulu / Wafat', 'Past / Widowed Marriage')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-0.5 h-4 bg-[#1B3B2B]/60 inline-block" />
            <span>{tr('Garis Vertikal: Orang Tua → Anak', 'Vertical Line: Parent → Child')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-[10px]">†</span>
            <span>{tr('Sudah Wafat', 'Deceased')}</span>
          </div>
        </div>
      )}

      {/* Interactive Viewport */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`relative tree-canvas-bg overflow-hidden select-none touch-none ${
          compactPreview ? 'h-[380px]' : 'h-[68vh] min-h-[520px]'
        } ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {layout.nodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <GitBranch className="w-10 h-10 text-[#52615A]/40 mb-2" />
            <p className="text-sm text-[#52615A] dark:text-[#A3B3AC]">{tr('Belum ada anggota dalam tampilan ini.', 'No members in this view yet.')}</p>
          </div>
        ) : (
          <div
            style={{
              width: layout.bounds.width,
              height: layout.bounds.height,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
              transition: isPanning ? 'none' : 'transform 0.16s ease-out',
            }}
            className="relative"
          >
            {/* Generation Level Guide Bands */}
            {layout.generationRows.map((gr) => (
              <div
                key={gr.row}
                style={{ top: gr.y - 14, width: layout.bounds.width }}
                className="absolute left-0 border-t border-dashed border-[#1B3B2B]/10 dark:border-[#D4AE60]/12 pointer-events-none"
              >
                <span className="inline-block ml-3 -mt-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#FAF7F2]/90 dark:bg-[#0D1512]/90 text-[#52615A] dark:text-[#A3B3AC] border border-[#E4DDD0] dark:border-[#263830]">
                  {lang === 'en' ? (gr.labelEn || gr.label) : gr.label}
                </span>
              </div>
            ))}

            {/* SVG Edges Layer */}
            <svg
              width={layout.bounds.width}
              height={layout.bounds.height}
              className="absolute inset-0 pointer-events-none"
            >
              {/* Parent -> Child Orthogonal Connectors */}
              {layout.parentEdges.map((pe) => {
                const xs = pe.children.map((c) => c.x);
                const minX = Math.min(pe.sourceX, ...xs);
                const maxX = Math.max(pe.sourceX, ...xs);
                const parentInLineage = lineageSet ? (pe.parentIds || []).some((pid) => lineageSet.has(pid)) : false;
                const activeChildren = lineageSet
                  ? pe.children.filter((c) => parentInLineage && c.id && lineageSet.has(c.id))
                  : [];
                const anyChildActive = activeChildren.length > 0;

                return (
                  <g key={pe.id}>
                    <line
                      x1={pe.sourceX}
                      y1={pe.sourceY}
                      x2={pe.sourceX}
                      y2={pe.busY}
                      stroke={anyChildActive ? '#B0893E' : 'currentColor'}
                      className={anyChildActive ? '' : 'text-[#1B3B2B]/45 dark:text-[#86B39B]/45'}
                      strokeOpacity={lineageSet && !anyChildActive ? 0.18 : 1}
                      strokeWidth={anyChildActive ? '3' : '2'}
                    />
                    <line
                      x1={minX}
                      y1={pe.busY}
                      x2={maxX}
                      y2={pe.busY}
                      stroke="currentColor"
                      className="text-[#1B3B2B]/45 dark:text-[#86B39B]/45"
                      strokeOpacity={lineageSet ? 0.18 : 1}
                      strokeWidth="2"
                    />
                    {anyChildActive && (
                      <line
                        x1={Math.min(pe.sourceX, ...activeChildren.map((c) => c.x))}
                        y1={pe.busY}
                        x2={Math.max(pe.sourceX, ...activeChildren.map((c) => c.x))}
                        y2={pe.busY}
                        stroke="#B0893E"
                        strokeWidth="3"
                      />
                    )}
                    {pe.children.map((ch, idx) => {
                      const chActive = lineageSet ? parentInLineage && ch.id && lineageSet.has(ch.id) : false;
                      return (
                        <line
                          key={idx}
                          x1={ch.x}
                          y1={pe.busY}
                          x2={ch.x}
                          y2={ch.y}
                          stroke={chActive ? '#B0893E' : 'currentColor'}
                          className={chActive ? '' : 'text-[#1B3B2B]/45 dark:text-[#86B39B]/45'}
                          strokeOpacity={lineageSet && !chActive ? 0.18 : 1}
                          strokeWidth={chActive ? '3' : '2'}
                        />
                      );
                    })}
                  </g>
                );
              })}

              {/* Horizontal Marriage Lines */}
              {layout.marriageEdges.map((me) => {
                const mActive = lineageSet
                  ? (me.partnerIds || []).some((pid) => lineageSet.has(pid)) &&
                    (me.partnerIds || []).filter((pid) => lineageSet.has(pid)).length >= 1 &&
                    ((me.partnerIds || []).includes(activeLineageTarget) ||
                      (me.partnerIds || []).every((pid) => lineageSet.has(pid)))
                  : false;
                return (
                  <g key={me.id}>
                    <line
                      x1={me.x1}
                      y1={me.y}
                      x2={me.x2}
                      y2={me.y}
                      stroke="#B0893E"
                      strokeOpacity={lineageSet && !mActive ? 0.2 : 1}
                      strokeWidth={mActive ? '3.4' : '2.5'}
                      strokeDasharray={me.marriage?.status === 'divorced' || me.marriage?.status === 'widowed' ? '5 4' : undefined}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Marriage Heart Badges */}
            {layout.marriageEdges.map((me) => (
              <div
                key={`badge-${me.id}`}
                style={{ left: me.midX - 11, top: me.y - 11 }}
                title={
                  me.marriage?.marriage_date
                    ? `Menikah ${me.marriage.marriage_date.slice(0, 4)} (${me.marriage.status})`
                    : `Pasangan (${me.marriage?.status || 'married'})`
                }
                className="absolute w-[22px] h-[22px] rounded-full bg-[#FAF7F2] dark:bg-[#14201B] border border-[#B0893E] flex items-center justify-center shadow-xs pointer-events-auto"
              >
                <Heart className={`w-3 h-3 ${me.marriage?.status === 'married' ? 'text-[#B0893E] fill-[#B0893E]' : 'text-[#8C7A5B]'}`} />
              </div>
            ))}

            {/* Member Profile Cards */}
            {layout.nodes.map((node) => {
              const m = node.member;
              const isHighlighted = highlightedId === m.id;
              const inLineage = lineageSet ? lineageSet.has(m.id) : true;
              const isPinned = pinnedLineageId === m.id;
              const birthYear = m.birth_date ? m.birth_date.slice(0, 4) : '—';
              const deathYear = m.death_date ? m.death_date.slice(0, 4) : null;

              return (
                <div
                  key={m.id}
                  data-member-card="true"
                  onMouseEnter={() => !compactPreview && setHoveredId(m.id)}
                  onMouseLeave={() => !compactPreview && setHoveredId((prev) => (prev === m.id ? null : prev))}
                  onClick={() => onSelectMember && onSelectMember(m.id)}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: TREE_CONSTANTS.CARD_W,
                    height: TREE_CONSTANTS.CARD_H,
                  }}
                  className={`absolute rounded-2xl p-3 bg-white dark:bg-[#16241E] transition-all duration-200 cursor-pointer group shadow-sm hover:shadow-lg border-2 ${
                    !inLineage ? 'opacity-35 hover:opacity-95' : 'opacity-100'
                  } ${
                    isHighlighted || isPinned
                      ? 'ring-4 ring-[#D4AE60]/50 border-[#B0893E] scale-[1.03] z-20'
                      : lineageSet && inLineage
                      ? 'ring-2 ring-[#D4AE60]/45 border-[#B0893E]'
                      : m.gender === 'F'
                      ? 'border-[#C59B43]/60 hover:border-[#B0893E]'
                      : 'border-[#1B3B2B]/45 dark:border-emerald-500/35 hover:border-[#1B3B2B]'
                  }`}
                >
                  {!compactPreview && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPinnedLineageId((prev) => (prev === m.id ? null : m.id));
                      }}
                      title={isPinned ? tr('Lepas sorotan jalur', 'Unpin lineage highlight') : tr('Sorot jalur leluhur & keturunan', 'Highlight ancestor & descendant lineage')}
                      className={`no-print absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full border shadow-sm flex items-center justify-center transition-opacity ${
                        isPinned
                          ? 'bg-[#B0893E] text-white border-[#FAF7F2] opacity-100'
                          : 'bg-white dark:bg-[#14201B] text-[#52615A] dark:text-[#A3B3AC] border-[#E4DDD0] dark:border-[#263830] opacity-0 group-hover:opacity-100 hover:text-[#1B3B2B]'
                      }`}
                    >
                      <Route className="w-3 h-3" />
                    </button>
                  )}
                  <div className="flex items-center gap-2.5">
                    <Avatar src={m.profile_thumb_url} name={m.full_name} gender={m.gender} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold leading-snug text-[#14221C] dark:text-[#F3EFE6] line-clamp-2 group-hover:text-[#1B3B2B] dark:group-hover:text-[#D4AE60]">
                        {m.full_name}
                      </p>
                      <p className="text-[11px] text-[#52615A] dark:text-[#A3B3AC] mt-0.5 flex items-center gap-1">
                        <span>{birthYear}{deathYear ? ` – ${deathYear}` : ''}</span>
                        {!m.is_alive && (
                          <span className="px-1 py-0.2 rounded bg-stone-200 dark:bg-stone-700 text-[9px] font-semibold">
                            {t.common.deceased}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2 pt-1.5 border-t border-[#F1ECE1] dark:border-[#263830] flex items-center justify-between text-[10px] text-[#52615A] dark:text-[#A3B3AC]">
                    <span className="truncate max-w-[125px]">{m.branch_name || m.domicile || m.member_code}</span>
                    <span className="font-semibold text-[#1B3B2B] dark:text-[#D4AE60]">
                      {m.generation_level ? `Gen ${m.generation_level}` : ''}
                    </span>
                  </div>

                  {/* Collapse / Expand Branch Pill */}
                  {node.hasChildren && !compactPreview && (
                    <button
                      type="button"
                      onClick={(e) => toggleCollapse(e, m.id)}
                      title={node.isCollapsed ? tr('Buka cabang keturunan', 'Expand descendant branch') : tr('Tutup cabang keturunan', 'Collapse descendant branch')}
                      className="no-print absolute -bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1B3B2B] text-[#FAF7F2] border border-[#FAF7F2] dark:border-[#0D1512] shadow-md hover:bg-[#142C20] flex items-center gap-0.5 z-10"
                    >
                      {node.isCollapsed ? (
                        <>
                          <ChevronDown className="w-3 h-3" /> +{node.hiddenCount}
                        </>
                      ) : (
                        <ChevronUp className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Interactive Minimap */}
        {!compactPreview && showMinimap && layout.nodes.length > 0 && (() => {
          const MM_W = 192;
          const MM_H = 112;
          const pad = 8;
          const scale = Math.min((MM_W - pad * 2) / layout.bounds.width, (MM_H - pad * 2) / layout.bounds.height);
          const ox = (MM_W - layout.bounds.width * scale) / 2;
          const oy = (MM_H - layout.bounds.height * scale) / 2;
          const vx = (-pan.x / zoom) * scale + ox;
          const vy = (-pan.y / zoom) * scale + oy;
          const vw = (viewportSize.width / zoom) * scale;
          const vh = (viewportSize.height / zoom) * scale;

          const panFromMinimap = (e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            const worldX = (mx - ox) / scale;
            const worldY = (my - oy) / scale;
            setPan({
              x: viewportSize.width / 2 - worldX * zoom,
              y: viewportSize.height / 2 - worldY * zoom,
            });
          };

          return (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                minimapDragging.current = true;
                panFromMinimap(e);
              }}
              onPointerMove={(e) => {
                if (!minimapDragging.current) return;
                e.stopPropagation();
                panFromMinimap(e);
              }}
              onPointerUp={() => { minimapDragging.current = false; }}
              onPointerLeave={() => { minimapDragging.current = false; }}
              title={tr('Klik atau seret minimap untuk navigasi', 'Click or drag minimap to navigate')}
              style={{ width: MM_W, height: MM_H }}
              className="no-print hidden sm:block absolute bottom-4 left-4 rounded-2xl bg-white/92 dark:bg-[#14201B]/92 border border-[#E4DDD0] dark:border-[#263830] shadow-lg backdrop-blur-sm overflow-hidden cursor-crosshair z-20"
            >
              <svg width={MM_W} height={MM_H} className="block">
                {layout.nodes.map((n) => {
                  const inLin = lineageSet ? lineageSet.has(n.id) : true;
                  return (
                    <rect
                      key={n.id}
                      x={n.x * scale + ox}
                      y={n.y * scale + oy}
                      width={Math.max(4, TREE_CONSTANTS.CARD_W * scale)}
                      height={Math.max(3, TREE_CONSTANTS.CARD_H * scale)}
                      rx={1.5}
                      fill={
                        lineageSet && inLin
                          ? '#D4AE60'
                          : n.member.gender === 'F'
                          ? '#C59B43'
                          : '#1B3B2B'
                      }
                      opacity={inLin ? 0.9 : 0.25}
                    />
                  );
                })}
                <rect
                  x={vx}
                  y={vy}
                  width={Math.max(12, vw)}
                  height={Math.max(10, vh)}
                  fill="rgba(212, 174, 96, 0.14)"
                  stroke="#B0893E"
                  strokeWidth="1.5"
                  rx={2}
                />
              </svg>
            </div>
          );
        })()}

        {/* Floating Zoom & Collapse Controls */}
        {!compactPreview ? (
          <div className="no-print absolute bottom-4 right-4 flex items-center gap-1.5 bg-white/95 dark:bg-[#14201B]/95 border border-[#E4DDD0] dark:border-[#263830] rounded-2xl p-1.5 shadow-lg backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.22, Number((z - 0.12).toFixed(2))))}
              className="p-2 rounded-xl hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]"
              title={t.tree.zoomOut}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold w-12 text-center">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.12).toFixed(2))))}
              className="p-2 rounded-xl hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]"
              title={t.tree.zoomIn}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-[#E4DDD0] dark:bg-[#263830] mx-0.5" />
            <button
              type="button"
              onClick={fitToScreen}
              className="p-2 rounded-xl hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]"
              title={t.tree.fitScreen}
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsedIds(new Set())}
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923] flex items-center gap-1"
              title={t.tree.expandAll}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.tree.expandAll}</span>
            </button>
          </div>
        ) : (
          onOpenFullTree && (
            <button
              type="button"
              onClick={onOpenFullTree}
              className="absolute bottom-4 right-4 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] shadow-lg transition-transform hover:scale-[1.02]"
            >
              {tr('Buka Silsilah Lengkap →', 'Open Full Family Tree →')}
            </button>
          )
        )}
      </div>
    </div>
  );
}
