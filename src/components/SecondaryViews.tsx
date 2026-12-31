import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Flame,
  MapPin,
  Newspaper,
  Sliders,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  BaseSurface,
  ComputedPlayerRow,
  ContextNewsItem,
  PlayerRecord,
  RapidMarket,
  RapidTour,
  TournamentInfo,
} from '../types/rapid';
import { computeDynamicPropProjection } from '../engine/analyticsEngine';
import { CountryFlag } from './CountryFlag';
import { PlayerPortrait } from './PlayerPortrait';

const MARKET_OPTIONS: Array<{ id: RapidMarket; label: string; defaultLine: number; step: number }> = [
  { id: 'ACES', label: 'Aces', defaultLine: 11.5, step: 0.5 },
  { id: 'DOUBLE_FAULTS', label: 'Dobles faltas', defaultLine: 2.5, step: 0.5 },
  { id: 'BREAK_POINTS_CONVERTED', label: 'Quiebres', defaultLine: 2.5, step: 0.5 },
  { id: 'TOTAL_GAMES', label: 'Total juegos', defaultLine: 22.5, step: 0.5 },
  { id: 'PLAYER_GAMES', label: 'Juegos jugador', defaultLine: 12.5, step: 0.5 },
  { id: 'GAME_HANDICAP', label: 'Hándicap juegos', defaultLine: -2.5, step: 0.5 },
  { id: 'FIRST_SET_GAMES', label: 'Juegos 1er set', defaultLine: 9.5, step: 0.5 },
  { id: 'TOTAL_SETS', label: 'Total sets', defaultLine: 2.5, step: 0.5 },
  { id: 'TIEBREAKS', label: 'Tiebreaks', defaultLine: 0.5, step: 0.5 },
];

