import type { PlayerMedicalProfile } from '../../engine/medicalTelemetry';
import type { RiskFactorId } from './RiskIndexModal';

export type RiskCardLevel = 'BAJO RIESGO' | 'RIESGO MODERADO' | 'ALTO RIESGO';

export type RiskCardFactorKey = 'recency' | 'recurrence' | 'load' | 'surface';

export interface RiskCardFactor {
  key: RiskCardFactorKey;
  factorId: RiskFactorId;
  label: string;
  valueText: string;
  percent: number;
  points: number;
  weightPct: number;
}

export interface RiskBreakdownCardData {
  riskScore: number;
  riskLevel: RiskCardLevel;
  factors: RiskCardFactor[];
  dominantFactor: {
    label: string;
    pointsText: string;
  };
}

export type SurfaceCardKey = 'hard_indoor' | 'clay' | 'grass';

export interface SurfaceCardItem {
  key: SurfaceCardKey;
  label: string;
  shortLabel: string;
  count: number;
}

export interface SurfaceIncidenceCardData {
  totalEvents: number;
  surfaces: SurfaceCardItem[];
}

const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.44;

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatPoints(pts: number): string {
  return pts > 0 ? `+${pts.toFixed(1)} pts` : '0 pts';
}

function cleanLabelForCallout(label: string): string {
  return label.replace(/:\s*$/, '').replace(/\s*\(.*?\)\s*$/, '').trim();
}

function findRecurrentZoneName(profile: PlayerMedicalProfile): string | null {
  const refDate = new Date(`${profile.timelineEndIso}T12:00:00Z`).getTime();
  const counts = new Map<string, number>();

  for (const ev of profile.events) {
    if (!ev.zoneLabel) continue;
    const evTime = new Date(
      ev.dateIso.includes('T') ? ev.dateIso : `${ev.dateIso}T00:00:00Z`
    ).getTime();
    const monthsAgo = Math.max(0, (refDate - evTime) / MS_PER_MONTH);
    if (monthsAgo <= 18) {
      counts.set(ev.zoneLabel, (counts.get(ev.zoneLabel) ?? 0) + 1);
    }
  }

  let bestZone: string | null = null;
  let bestCount = 0;
  for (const [zone, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestZone = zone;
    }
  }
  return bestCount >= 2 ? bestZone : null;
}

/**
 * Maps a real PlayerMedicalProfile to RiskBreakdownCard props
 * WITHOUT modifying any underlying risk calculation formula (40/30/20/10).
 */
export function buildRiskBreakdownData(profile: PlayerMedicalProfile): RiskBreakdownCardData {
  const { breakdown } = profile.risk;
  const riskScore = Math.max(0, Math.min(100, Math.round(profile.riskIndexPct)));

  const riskLevel: RiskCardLevel =
    profile.clinicalStatus === 'ALTO RIESGO'
      ? 'ALTO RIESGO'
      : profile.clinicalStatus === 'PRECAUCIÓN'
      ? 'RIESGO MODERADO'
      : 'BAJO RIESGO';

  const recurrentZone = findRecurrentZoneName(profile);
  const recurrenceLabel = recurrentZone
    ? `Recurrencia ${recurrentZone}:`
    : 'Recurrencia (18m):';

  const rawFactors: RiskCardFactor[] = [
    {
      key: 'recency',
      factorId: 'recencia',
      label: 'Recencia:',
      valueText: `${formatPoints(breakdown.recencia)} (40%)`,
      percent: clampPct((breakdown.recencia / 40) * 100),
      points: breakdown.recencia,
      weightPct: 40,
    },
    {
      key: 'recurrence',
      factorId: 'recurrencia',
      label: recurrenceLabel,
      valueText: `${formatPoints(breakdown.recurrencia)} (20%)`,
      percent: clampPct((breakdown.recurrencia / 20) * 100),
      points: breakdown.recurrencia,
      weightPct: 20,
    },
    {
      key: 'load',
      factorId: 'carga',
      label: 'Carga ICC v2:',
      valueText: `${formatPoints(breakdown.carga)} (25%)`,
      percent: clampPct((breakdown.carga / 25) * 100),
      points: breakdown.carga,
      weightPct: 25,
    },
    {
      key: 'surface',
      factorId: 'regreso',
      label: 'Regreso post-baja:',
      valueText: `${formatPoints(breakdown.regreso)} (15%)`,
      percent: clampPct((breakdown.regreso / 15) * 100),
      points: breakdown.regreso,
      weightPct: 15,
    },
  ];

  const sortedByPoints = [...rawFactors].sort((a, b) => b.points - a.points);
  const top = sortedByPoints[0];

  const dominantFactor =
    top && top.points > 0
      ? {
          label: cleanLabelForCallout(top.label),
          pointsText: formatPoints(top.points),
        }
      : {
          label: 'Sin factores activos',
          pointsText: '0 pts',
        };

  return {
    riskScore,
    riskLevel,
    factors: rawFactors,
    dominantFactor,
  };
}

