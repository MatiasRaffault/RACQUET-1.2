import type { ComputedPlayerRow, FilterState, MetricDefinition } from '../types/rapid';

export function getPeriodShortTag(period: FilterState['period']): string {
  switch (period) {
    case 'SEASON':
      return 'TEMP';
    case 'ALL':
      return 'HIST';
    default:
      return period;
  }
}

export function getMetricUnitLabel(def: MetricDefinition): string {
  if (def.key === 'acesPerMatch') return 'Aces/partido';
  if (def.key === 'doubleFaultsPerMatch') return 'Dobles/partido';
  if (def.format === 'pct' || def.format === 'pct1') return 'Porcentaje';
  if (def.format === 'hours') return 'Horas';
  if (def.format === 'mult2') return 'Índice';
  if (def.shortLabel.length <= 12) return `${def.shortLabel}/partido`;
  return def.shortLabel;
}

export function getMetricKpiUnit(def: MetricDefinition): string {
  if (def.key === 'acesPerMatch') return 'Aces/p';
  if (def.key === 'doubleFaultsPerMatch') return 'DF/p';
  if (def.format === 'pct' || def.format === 'pct1') return '%';
  if (def.format === 'hours') return 'h';
  return def.shortLabel;
}

export function getTopIndexDeltaState(
  delta: number,
  sortDir: MetricDefinition['sortDir']
): {
  isPositive: boolean;
  arrow: '▲' | '▼';
  sign: '+' | '';
  colorClass: string;
} {
  const safe = Number.isFinite(delta) ? delta : 0;
  const isPositive = sortDir === 'asc' ? safe <= 0 : safe >= 0;
  return {
    isPositive,
    arrow: safe >= 0 ? '▲' : '▼',
    sign: safe >= 0 ? '+' : '',
    colorClass: isPositive ? 'text-[#34D399]' : 'text-[#FB7185]',
  };
}

export function computeSplineAxisTicks(
  minAxis: number,
  maxAxis: number,
  segments = 4
): number[] {
  const lo = Number.isFinite(minAxis) ? minAxis : 0;
  const hi = Number.isFinite(maxAxis) && maxAxis > lo ? maxAxis : lo + 1;
  const count = Math.max(2, Math.floor(segments));
  const step = (hi - lo) / count;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) {
    const raw = lo + step * i;
    const rounded = hi - lo <= 8 ? Math.round(raw * 10) / 10 : Math.round(raw);
    ticks.push(rounded);
  }
  return ticks;
}

export function getCompactOpponentLabel(label: string, totalCount: number): string {
  const trimmed = label.trim();
  if (totalCount <= 7) {
    return trimmed.length > 10 ? `${trimmed.slice(0, 9)}…` : trimmed;
  }
  if (totalCount <= 12) {
    return trimmed.length > 6 ? `${trimmed.slice(0, 5)}…` : trimmed;
  }
  const parts = trimmed.split(/\s+/);
  const surname = parts[parts.length - 1] ?? trimmed;
  const clean = surname.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ-]/g, '');
  if (clean.includes('-')) {
    return clean.split('-')[0].slice(0, 3);
  }
  return clean.slice(0, 3);
}

/**
 * Toggles podium card selection: clicking the currently expanded card collapses it
 * back to null; clicking any other card selects and expands it.
 */
export function togglePodiumPlayerSelection(
  currentSelectedId: string | null,
  clickedPlayerId: string
): string | null {
  return currentSelectedId === clickedPlayerId ? null : clickedPlayerId;
}

/**
 * Resolves the featured player shown in the Top Index 64%/36% analytical panel.
 * Returns null when no card is explicitly selected so the user sees the Top Index
 * ranking list immediately on entry.
 */
export function resolveFeaturedTopIndexRow(
  podium: ComputedPlayerRow[],
  rows: ComputedPlayerRow[],
  allRows: ComputedPlayerRow[],
  selectedPlayerId: string | null
): ComputedPlayerRow | null {
  if (!selectedPlayerId) return null;
  const inRows = rows.find((r) => r.player.playerId === selectedPlayerId);
  if (inRows) return inRows;
  const inPodium = podium.find((r) => r.player.playerId === selectedPlayerId);
  if (inPodium) return inPodium;
  const inAll = allRows.find((r) => r.player.playerId === selectedPlayerId);
  if (inAll) return inAll;
  return null;
}

export function getTraitBarTheme(
  value: number,
  isWeakness: boolean,
  strengthIdx: number
): {
  barColor: string;
  barGlow: string;
  iconClass: string;
  badgeClass: string;
  pillBorderClass: string;
} {
  if (isWeakness) {
    return {
      barColor: '#F59E0B',
      barGlow: 'rgba(245,158,11,0.45)',
      iconClass: 'text-[#FBBF24]',
      badgeClass: 'bg-[#F59E0B] text-[#050A14]',
      pillBorderClass: 'border-[#F59E0B]/30',
    };
  }
  if (value >= 88 || strengthIdx === 0) {
    return {
      barColor: '#10B981',
      barGlow: 'rgba(16,185,129,0.5)',
      iconClass: 'text-[#34D399]',
      badgeClass: 'bg-[#10B981] text-[#050A14]',
      pillBorderClass: 'border-[#10B981]/30',
    };
  }
  if (strengthIdx === 1) {
    return {
      barColor: '#10B981',
      barGlow: 'rgba(16,185,129,0.4)',
      iconClass: 'text-[#34D399]',
      badgeClass: 'bg-[#10B981]/90 text-[#050A14]',
      pillBorderClass: 'border-[#1E293B]',
    };
  }
  return {
    barColor: '#0EA5E9',
    barGlow: 'rgba(14,165,233,0.45)',
    iconClass: 'text-[#38BDF8]',
    badgeClass: 'bg-[#0EA5E9] text-[#050A14]',
    pillBorderClass: 'border-[#0EA5E9]/30',
  };
}