export const HomeView: React.FC<{
  tour: RapidTour;
  rows: ComputedPlayerRow[];
  featuredMatches: Array<{
    id: string;
    tour: RapidTour;
    tournament: string;
    round: string;
    surface: BaseSurface;
    time: string;
    status: 'live' | 'upcoming';
    playerA: string;
    rankA: number;
    playerB: string;
    rankB: number;
    scoreSummary: string;
    suggestedProp: string;
    probPct: number | null;
  }>;
  onGoTopIndex: () => void;
  onGoProps: (playerId?: string) => void;
}> = ({ tour, rows, featuredMatches, onGoTopIndex, onGoProps }) => {
  const tourMatches = featuredMatches.filter((m) => m.tour === tour);
  const liveCount = tourMatches.filter((m) => m.status === 'live').length;
  const hasBoxScoreStats = rows.some((r) => r.observedSample > 0);
  const primaryTournament = tourMatches[0]?.tournament ?? 'Circuito activo';
  const primarySurface = tourMatches[0]?.surface ?? 'Hard';
  const topMomentum = [...rows]
    .sort((a, b) => {
      if (hasBoxScoreStats) return b.activeMetricDelta - a.activeMetricDelta;
      return (b.player.formPointsLast12 ?? -1) - (a.player.formPointsLast12 ?? -1);
    })
    .slice(0, 4);
  const fatigueAlerts = [...rows]
    .sort((a, b) => b.physicalLoad.fat14dHours - a.physicalLoad.fat14dHours)
    .slice(0, 4);
  const hasFatigueData = fatigueAlerts.some((r) => r.physicalLoad.fat14dHours > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white tracking-tight">Home</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FF6800]/15 border border-[#FF6800]/40 text-xs font-semibold text-[#FF6800]">
              {tour} · Resumen Ejecutivo
            </span>
          </div>
          <p className="text-sm text-[#94A3B8] mt-1">
            Pulso diario del circuito {tour}, partidos destacados y forma actual desde TennisStats.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoTopIndex}
            className="h-9 px-4 rounded-lg bg-[#008BFF] hover:bg-[#008BFF]/90 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <span>Abrir Top Index</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onGoProps()}
            className="h-9 px-4 rounded-lg bg-[#0E1729] hover:bg-[#16223A] border border-white/10 text-[#00F5B8] text-xs font-semibold transition-colors"
          >
            Players
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Jugadores cargados', value: `${rows.length}`, accent: 'text-white' },
          {
            label: hasBoxScoreStats ? 'Líder Aces U5' : 'Líder Forma U12',
            value: hasBoxScoreStats
              ? topMomentum[0]
                ? `${topMomentum[0].u5AvgForMetric.toFixed(1)}`
                : '—'
              : topMomentum[0]?.player.formPointsLast12 != null
              ? `${topMomentum[0].player.formPointsLast12.toFixed(1)}`
              : '—',
            sub: topMomentum[0]?.player.shortName,
            accent: 'text-[#00F5B8]',
          },
          {
            label: 'Partidos en vivo',
            value: `${liveCount}`,
            sub: liveCount > 0 ? primaryTournament : `${tourMatches.length} programados`,
            accent: 'text-[#FF6800]',
          },
          {
            label: hasFatigueData ? 'Mayor Fatiga 14d' : 'Total partidos ' + tour,
            value: hasFatigueData
              ? fatigueAlerts[0]
                ? `${fatigueAlerts[0].physicalLoad.fat14dHours.toFixed(1)}h`
                : '—'
              : `${tourMatches.length}`,
            sub: hasFatigueData ? fatigueAlerts[0]?.player.shortName : `${primaryTournament}`,
            accent: 'text-[#CBFF00]',
          },
        ].map((k) => (
          <div key={k.label} className="rounded-xl bg-[#0E1729] border border-white/[0.08] p-4">
            <div className="text-xs text-[#94A3B8]">{k.label}</div>
            <div className={`mt-1.5 font-mono tabular-nums text-2xl font-bold ${k.accent}`}>
              {k.value}
            </div>
            {k.sub && <div className="mt-0.5 text-[11px] text-[#64748B] truncate">{k.sub}</div>}
          </div>
        ))}
      </div>

      {/* Featured Matches + Momentum */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-2xl bg-[#0E1729] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Partidos en vivo y próximos · {tour}</h2>
            <span className="text-xs text-[#94A3B8]">
              {tourMatches.length > 0 ? `${primarySurface} · ${tourMatches.length} partidos` : 'Sin partidos'}
            </span>
          </div>
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1 scrollbar-thin-subtle">
            {tourMatches.length === 0 ? (
              <div className="rounded-xl bg-[#090E1A] border border-white/[0.06] p-6 text-center text-xs text-[#94A3B8]">
                Sin partidos registrados para {tour} en el snapshot local.
              </div>
            ) : (
              tourMatches.slice(0, 20).map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#090E1A] border border-white/[0.06] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
                      <span className={m.status === 'live' ? 'text-[#FF6800] font-semibold' : 'text-[#94A3B8]'}>
                        {m.status === 'live' ? '● EN VIVO' : m.time}
                      </span>
                      <span>·</span>
                      <span>{m.tournament}</span>
                      <span>·</span>
                      <span>{m.surface}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white">
                      {m.playerA}{' '}
                      <span className="font-mono text-[#64748B]">
                        {m.rankA > 0 ? `#${m.rankA}` : 'S/R'}
                      </span>{' '}
                      <span className="text-[#64748B] mx-1">vs</span> {m.playerB}{' '}
                      <span className="font-mono text-[#64748B]">
                        {m.rankB > 0 ? `#${m.rankB}` : 'S/R'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-mono text-[#CBD5E1]">{m.scoreSummary}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#94A3B8]">
                      {m.probPct !== null ? 'Prop sugerido' : 'Referencia real'}
                    </div>
                    <div className="text-xs font-semibold text-[#00F5B8]">{m.suggestedProp}</div>
                    {m.probPct !== null ? (
                      <div className="mt-1 font-mono tabular-nums text-[11px] text-white">
                        Modelo: {m.probPct}%
                      </div>
                    ) : (
                      <div className="mt-1 font-mono tabular-nums text-[11px] text-[#64748B]">
                        {m.status === 'live' ? 'En juego' : m.round}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl bg-[#0E1729] border border-white/[0.08] p-4">
            <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#00F5B8]" />
              <span>{hasBoxScoreStats ? 'Mayor Momentum U5 (Δ)' : 'Mayor Forma U12 (TennisStats)'}</span>
            </h2>
            <div className="space-y-2.5">
              {topMomentum.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#090E1A] border border-white/[0.06] text-center text-xs text-[#94A3B8]">
                  Sin jugadores cargados para {tour}.
                </div>
              ) : (
                topMomentum.map((r) => (
                  <button
                    key={r.player.playerId}
                    type="button"
                    onClick={() => onGoProps(r.player.playerId)}
                    className="w-full p-2.5 rounded-xl bg-[#090E1A] hover:bg-[#16223A] border border-white/[0.06] flex items-center justify-between transition-colors text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerPortrait player={r.player} variant="avatar" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {r.player.officialName}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] font-mono">
                          {r.player.latestRank >= 999 ? 'S/R' : `#${r.player.latestRank}`} ·{' '}
                          {hasBoxScoreStats
                            ? r.dna.styleTag.split('/')[0].trim()
                            : r.allMatches[0]?.tournamentName ?? 'TennisStats'}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#00F5B8]">
                      {hasBoxScoreStats
                        ? `▲ ${r.activeMetricDelta >= 0 ? '+' : ''}${r.activeMetricDelta.toFixed(1)}`
                        : r.player.formPointsLast12 != null
                        ? `${r.player.formPointsLast12.toFixed(1)} pts`
                        : '—'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0E1729] border border-white/[0.08] p-4">
            <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#FF6800]" />
              <span>{hasFatigueData ? 'Alertas Fatiga 14d' : 'Próximos duelos clave'}</span>
            </h2>
            <div className="space-y-2">
              {hasFatigueData ? (
                fatigueAlerts.map((r) => (
                  <div
                    key={r.player.playerId}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-white/[0.05] last:border-b-0"
                  >
                    <span className="text-[#E2E8F0]">{r.player.officialName}</span>
                    <span className="font-mono tabular-nums text-[#FFB84D] font-semibold">
                      {r.physicalLoad.fat14dHours.toFixed(1)}h · {r.physicalLoad.marathonAlert}
                    </span>
                  </div>
                ))
              ) : tourMatches.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#090E1A] border border-white/[0.06] text-center text-xs text-[#94A3B8]">
                  —
                </div>
              ) : (
                tourMatches.slice(0, 4).map((m) => (
                  <div
                    key={`next-${m.id}`}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-white/[0.05] last:border-b-0"
                  >
                    <span className="text-[#E2E8F0] truncate">
                      {m.playerA} vs {m.playerB}
                    </span>
                    <span className="font-mono tabular-nums text-[#FFB84D] font-semibold shrink-0">
                      {m.status === 'live' ? 'EN VIVO' : m.time.split('·')[0].trim()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TrendsView: React.FC<{
  tour: RapidTour;
  rows: ComputedPlayerRow[];
  onOpenInTopIndex: (playerId: string) => void;
}> = ({ tour, rows, onOpenInTopIndex }) => {
  const [regimeFilter, setRegimeFilter] = useState<'ALL' | 'UP' | 'DOWN'>('ALL');
  const sorted = useMemo(() => {
    const filtered = rows.filter((r) => {
      if (regimeFilter === 'UP') return r.activeMetricDelta >= 0;
      if (regimeFilter === 'DOWN') return r.activeMetricDelta < 0;
      return true;
    });
    return [...filtered].sort(
      (a, b) => Math.abs(b.activeMetricDelta) - Math.abs(a.activeMetricDelta)
    );
  }, [rows, regimeFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white tracking-tight">Trends</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#CBFF00]/15 border border-[#CBFF00]/40 text-xs font-semibold text-[#CBFF00]">
              {tour} · Regímenes & Regresión
            </span>
          </div>
          <p className="text-sm text-[#94A3B8] mt-1">
            Detección de picos positivos, baches estadísticos y pendiente OLS en los últimos 12 partidos.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 bg-[#0E1729] p-1 rounded-lg border border-white/[0.08]">
          {[
            { id: 'ALL', label: 'Todos' },
            { id: 'UP', label: 'Tendencia ▲' },
            { id: 'DOWN', label: 'Regresión ▼' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRegimeFilter(opt.id as 'ALL' | 'UP' | 'DOWN')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                regimeFilter === opt.id
                  ? 'bg-[#CBFF00] text-[#060912] font-semibold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sorted.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 rounded-2xl bg-[#0E1729] border border-white/[0.08] p-10 text-center text-sm text-[#94A3B8]">
            Sin dato en vivo / Esperando sincronización
          </div>
        ) : (
        sorted.map((r) => {
          const isUp = r.activeMetricDelta >= 0;
          return (
            <article
              key={r.player.playerId}
              className="rounded-2xl bg-[#0E1729] border border-white/[0.08] p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerPortrait player={r.player} variant="avatar" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {r.player.officialName}
                    </div>
                    <div className="text-[11px] text-[#94A3B8] font-mono">
                      {r.player.tour} #{r.player.latestRank} · {r.sequence.regime.replace('_', ' ')}
                    </div>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono tabular-nums text-xs font-bold border ${
                    isUp
                      ? 'bg-[#00F5B8]/15 text-[#00F5B8] border-[#00F5B8]/30'
                      : 'bg-[#FF4D2E]/15 text-[#FF4D2E] border-[#FF4D2E]/30'
                  }`}
                >
                  {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {isUp ? '+' : ''}
                  {r.activeMetricDelta.toFixed(1)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-[#090E1A] border border-white/[0.05]">
                  <div className="text-[10px] text-[#94A3B8]">Media U5</div>
                  <div className="font-mono tabular-nums font-semibold text-white">
                    {r.u5AvgForMetric.toFixed(1)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#090E1A] border border-white/[0.05]">
                  <div className="text-[10px] text-[#94A3B8]">Media Base</div>
                  <div className="font-mono tabular-nums font-semibold text-[#CBD5E1]">
                    {r.baselineAvgForMetric.toFixed(1)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#090E1A] border border-white/[0.05]">
                  <div className="text-[10px] text-[#94A3B8]">Consist.</div>
                  <div className="font-mono tabular-nums font-semibold text-[#CBFF00]">
                    {r.windowSummary.consistency}%
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#94A3B8] leading-relaxed">{r.sequence.summary}</p>

              <button
                type="button"
                onClick={() => onOpenInTopIndex(r.player.playerId)}
                className="w-full h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-white transition-colors"
              >
                Ver desglose en Top Index
              </button>
            </article>
          );
        })
        )}
      </div>
    </div>
  );
};

export const PlayerPropsView: React.FC<{
  tour: RapidTour;
  players: PlayerRecord[];
  initialPlayerId?: string | null;
}> = ({ tour, players, initialPlayerId }) => {
  const tourPlayers = useMemo(() => players.filter((p) => p.identity.tour === tour), [players, tour]);
  const [selectedId, setSelectedId] = useState<string>(
    initialPlayerId && tourPlayers.some((p) => p.identity.playerId === initialPlayerId)
      ? initialPlayerId
      : tourPlayers[0]?.identity.playerId ?? ''
  );
  const [market, setMarket] = useState<RapidMarket>('ACES');
  const [line, setLine] = useState<number>(tour === 'ATP' ? 14.5 : 7.5);
  const [side, setSide] = useState<'OVER' | 'UNDER'>('OVER');
  const [surface, setSurface] = useState<BaseSurface>('Clay');
  const [windowSize, setWindowSize] = useState<number>(10);
  const [oppRank, setOppRank] = useState<number>(28);

  const selectedPlayer =
    tourPlayers.find((p) => p.identity.playerId === selectedId) ?? tourPlayers[0];

  const projection = useMemo(() => {
    if (!selectedPlayer) return null;
    return computeDynamicPropProjection(
      selectedPlayer,
      market,
      line,
      side,
      surface,
      windowSize,
      oppRank
    );
  }, [selectedPlayer, market, line, side, surface, windowSize, oppRank]);

  const screenerRows = useMemo(() => {
    return tourPlayers
      .slice(0, 10)
      .map((p) => ({
        player: p.identity,
        proj: computeDynamicPropProjection(p, market, line, side, surface, windowSize, oppRank),
      }))
      .sort((a, b) => b.proj.calibratedProbPct - a.proj.calibratedProbPct);
  }, [tourPlayers, market, line, side, surface, windowSize, oppRank]);

  const verdictBadge: Record<string, string> = {
    HIGH_VALUE: 'bg-[#00F5B8]/15 text-[#00F5B8] border-[#00F5B8]/40',
    FAVORABLE: 'bg-[#008BFF]/15 text-[#38BDF8] border-[#008BFF]/40',
    NEUTRAL: 'bg-white/[0.06] text-[#CBD5E1] border-white/15',
    DESFAVORABLE: 'bg-[#FF4D2E]/15 text-[#FF4D2E] border-[#FF4D2E]/40',
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold text-white tracking-tight">PlayerProps</h1>
          <span className="px-2.5 py-0.5 rounded-full bg-[#00F5B8]/15 border border-[#00F5B8]/40 text-xs font-semibold text-[#00F5B8]">
            {tour} · Motor Dinámico ATENAS v2
          </span>
        </div>
        <p className="text-sm text-[#94A3B8] mt-1">
          Screener interactivo Over / Under / Push con DP exacta, Binomial Negativa, intervalos de Wilson y ajuste ADN Dinámico.
        </p>
      </div>

      {/* Interactive Simulator Controls */}
      <div className="rounded-2xl bg-[#0E1729] border border-white/[0.08] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <label className="text-xs text-[#94A3B8] flex flex-col gap-1">
          <span>Jugador</span>
          <select
            value={selectedPlayer?.identity.playerId ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#090E1A] border border-white/10 text-xs text-white"
          >
            {tourPlayers.map((p) => (
              <option key={p.identity.playerId} value={p.identity.playerId}>
                {p.identity.officialName} (#{p.identity.latestRank})
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs text-[#94A3B8] flex flex-col gap-1">
          <span>Mercado</span>
          <select
            value={market}
            onChange={(e) => {
              const next = e.target.value as RapidMarket;
              setMarket(next);
              const meta = MARKET_OPTIONS.find((m) => m.id === next);
              if (meta) setLine(meta.defaultLine);
            }}
            className="h-9 px-2.5 rounded-lg bg-[#090E1A] border border-white/10 text-xs text-white"
          >
            {MARKET_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs text-[#94A3B8] flex flex-col gap-1">
          <span>Línea</span>
          <input
            type="number"
            step="0.5"
            value={line}
            onChange={(e) => setLine(parseFloat(e.target.value) || 0)}
            className="h-9 px-2.5 rounded-lg bg-[#090E1A] border border-white/10 text-xs font-mono tabular-nums text-white"
          />
        </label>

        <div className="flex flex-col gap-1 text-xs text-[#94A3B8]">
          <span>Lado</span>
          <div className="grid grid-cols-2 gap-1 bg-[#090E1A] p-0.5 rounded-lg border border-white/10 h-9">
            {(['OVER', 'UNDER'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSide(s)}
                className={`rounded-md text-xs font-semibold transition-colors ${
                  side === s ? 'bg-[#00F5B8] text-[#060912]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <label className="text-xs text-[#94A3B8] flex flex-col gap-1">
          <span>Superficie</span>
          <select
            value={surface}
            onChange={(e) => setSurface(e.target.value as BaseSurface)}
            className="h-9 px-2.5 rounded-lg bg-[#090E1A] border border-white/10 text-xs text-white"
          >
            <option value="Hard">Hard</option>
            <option value="Clay">Clay</option>
            <option value="Grass">Grass</option>
          </select>
        </label>

        <label className="text-xs text-[#94A3B8] flex flex-col gap-1">
          <span>Ventana / Rival #</span>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={windowSize}
              onChange={(e) => setWindowSize(Number(e.target.value))}
              className="h-9 px-2 rounded-lg bg-[#090E1A] border border-white/10 text-xs font-mono text-white"
            >
              <option value={5}>U5</option>
              <option value={10}>U10</option>
              <option value={15}>U15</option>
              <option value={20}>U20</option>
            </select>
            <input
              type="number"
              min={1}
              max={200}
              value={oppRank}
              onChange={(e) => setOppRank(Math.max(1, Number(e.target.value) || 20))}
              className="h-9 px-2 rounded-lg bg-[#090E1A] border border-white/10 text-xs font-mono tabular-nums text-white"
              aria-label="Ranking rival"
            />
          </div>
        </label>
      </div>

      {/* Selected Player Projection Card */}
      {projection && selectedPlayer && (
        <div className="rounded-2xl bg-[#0E1729] border border-white/[0.08] p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 flex items-center gap-4">
            <PlayerPortrait player={selectedPlayer.identity} variant="avatar" className="w-16 h-16" />
            <div>
              <div className="text-lg font-bold text-white">{selectedPlayer.identity.officialName}</div>
              <div className="text-xs text-[#94A3B8] font-mono mt-0.5">
                {selectedPlayer.identity.tour} #{selectedPlayer.identity.latestRank} · {market} {side} {line}
              </div>
              <div className="mt-2 inline-flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded border text-xs font-bold ${verdictBadge[projection.verdict]}`}>
                  {projection.verdict.replace('_', ' ')}
                </span>
                <span className="text-xs text-[#94A3B8] font-mono">{projection.frequencyLabel}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#090E1A] border border-white/[0.06] p-3">
              <div className="text-[11px] text-[#94A3B8]">Proyección</div>
              <div className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                {projection.projectedValue.toFixed(1)}
              </div>
              <div className="text-[10px] text-[#64748B] font-mono">
                Edge {projection.edge >= 0 ? '+' : ''}
                {projection.edge.toFixed(1)}
              </div>
            </div>
            <div className="rounded-xl bg-[#090E1A] border border-white/[0.06] p-3">
              <div className="text-[11px] text-[#94A3B8]">Prob. Calibrada</div>
              <div className="font-mono tabular-nums text-xl font-bold text-[#00F5B8] mt-0.5">
                {projection.calibratedProbPct}%
              </div>
              <div className="text-[10px] text-[#64748B] font-mono">
                Mod {projection.modelProbPct}% · Emp {projection.empiricalHitRatePct}%
              </div>
            </div>
            <div className="rounded-xl bg-[#090E1A] border border-white/[0.06] p-3">
              <div className="text-[11px] text-[#94A3B8]">Récord Muestra</div>
              <div className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                {projection.hits}/{projection.hits + projection.misses}
              </div>
              <div className="text-[10px] text-[#64748B] font-mono">
                Push: {projection.pushes} · Racha: {projection.currentStreak}
              </div>
            </div>
            <div className="rounded-xl bg-[#090E1A] border border-white/[0.06] p-3">
              <div className="text-[11px] text-[#94A3B8]">Ajuste Total</div>
              <div className="font-mono tabular-nums text-xl font-bold text-[#CBFF00] mt-0.5">
                {projection.totalDeltaPct >= 0 ? '+' : ''}
                {projection.totalDeltaPct.toFixed(1)}%
              </div>
              <div className="text-[10px] text-[#64748B] font-mono">
                Sup {projection.surfaceDeltaPct}% · Fat {projection.workloadDeltaPct}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Screener Table */}
      <div className="rounded-2xl bg-[#0E1729] border border-white/[0.08] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sliders className="w-4 h-4 text-[#00F5B8]" />
            <span>Screener {market} · {side} {line} ({surface})</span>
          </div>
          <span className="text-xs text-[#94A3B8] font-mono">Ventana U{windowSize}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-[#94A3B8] bg-[#090E1A]/60">
                <th className="py-2.5 px-3 text-left">Jugador</th>
                <th className="py-2.5 px-3 text-right">Proy.</th>
                <th className="py-2.5 px-3 text-right">Media U{windowSize}</th>
                <th className="py-2.5 px-3 text-right">Aciertos</th>
                <th className="py-2.5 px-3 text-right">Prob. Calib.</th>
                <th className="py-2.5 px-3 text-center">Veredicto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {screenerRows.map(({ player, proj }) => (
                <tr
                  key={player.playerId}
                  onClick={() => setSelectedId(player.playerId)}
                  className="hover:bg-white/[0.04] cursor-pointer"
                >
                  <td className="py-2.5 px-3 font-medium text-white flex items-center gap-2">
                    <CountryFlag code={player.nationality} />
                    <span>{player.officialName}</span>
                    <span className="font-mono text-[#64748B]">#{player.latestRank}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white font-semibold">
                    {proj.projectedValue.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                    {proj.windowMean.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                    {proj.hits}/{proj.hits + proj.misses}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#00F5B8]">
                    {proj.calibratedProbPct}%
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${verdictBadge[proj.verdict]}`}>
                      {proj.verdict.replace('_', ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const CalendarView: React.FC<{
  tour: RapidTour;
  tournaments: TournamentInfo[];
  onOpenTournamentInIndex: (tournamentId: string) => void;
}> = ({ tour, tournaments, onOpenTournamentInIndex }) => {
  const [surfaceFilter, setSurfaceFilter] = useState<'ALL' | BaseSurface>('ALL');
  const list = tournaments.filter(
    (t) =>
      (t.tour === 'BOTH' || t.tour === tour) &&
      (surfaceFilter === 'ALL' || t.surface === surfaceFilter)
  );

  const surfaceBadge: Record<string, string> = {
    Hard: 'bg-[#008BFF]/15 text-[#38BDF8] border-[#008BFF]/30',
    Clay: 'bg-[#FF6800]/15 text-[#FFA15C] border-[#FF6800]/30',
    Grass: 'bg-[#00F5B8]/15 text-[#00F5B8] border-[#00F5B8]/30',
    Unknown: 'bg-white/[0.06] text-[#CBD5E1] border-white/15',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white tracking-tight">Calendario</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC]/15 border border-white/25 text-xs font-semibold text-white">
              TennisStats · {tour} ({list.length})
            </span>
          </div>
          <p className="text-sm text-[#94A3B8] mt-1">
            Torneos en curso y próximos eventos reales desde el JSON local. Seleccioná un evento para filtrar Top Index.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 bg-[#0E1729] p-1 rounded-lg border border-white/[0.08]">
          {(['ALL', 'Hard', 'Clay', 'Grass'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSurfaceFilter(s)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                surfaceFilter === s
                  ? 'bg-[#F8FAFC] text-[#060912] font-semibold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {s === 'ALL' ? 'Todas' : s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {list.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 rounded-2xl bg-[#0E1729] border border-white/[0.08] p-10 text-center text-sm text-[#94A3B8]">
            No hay torneos en {surfaceFilter} para {tour}.
          </div>
        ) : (
        list.map((t) => (
          <article
            key={t.id}
            className="rounded-2xl bg-[#0E1729] border border-white/[0.08] p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${surfaceBadge[t.surface] ?? surfaceBadge.Unknown}`}>
                    {t.surface} {t.indoor ? '· Indoor' : ''}
                  </span>
                  {t.status === 'live' && (
                    <span className="px-2 py-0.5 rounded border border-[#FF6800]/45 bg-[#FF6800]/15 text-[10px] font-bold text-[#FF6800]">
                      EN VIVO
                    </span>
                  )}
                </div>
                <span className="font-mono tabular-nums text-[11px] font-semibold text-[#CBD5E1]">
                  {t.level === 'G'
                    ? 'Grand Slam'
                    : /united cup/i.test(t.name)
                    ? 'United Cup'
                    : t.points > 0
                    ? `ITF ${t.points}`
                    : t.tour}
                </span>
              </div>
              <h2 className="mt-2.5 text-base font-bold text-white">{t.name}</h2>
              <div className="mt-1 flex items-center gap-2 text-xs text-[#94A3B8]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{t.city}</span>
                {t.countryCode && (
                  <CountryFlag code={t.countryCode} className="w-3.5 h-2.5 rounded-[1px] overflow-hidden inline-block" />
                )}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#CBD5E1]">
                <CalendarIcon className="w-3.5 h-3.5 text-[#64748B]" />
                <span>
                  {t.startDate} → {t.endDate}
                </span>
              </div>
              <div className="mt-2 text-[11px] text-[#94A3B8]">
                Estado:{' '}
                <strong className={t.status === 'live' ? 'text-[#00F5B8]' : 'text-white'}>
                  {t.status === 'live' ? 'Partidos en juego' : t.status === 'completed' ? 'Finalizado' : 'Próximo'}
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenTournamentInIndex(t.id)}
              className="w-full h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <Target className="w-3.5 h-3.5 text-[#008BFF]" />
              <span>Filtrar en Top Index</span>
            </button>
          </article>
        ))
        )}
      </div>
    </div>
  );
};

export const NewsView: React.FC<{
  tour: RapidTour;
  items: ContextNewsItem[];
}> = ({ tour, items }) => {
  const [catFilter, setCatFilter] = useState<'ALL' | ContextNewsItem['category']>('ALL');
  const filtered = items.filter(
    (n) =>
      (n.tour === tour || n.tour === 'BOTH') &&
      (catFilter === 'ALL' || n.category === catFilter)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-white tracking-tight">News</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#16223A] border border-white/15 text-xs font-semibold text-white">
              {tour} · Contexto & Reportes
            </span>
          </div>
          <p className="text-sm text-[#94A3B8] mt-1">
            Inteligencia de contexto, condiciones climáticas, fatiga física y retiros con impacto directo en Players.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 bg-[#0E1729] p-1 rounded-lg border border-white/[0.08]">
          {[
            { id: 'ALL', label: 'Todas' },
            { id: 'TOURNAMENT_CONTEXT', label: 'Torneo' },
            { id: 'RETIREMENT_RECORD', label: 'Físico' },
            { id: 'WEATHER_CONDITIONS', label: 'Clima' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id as 'ALL' | ContextNewsItem['category'])}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                catFilter === c.id
                  ? 'bg-[#16223A] text-white border border-white/20 font-semibold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-[#0E1729] border border-white/[0.08] p-10 text-center text-sm text-[#94A3B8]">
            Sin dato en vivo / Esperando sincronización
          </div>
        ) : (
        filtered.map((n) => (
          <article
            key={n.id}
            className="rounded-2xl bg-[#0E1729] border border-white/[0.08] p-5 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#00F5B8]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{n.evidenceLevel}</span>
                </span>
                <span className="font-mono tabular-nums text-[#64748B]">{n.date}</span>
              </div>
              <h2 className="mt-2 text-base font-bold text-white leading-snug">{n.title}</h2>
              <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">{n.summary}</p>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
                <Newspaper className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span>{n.source}</span>
              </span>
              <span className="font-mono text-[#64748B]">
                {n.affectedMarkets.join(' · ')}
              </span>
            </div>
          </article>
        ))
        )}
      </div>
    </div>
  );
};
