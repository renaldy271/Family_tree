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
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { TREE_CONSTANTS, computeFamilyTreeLayout } from '../../utils/treeLayout.js';
import { Avatar } from '../ui/Avatar.jsx';
import { useApp } from '../../context/AppContext.jsx';

export function FamilyTreeCanvas({
  treeData,
  onSelectMember,
  initialFocusId = null,
  compactPreview = false,
  onOpenFullTree = null,
}) {
  const { t, lang, tr, addToast } = useApp();
  const containerRef = useRef(null);

  const [mode, setMode] = useState('full');
  const [focusMemberId, setFocusMemberId] = useState(initialFocusId || null);
  const [branchId, setBranchId] = useState(null);
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [showLegend, setShowLegend] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedId, setHighlightedId] = useState(initialFocusId || null);

  const [zoom, setZoom] = useState(compactPreview ? 0.62 : 0.85);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });

  const members = treeData?.members || [];
  const branches = treeData?.branches || [];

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

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return members
      .filter((m) => m.full_name.toLowerCase().includes(q) || (m.nickname || '').toLowerCase().includes(q))
      .slice(0, 7);
  }, [searchQuery, members]);

  const handleExportPdf = () => {
    try {
      const w = layout.bounds.width;
      const h = layout.bounds.height;
      const orientation = w >= h ? 'landscape' : 'portrait';
      const pdf = new jsPDF({ orientation, unit: 'px', format: [w, h + 70] });

      // Cream background
      pdf.setFillColor(250, 247, 242);
      pdf.rect(0, 0, w, h + 70, 'F');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(20);
      pdf.setTextColor(27, 59, 43);
      pdf.text('Silsilah Keluarga Besar Wirakusuma', 36, 36);

      // Draw marriage lines
      pdf.setDrawColor(176, 137, 62);
      pdf.setLineWidth(2);
      for (const me of layout.marriageEdges) {
        pdf.line(me.x1, me.y + 50, me.x2, me.y + 50);
      }

      // Draw parent-child lines
      pdf.setDrawColor(45, 74, 62);
      pdf.setLineWidth(1.5);
      for (const pe of layout.parentEdges) {
        pdf.line(pe.sourceX, pe.sourceY + 50, pe.sourceX, pe.busY + 50);
        if (pe.children.length > 0) {
          const minCx = Math.min(...pe.children.map((c) => c.x), pe.sourceX);
          const maxCx = Math.max(...pe.children.map((c) => c.x), pe.sourceX);
          pdf.line(minCx, pe.busY + 50, maxCx, pe.busY + 50);
          for (const ch of pe.children) {
            pdf.line(ch.x, pe.busY + 50, ch.x, ch.y + 50);
          }
        }
      }

      // Draw member cards
      for (const n of layout.nodes) {
        const yOff = n.y + 50;
        pdf.setFillColor(255, 255, 255);
        pdf.setDrawColor(n.member.gender === 'F' ? 197 : 27, n.member.gender === 'F' ? 155 : 59, n.member.gender === 'F' ? 67 : 43);
        pdf.setLineWidth(1.5);
        pdf.roundedRect(n.x, yOff, TREE_CONSTANTS.CARD_W, TREE_CONSTANTS.CARD_H, 10, 10, 'FD');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(20, 34, 28);
        const nameLines = pdf.splitTextToSize(n.member.full_name, TREE_CONSTANTS.CARD_W - 20);
        pdf.text(nameLines.slice(0, 2), n.x + 12, yOff + 34);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(82, 97, 90);
        const birthYear = n.member.birth_date ? n.member.birth_date.slice(0, 4) : '?';
        const deathYear = n.member.death_date ? ` - ${n.member.death_date.slice(0, 4)}` : '';
        pdf.text(`${birthYear}${deathYear}`, n.x + 12, yOff + 68);
        if (n.member.branch_name) {
          pdf.text(n.member.branch_name, n.x + 12, yOff + 84);
        }
      }

      pdf.save('silsilah-pohon-keluarga.pdf');
      addToast(lang === 'id' ? 'PDF Pohon Keluarga berhasil diunduh.' : 'Family Tree PDF exported.', 'success');
    } catch (err) {
      addToast(`Gagal mengekspor PDF: ${err.message}`, 'error');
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
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#1A2923] border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1]"
            >
              <FileDown className="w-3.5 h-3.5" />
              PDF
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
                return (
                  <g key={pe.id}>
                    <line
                      x1={pe.sourceX}
                      y1={pe.sourceY}
                      x2={pe.sourceX}
                      y2={pe.busY}
                      stroke="currentColor"
                      className="text-[#1B3B2B]/45 dark:text-[#86B39B]/45"
                      strokeWidth="2"
                    />
                    <line
                      x1={minX}
                      y1={pe.busY}
                      x2={maxX}
                      y2={pe.busY}
                      stroke="currentColor"
                      className="text-[#1B3B2B]/45 dark:text-[#86B39B]/45"
                      strokeWidth="2"
                    />
                    {pe.children.map((ch, idx) => (
                      <line
                        key={idx}
                        x1={ch.x}
                        y1={pe.busY}
                        x2={ch.x}
                        y2={ch.y}
                        stroke="currentColor"
                        className="text-[#1B3B2B]/45 dark:text-[#86B39B]/45"
                        strokeWidth="2"
                      />
                    ))}
                  </g>
                );
              })}

              {/* Horizontal Marriage Lines */}
              {layout.marriageEdges.map((me) => (
                <g key={me.id}>
                  <line
                    x1={me.x1}
                    y1={me.y}
                    x2={me.x2}
                    y2={me.y}
                    stroke="#B0893E"
                    strokeWidth="2.5"
                    strokeDasharray={me.marriage?.status === 'divorced' || me.marriage?.status === 'widowed' ? '5 4' : undefined}
                  />
                </g>
              ))}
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
              const birthYear = m.birth_date ? m.birth_date.slice(0, 4) : '—';
              const deathYear = m.death_date ? m.death_date.slice(0, 4) : null;

              return (
                <div
                  key={m.id}
                  data-member-card="true"
                  onClick={() => onSelectMember && onSelectMember(m.id)}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: TREE_CONSTANTS.CARD_W,
                    height: TREE_CONSTANTS.CARD_H,
                  }}
                  className={`absolute rounded-2xl p-3 bg-white dark:bg-[#16241E] transition-all cursor-pointer group shadow-sm hover:shadow-lg border-2 ${
                    isHighlighted
                      ? 'ring-4 ring-[#D4AE60]/50 border-[#B0893E] scale-[1.03] z-20'
                      : m.gender === 'F'
                      ? 'border-[#C59B43]/60 hover:border-[#B0893E]'
                      : 'border-[#1B3B2B]/45 dark:border-emerald-500/35 hover:border-[#1B3B2B]'
                  }`}
                >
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
