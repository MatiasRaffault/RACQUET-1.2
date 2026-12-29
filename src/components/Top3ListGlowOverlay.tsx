import React, { useLayoutEffect, useState } from 'react';

export interface PodiumContourTheme {
  tier: 'gold' | 'silver' | 'bronze' | 'worst1' | 'worst2' | 'worst3';
  label: string;
  borderHex: string;
  beamHex: string;
  secondaryHex: string;
  coreHex: string;
  glowRgba: string;
  haloRgba: string;
  innerGlowRgba: string;
  hoverHaloRgba: string;
  hoverInnerGlowRgba: string;
  rowWash: string;
  durationSec: number;
  delaySec: number;
  rankColorClass: string;
  rankPillClass: string;
}

const BEST_THEMES: [PodiumContourTheme, PodiumContourTheme, PodiumContourTheme] = [
  {
    tier: 'gold',
    label: 'Podio #1',
    borderHex: '#F59E0B',
    beamHex: '#FBBF24',
    secondaryHex: '#D97706',
    coreHex: '#FFFBEB',
    glowRgba: 'rgba(251,191,36,0.42)',
    haloRgba: 'rgba(245,158,11,0.16)',
    innerGlowRgba: 'rgba(251,191,36,0.09)',
    hoverHaloRgba: 'rgba(245,158,11,0.28)',
    hoverInnerGlowRgba: 'rgba(251,191,36,0.15)',
    rowWash:
      'linear-gradient(90deg, rgba(245,158,11,0.13) 0%, rgba(251,191,36,0.05) 34%, rgba(245,158,11,0.015) 70%, rgba(245,158,11,0.05) 100%)',
    durationSec: 5.4,
    delaySec: 0,
    rankColorClass: 'text-[#FDE68A]',
    rankPillClass:
      'bg-gradient-to-br from-[#F59E0B]/30 via-[#FDE68A]/20 to-[#B45309]/25 border-[#FBBF24]/70 text-[#FEF3C7] shadow-[0_0_12px_rgba(251,191,36,0.35)]',
  },
  {
    tier: 'silver',
    label: 'Podio #2',
    borderHex: '#38BDF8',
    beamHex: '#7DD3FC',
    secondaryHex: '#0284C7',
    coreHex: '#F0F9FF',
    glowRgba: 'rgba(56,189,248,0.38)',
    haloRgba: 'rgba(56,189,248,0.14)',
    innerGlowRgba: 'rgba(125,211,252,0.08)',
    hoverHaloRgba: 'rgba(56,189,248,0.24)',
    hoverInnerGlowRgba: 'rgba(125,211,252,0.14)',
    rowWash:
      'linear-gradient(90deg, rgba(56,189,248,0.11) 0%, rgba(186,230,253,0.04) 34%, rgba(14,165,233,0.012) 70%, rgba(56,189,248,0.04) 100%)',
    durationSec: 6.2,
    delaySec: -2.1,
    rankColorClass: 'text-[#BAE6FD]',
    rankPillClass:
      'bg-gradient-to-br from-[#E2E8F0]/22 via-[#7DD3FC]/18 to-[#0284C7]/22 border-[#7DD3FC]/65 text-[#E0F2FE] shadow-[0_0_10px_rgba(56,189,248,0.3)]',
  },
  {
    tier: 'bronze',
    label: 'Podio #3',
    borderHex: '#00F5B8',
    beamHex: '#2EF5B7',
    secondaryHex: '#059669',
    coreHex: '#ECFDF5',
    glowRgba: 'rgba(0,245,184,0.32)',
    haloRgba: 'rgba(0,245,184,0.12)',
    innerGlowRgba: 'rgba(46,245,183,0.07)',
    hoverHaloRgba: 'rgba(0,245,184,0.22)',
    hoverInnerGlowRgba: 'rgba(46,245,183,0.12)',
    rowWash:
      'linear-gradient(90deg, rgba(0,245,184,0.095) 0%, rgba(46,245,183,0.032) 34%, rgba(16,185,129,0.01) 70%, rgba(0,245,184,0.035) 100%)',
    durationSec: 7.0,
    delaySec: -4.2,
    rankColorClass: 'text-[#6EE7B7]',
    rankPillClass:
      'bg-gradient-to-br from-[#00F5B8]/22 via-[#6EE7B7]/14 to-[#059669]/22 border-[#2EF5B7]/60 text-[#D1FAE5] shadow-[0_0_10px_rgba(0,245,184,0.26)]',
  },
];