export function eventMatchesSurfaceKey(
  surface: string | null | undefined,
  key: SurfaceCardKey
): boolean {
  const raw = (surface ?? '').trim();
  if (!raw || /^fuera de gira$/i.test(raw) || raw === '-' || /^n\/a$/i.test(raw)) {
    return false;
  }
  const parts = raw
    .split('/')
    .map((p) => p.trim())
    .filter((p) => p && !/^fuera de gira$/i.test(p));

  return parts.some((part) => {
    if (key === 'hard_indoor') return /dura|hard/i.test(part);
    if (key === 'clay') return /arcilla|clay/i.test(part);
    return /c[eé]sped|grass/i.test(part);
  });
}

/**
 * Buckets real court-surface events from PlayerMedicalProfile into
 * hard_indoor, clay, and grass. Splits dual-surface entries (e.g. "Arcilla / Césped")
 * and excludes off-tour entries ("Fuera de gira").
 */
export function buildSurfaceIncidenceData(
  profile: PlayerMedicalProfile
): SurfaceIncidenceCardData {
  let hardCount = 0;
  let hasIndoorHard = false;
  let hasOutdoorHard = false;
  let clayCount = 0;
  let grassCount = 0;
  let totalEvents = 0;

  for (const ev of profile.events) {
    const raw = (ev.surface ?? '').trim();
    if (!raw || /^fuera de gira$/i.test(raw) || raw === '-' || /^n\/a$/i.test(raw)) {
      continue;
    }
    const parts = raw
      .split('/')
      .map((p) => p.trim())
      .filter((p) => p && !/^fuera de gira$/i.test(p));

    if (parts.length === 0) continue;
    totalEvents += 1;

    if (eventMatchesSurfaceKey(raw, 'hard_indoor')) {
      hardCount += 1;
      for (const part of parts) {
        if (/dura|hard/i.test(part)) {
          if (/indoor/i.test(part)) {
            hasIndoorHard = true;
          } else {
            hasOutdoorHard = true;
          }
        }
      }
    }
    if (eventMatchesSurfaceKey(raw, 'clay')) clayCount += 1;
    if (eventMatchesSurfaceKey(raw, 'grass')) grassCount += 1;
  }

  const hardLabel =
    hasIndoorHard && !hasOutdoorHard
      ? 'Dura Indoor'
      : hasIndoorHard && hasOutdoorHard
      ? 'Dura / Indoor'
      : 'Dura';
  const hardShortLabel =
    hasIndoorHard && !hasOutdoorHard ? 'Dura indoor' : 'Dura';

  const surfaces: SurfaceCardItem[] = [
    {
      key: 'hard_indoor',
      label: hardLabel,
      shortLabel: hardShortLabel,
      count: hardCount,
    },
    {
      key: 'clay',
      label: 'Arcilla',
      shortLabel: 'Arcilla',
      count: clayCount,
    },
    {
      key: 'grass',
      label: 'Césped',
      shortLabel: 'Césped',
      count: grassCount,
    },
  ];

  return {
    totalEvents,
    surfaces,
  };
}
