/**
 * Shared Tailwind v4 neon button, tab, and filter styles for the Players view,
 * matching the "Data Bet" (emerald -> cyan) and "Resumen Bet" (electric sky -> blue)
 * visual system requested for visual consistency across the app.
 */

export const NEON_PRIMARY_ACTIVE =
  'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 border border-emerald-300/80 shadow-[0_0_18px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] font-semibold';

export const NEON_PRIMARY_INACTIVE =
  'bg-slate-900/70 border border-slate-700/70 text-slate-300 font-semibold hover:border-emerald-400/60 hover:text-white hover:shadow-[0_0_12px_rgba(16,185,129,0.35)]';

export const NEON_SECONDARY_ACTIVE =
  'bg-gradient-to-r from-sky-400 to-blue-600 text-white border border-sky-300/75 shadow-[0_0_12px_rgba(14,165,233,0.38),inset_0_1px_1px_rgba(255,255,255,0.28)] font-semibold';

export const NEON_SECONDARY_INACTIVE =
  'bg-slate-900/70 border border-slate-700/70 text-slate-300 font-semibold hover:border-sky-400/55 hover:text-white hover:shadow-[0_0_9px_rgba(14,165,233,0.24)]';

export const NEON_SELECT_CONTROL =
  'h-8 pl-3 pr-7 rounded-lg bg-slate-900/70 border border-slate-700/70 text-xs font-semibold text-slate-200 hover:border-sky-400/55 hover:text-white hover:shadow-[0_0_9px_rgba(14,165,233,0.24)] focus:outline-none focus:border-sky-300/75 focus:shadow-[0_0_9px_rgba(14,165,233,0.24)] transition-all duration-200 cursor-pointer';