const WORST_THEMES: [PodiumContourTheme, PodiumContourTheme, PodiumContourTheme] = [
  {
    tier: 'worst1',
    label: 'Alerta #1',
    borderHex: '#F43F5E',
    beamHex: '#FB7185',
    secondaryHex: '#E11D48',
    coreHex: '#FFF1F2',
    glowRgba: 'rgba(244,63,94,0.40)',
    haloRgba: 'rgba(244,63,94,0.16)',
    innerGlowRgba: 'rgba(251,113,133,0.09)',
    hoverHaloRgba: 'rgba(244,63,94,0.27)',
    hoverInnerGlowRgba: 'rgba(251,113,133,0.15)',
    rowWash:
      'linear-gradient(90deg, rgba(244,63,94,0.13) 0%, rgba(251,113,133,0.045) 36%, rgba(244,63,94,0.015) 72%, rgba(244,63,94,0.04) 100%)',
    durationSec: 5.4,
    delaySec: 0,
    rankColorClass: 'text-[#FDA4AF]',
    rankPillClass:
      'bg-gradient-to-br from-[#F43F5E]/30 via-[#FB7185]/20 to-[#9F1239]/25 border-[#FB7185]/70 text-[#FFE4E6] shadow-[0_0_12px_rgba(244,63,94,0.34)]',
  },
  {
    tier: 'worst2',
    label: 'Alerta #2',
    borderHex: '#F97316',
    beamHex: '#FB923C',
    secondaryHex: '#EA580C',
    coreHex: '#FFF7ED',
    glowRgba: 'rgba(249,115,22,0.35)',
    haloRgba: 'rgba(249,115,22,0.14)',
    innerGlowRgba: 'rgba(251,146,60,0.08)',
    hoverHaloRgba: 'rgba(249,115,22,0.24)',
    hoverInnerGlowRgba: 'rgba(251,146,60,0.14)',
    rowWash:
      'linear-gradient(90deg, rgba(249,115,22,0.11) 0%, rgba(251,146,60,0.04) 36%, rgba(249,115,22,0.012) 72%, rgba(249,115,22,0.035) 100%)',
    durationSec: 6.2,
    delaySec: -2.1,
    rankColorClass: 'text-[#FED7AA]',
    rankPillClass:
      'bg-gradient-to-br from-[#F97316]/26 via-[#FB923C]/16 to-[#9A3412]/22 border-[#FB923C]/65 text-[#FFEDD5] shadow-[0_0_10px_rgba(249,115,22,0.28)]',
  },
  {
    tier: 'worst3',
    label: 'Alerta #3',
    borderHex: '#F59E0B',
    beamHex: '#FBBF24',
    secondaryHex: '#D97706',
    coreHex: '#FFFBEB',
    glowRgba: 'rgba(245,158,11,0.28)',
    haloRgba: 'rgba(245,158,11,0.12)',
    innerGlowRgba: 'rgba(251,191,36,0.07)',
    hoverHaloRgba: 'rgba(245,158,11,0.21)',
    hoverInnerGlowRgba: 'rgba(251,191,36,0.12)',
    rowWash:
      'linear-gradient(90deg, rgba(245,158,11,0.085) 0%, rgba(251,191,36,0.03) 36%, rgba(245,158,11,0.01) 72%, rgba(245,158,11,0.03) 100%)',
    durationSec: 7.0,
    delaySec: -4.2,
    rankColorClass: 'text-[#FDE68A]',
    rankPillClass:
      'bg-gradient-to-br from-[#F59E0B]/22 via-[#FBBF24]/14 to-[#92400E]/20 border-[#FBBF24]/55 text-[#FEF3C7] shadow-[0_0_8px_rgba(245,158,11,0.22)]',
  },
];

/**
 * Returns the subtle contour halo theme for Top Index podium rows (0, 1, 2).
 */
export function getPodiumContourTheme(
  rankIndex: number,
  isWorst: boolean
): PodiumContourTheme | null {
  if (rankIndex < 0 || rankIndex > 2) return null;
  const set = isWorst ? WORST_THEMES : BEST_THEMES;
  return set[rankIndex];
}

interface MeasuredRect {
  index: number;
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Top3ListGlowOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  rowRefs: React.MutableRefObject<Array<HTMLTableRowElement | null>>;
  rowCount: number;
  isWorst: boolean;
  hoveredIndex: number | null;
  /** Key that triggers re-measurement when rows, expansion, or columns change. */
  layoutKey: string;
}

/**
 * Renders a restrained, static luminous contour halo over the first 3 rows
 * of the Top Index player table, synchronized with horizontal scrolling and row expansion.
 */
