import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export interface InfoTooltipProps {
  title: string;
  description: string;
  formulaOrRule?: string;
  marketsOrInsight?: string;
  className?: string;
  iconClassName?: string;
  ariaLabel?: string;
}

const POPOVER_MAX_WIDTH = 300;
const VIEWPORT_MARGIN = 12;
const TRIGGER_GAP = 8;

/**
 * Reusable subtle `(i)` popover rendered via portal to avoid clipping inside
 * overflow-x-auto tables, cards, or accordions. Stops event propagation so
 * clicking/hovering never triggers row expand, column sorting, tab switch, or podium click.
 */
export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  description,
  formulaOrRule,
  marketsOrInsight,
  className = '',
  iconClassName = 'w-3.5 h-3.5',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: 0,
    left: 0,
    ready: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 110);
  }, [clearCloseTimer]);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const popoverEl = popoverRef.current;
    if (!triggerEl || !popoverEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const popRect = popoverEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const popW = Math.min(popRect.width || POPOVER_MAX_WIDTH, vw - VIEWPORT_MARGIN * 2);
    const popH = popRect.height || 120;

    // Prefer opening above the icon when close to the bottom, otherwise below
    let top = triggerRect.bottom + TRIGGER_GAP;
    if (top + popH > vh - VIEWPORT_MARGIN && triggerRect.top - TRIGGER_GAP - popH >= VIEWPORT_MARGIN) {
      top = triggerRect.top - TRIGGER_GAP - popH;
    }
    top = Math.max(VIEWPORT_MARGIN, Math.min(top, vh - popH - VIEWPORT_MARGIN));

    // Center horizontally over the trigger and clamp cleanly inside viewport
    let left = triggerRect.left + triggerRect.width / 2 - popW / 2;
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - popW - VIEWPORT_MARGIN));

    setCoords({ top, left, ready: true });
  }, []);

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    } else {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
    }
  }, [open, title, description, formulaOrRule, marketsOrInsight, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDownOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setPinned(false);
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(false);
        setOpen(false);
      }
    };

    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('touchstart', handlePointerDownOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('touchstart', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    clearCloseTimer();
    if (pinned) {
      setPinned(false);
      setOpen(false);
    } else {
      setPinned(true);
      setOpen(true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.stopPropagation();
      e.preventDefault();
      clearCloseTimer();
      setPinned((p) => {
        const next = !p;
        setOpen(next);
        return next;
      });
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setPinned(false);
      setOpen(false);
    }
  };

  return (
    <span
      className={`inline-flex items-center shrink-0 align-middle ${className}`}
      onClick={stop}
      onMouseDown={stop}
      onPointerDown={stop}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel ?? `Información sobre ${title}`}
        aria-expanded={open}
        onMouseEnter={() => {
          clearCloseTimer();
          setOpen(true);
        }}
        onMouseLeave={() => {
          if (!pinned) scheduleClose();
        }}
        onFocus={() => {
          clearCloseTimer();
          setOpen(true);
        }}
        onBlur={() => {
          if (!pinned) scheduleClose();
        }}
        onClick={handleClick}
        onMouseDown={stop}
        onPointerDown={stop}
        onKeyDown={handleKeyDown}
        className={`inline-flex items-center justify-center rounded-full p-[1px] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#00F5B8] ${
          open ? 'text-[#00F5B8]' : 'text-slate-400 hover:text-[#00F5B8]'
        }`}
      >
        <Info className={iconClassName} aria-hidden="true" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="tooltip"
            onClick={stop}
            onMouseDown={stop}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={() => {
              if (!pinned) scheduleClose();
            }}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 'max-content',
              maxWidth: `min(${POPOVER_MAX_WIDTH}px, calc(100vw - ${VIEWPORT_MARGIN * 2}px))`,
              visibility: coords.ready ? 'visible' : 'hidden',
            }}
            className="bg-[#0B1324] border border-white/15 rounded-lg p-3 text-xs leading-relaxed shadow-xl z-50 text-left font-sans font-normal normal-case tracking-normal text-[#E2E8F0] pointer-events-auto"
          >
            <div className="font-bold text-white text-[12.5px] leading-snug mb-1">{title}</div>
            <p className="text-[#CBD5E1] text-[12px] leading-relaxed">{description}</p>
            {formulaOrRule && (
              <div className="mt-2 pt-1.5 border-t border-white/10 text-[11px] font-mono text-[#00F5B8]/90 leading-snug">
                <span className="font-sans font-semibold text-slate-400 mr-1">Cálculo:</span>
                {formulaOrRule}
              </div>
            )}
            {marketsOrInsight && (
              <div className="mt-1.5 pt-1.5 border-t border-white/[0.08] text-[11px] text-[#93C5FD] leading-snug">
                <span className="font-semibold text-slate-400 mr-1">Lectura / Mercados:</span>
                {marketsOrInsight}
              </div>
            )}
          </div>,
          document.body
        )}
    </span>
  );
};
