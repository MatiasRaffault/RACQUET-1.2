import type {
  LiveSurfaceKey,
  PlayerMatchPerspective,
  RankingStatsWindowKey,
} from '../../types/rapid';
import { filterPlayerMatches } from '../../engine/analyticsEngine';

export type WinRateSurfaceLabel = 'Todas' | 'Dura' | 'Arcilla' | 'Césped';

export interface WinRateWindowOption {
  key: RankingStatsWindowKey;
  label: string;
}

export interface WinRateSurfaceOption {
  label: WinRateSurfaceLabel;
  key: LiveSurfaceKey;
}

export const WIN_RATE_WINDOWS: readonly WinRateWindowOption[] = [
  { key: 'U5', label: 'U5' },
  { key: 'U10', label: 'U10' },
  { key: 'U15', label: 'U15' },
  { key: 'U20', label: 'U20' },
  { key: 'SEASON', label: 'Temp' },
  { key: 'ALL', label: 'Hist' },
] as const;

export const WIN_RATE_SURFACES: readonly WinRateSurfaceOption[] = [
  { label: 'Todas', key: 'All' },
  { label: 'Dura', key: 'Hard' },
  { label: 'Arcilla', key: 'Clay' },
  { label: 'Césped', key: 'Grass' },
] as const;

export interface WinRateSurfaceTheme {
  accent: string;
  text: string;
  topLine: string;
  activeBtn: string;
  tag: string;
  capsuleBorder: string;
  capsuleBg: string;
}

export const SURFACE_THEME: Record<WinRateSurfaceLabel, WinRateSurfaceTheme> = {
  Todas: {
    accent: '#0EA5E9',
    text: '#38BDF8',
    topLine: 'via-[#10B981]/50',
    activeBtn:
      'bg-[#0EA5E9]/18 border-[#0EA5E9]/70 text-[#38BDF8] shadow-[0_0_10px_rgba(14,165,233,0.3)]',
    tag: 'bg-[#111B2E] border-[#334155] text-[#CBD5E1]',
    capsuleBorder: 'border-[#1E293B]',
    capsuleBg: 'bg-gradient-to-b from-[#131E33] to-[#0D1526]',
  },
  Dura: {
    accent: '#0EA5E9',
    text: '#38BDF8',
    topLine: 'via-[#0EA5E9]/70',
    activeBtn:
      'bg-[#0EA5E9]/20 border-[#0EA5E9]/80 text-[#38BDF8] shadow-[0_0_12px_rgba(14,165,233,0.4)]',
    tag: 'bg-[#0EA5E9]/15 border-[#0EA5E9]/60 text-[#38BDF8]',
    capsuleBorder: 'border-[#0EA5E9]/35',
    capsuleBg: 'bg-gradient-to-b from-[#0F2440] to-[#0B1526]',
  },
  Arcilla: {
    accent: '#F59E0B',
    text: '#FBBF24',
    topLine: 'via-[#F59E0B]/70',
    activeBtn:
      'bg-[#F59E0B]/20 border-[#F59E0B]/80 text-[#FBBF24] shadow-[0_0_12px_rgba(245,158,11,0.4)]',
    tag: 'bg-[#F59E0B]/15 border-[#F59E0B]/60 text-[#FBBF24]',
    capsuleBorder: 'border-[#F59E0B]/35',
    capsuleBg: 'bg-gradient-to-b from-[#2C1F12] to-[#121118]',
  },
  Césped: {
    accent: '#10B981',
    text: '#34D399',
    topLine: 'via-[#10B981]/70',
    activeBtn:
      'bg-[#10B981]/20 border-[#10B981]/80 text-[#34D399] shadow-[0_0_12px_rgba(16,185,129,0.4)]',
    tag: 'bg-[#10B981]/15 border-[#10B981]/60 text-[#34D399]',
    capsuleBorder: 'border-[#10B981]/35',
    capsuleBg: 'bg-gradient-to-b from-[#0D2922] to-[#0B171A]',
  },
};

export interface WinRateStreak {
  type: 'W' | 'L';
  count: number;
  label: string;
}

export interface WinRateStats {
  total: number;
  wins: number;
  losses: number;
  winRate: number;
  lossRate: number;
  hasMatches: boolean;
  streak: WinRateStreak | null;
  windowLabel: string;
  surfaceLabel: WinRateSurfaceLabel;
}

export function getWindowLabel(windowKey: RankingStatsWindowKey): string {
  return WIN_RATE_WINDOWS.find((w) => w.key === windowKey)?.label ?? windowKey;
}

export function getSurfaceKey(surfaceLabel: WinRateSurfaceLabel): LiveSurfaceKey {
  return WIN_RATE_SURFACES.find((s) => s.label === surfaceLabel)?.key ?? 'All';
}

export function computeWinRateStats(
  matches: PlayerMatchPerspective[],
  windowKey: RankingStatsWindowKey,
  surfaceLabel: WinRateSurfaceLabel,
  referenceYear?: number
): WinRateStats {
  const officialSorted = matches
    .filter(
      (m) =>
        m.status === 'Finished' &&
        !m.isExhibition &&
        m.tournamentLevel !== 'E'
    )
    .slice()
    .sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.date.localeCompare(a.date);
    });

  const surfaceKey = getSurfaceKey(surfaceLabel);
  const filtered = filterPlayerMatches(
    officialSorted,
    surfaceKey,
    'ALL',
    windowKey,
    referenceYear
  );

  const total = filtered.length;
  const wins = filtered.reduce((acc, m) => acc + (m.won ? 1 : 0), 0);
  const losses = total - wins;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
  const lossRate = total > 0 ? 100 - winRate : 0;

  let streak: WinRateStreak | null = null;
  if (total > 0) {
    const firstWon = filtered[0].won;
    let count = 0;
    for (const match of filtered) {
      if (match.won === firstWon) {
        count += 1;
      } else {
        break;
      }
    }
    const type: 'W' | 'L' = firstWon ? 'W' : 'L';
    streak = {
      type,
      count,
      label: `${type}${count}`,
    };
  }

  return {
    total,
    wins,
    losses,
    winRate,
    lossRate,
    hasMatches: total > 0,
    streak,
    windowLabel: getWindowLabel(windowKey),
    surfaceLabel,
  };
}