export const Top3ListGlowOverlay: React.FC<Top3ListGlowOverlayProps> = ({
  containerRef,
  rowRefs,
  rowCount,
  isWorst,
  hoveredIndex,
  layoutKey,
}) => {
  const [rects, setRects] = useState<MeasuredRect[]>([]);
  const cappedCount = Math.min(3, Math.max(0, rowCount));

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || cappedCount === 0) {
      setRects([]);
      return;
    }

    const getTargetRows = (): Array<{ index: number; el: HTMLTableRowElement }> => {
      const found: Array<{ index: number; el: HTMLTableRowElement }> = [];
      const domRows = container.querySelectorAll<HTMLTableRowElement>('tr[data-top3-rank]');
      if (domRows.length > 0) {
        domRows.forEach((el) => {
          const rank = Number(el.getAttribute('data-top3-rank'));
          if (rank >= 1 && rank <= 3 && rank <= cappedCount) {
            found.push({ index: rank - 1, el });
          }
        });
        found.sort((a, b) => a.index - b.index);
        return found;
      }

      for (let i = 0; i < cappedCount; i++) {
        const tr = rowRefs.current[i];
        if (tr) found.push({ index: i, el: tr });
      }
      return found;
    };

    const measure = () => {
      const cRect = container.getBoundingClientRect();
      const scrollLeft = container.scrollLeft;
      const scrollTop = container.scrollTop;
      const targetRows = getTargetRows();
      const next: MeasuredRect[] = [];

      for (const { index, el } of targetRows) {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        next.push({
          index,
          top: Math.round((r.top - cRect.top + scrollTop) * 10) / 10,
          left: Math.round((r.left - cRect.left + scrollLeft) * 10) / 10,
          width: Math.round(r.width * 10) / 10,
          height: Math.round(r.height * 10) / 10,
        });
      }
      setRects(next);
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    const tableEl = container.querySelector('table');
    if (tableEl) ro.observe(tableEl);
    for (const { el } of getTargetRows()) {
      ro.observe(el);
    }

    const onResize = () => measure();
    window.addEventListener('resize', onResize);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, [containerRef, rowRefs, cappedCount, layoutKey]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20"
      data-testid="top3-list-glow-overlay"
    >
      {rects.map((rect) => {
        const theme = getPodiumContourTheme(rect.index, isWorst);
        if (!theme) return null;
        const isHovered = hoveredIndex === rect.index;
        const insetX = 3;
        const insetY = 2.5;
        const frameTop = rect.top + insetY;
        const frameLeft = rect.left + insetX;
        const frameW = Math.max(12, rect.width - insetX * 2);
        const frameH = Math.max(12, rect.height - insetY * 2);
        const svgInset = 1;
        const rx = 9;
        const gradId = `top3-halo-grad-${theme.tier}-${rect.index}`;

        return (
          <div
            key={`halo-${theme.tier}-${rect.index}`}
            data-testid={`top3-row-glow-${rect.index + 1}`}
            className="pointer-events-none absolute transition-[box-shadow,opacity] duration-300 ease-out"
            style={{
              top: frameTop,
              left: frameLeft,
              width: frameW,
              height: frameH,
              borderRadius: rx,
              opacity: isHovered ? 1 : 0.92,
              boxShadow: isHovered
                ? `0 0 18px ${theme.hoverHaloRgba}, inset 0 0 16px ${theme.hoverInnerGlowRgba}`
                : `0 0 11px ${theme.haloRgba}, inset 0 0 12px ${theme.innerGlowRgba}`,
            }}
          >
            <svg
              width={frameW}
              height={frameH}
              viewBox={`0 0 ${frameW} ${frameH}`}
              className="block overflow-visible"
            >
              <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={theme.beamHex} stopOpacity="0.72" />
                  <stop offset="28%" stopColor={theme.borderHex} stopOpacity="0.4" />
                  <stop offset="68%" stopColor={theme.secondaryHex} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={theme.borderHex} stopOpacity="0.34" />
                </linearGradient>
              </defs>

              {/* Layer 1: Whisper-soft diffused contour halo */}
              <rect
                x={svgInset}
                y={svgInset}
                width={Math.max(10, frameW - svgInset * 2)}
                height={Math.max(10, frameH - svgInset * 2)}
                rx={rx}
                ry={rx}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth={isHovered ? 3.8 : 2.8}
                style={{
                  filter: `blur(${isHovered ? 3.4 : 2.6}px)`,
                  opacity: isHovered ? 0.56 : 0.32,
                  transition: 'opacity 250ms ease, stroke-width 250ms ease',
                }}
              />

              {/* Layer 2: Delicate crisp hairline contour */}
              <rect
                x={svgInset}
                y={svgInset}
                width={Math.max(10, frameW - svgInset * 2)}
                height={Math.max(10, frameH - svgInset * 2)}
                rx={rx}
                ry={rx}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth={isHovered ? 1.2 : 0.95}
                style={{
                  opacity: isHovered ? 0.92 : 0.68,
                  transition: 'opacity 250ms ease',
                }}
              />

              {/* Layer 3: Subtle leading accent edge beside the rank pill */}
              <line
                x1={svgInset + 0.5}
                y1={svgInset + 10}
                x2={svgInset + 0.5}
                y2={frameH - svgInset - 10}
                stroke={theme.beamHex}
                strokeWidth={2}
                strokeLinecap="round"
                style={{
                  filter: `drop-shadow(0 0 5px ${theme.beamHex})`,
                  opacity: isHovered ? 0.88 : 0.56,
                  transition: 'opacity 250ms ease',
                }}
              />
            </svg>
          </div>
        );
      })}
    </div>
  );
};
