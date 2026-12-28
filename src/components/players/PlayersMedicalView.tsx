import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crosshair,
  ExternalLink,
  FileText,
  Fingerprint,
  Info,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MarginGauge } from './MarginGauge';
import {
  PlayerMedicalReportCard,
  RiskFactorFullView,
  type RiskFactorId,
} from './RiskIndexModal';
import { RiskBreakdownCard } from './RiskBreakdownCard';
import { SurfaceIncidenceCard } from './SurfaceIncidenceCard';
import {
  buildRiskBreakdownData,
  buildSurfaceIncidenceData,
  eventMatchesSurfaceKey,
  type SurfaceCardKey,
} from './medicalCardsData';
import type {
  BodyMapNode,
  BodyZoneId,
  MedicalEventType,
  MedicalIncidentRecord,
  PlayerMedicalProfile,
} from '../../engine/medicalTelemetry';
import type { RapidTour } from '../../types/rapid';
import {
  NEON_PRIMARY_ACTIVE,
  NEON_SECONDARY_ACTIVE,
  NEON_SECONDARY_INACTIVE,
} from './neonStyles';

interface PlayersMedicalViewProps {
  profile: PlayerMedicalProfile;
  playerName: string;
  tour: RapidTour;
  countryCode?: string;
}

type EventFilter = 'ALL' | MedicalEventType;

const YEARS: number[] = [2022, 2023, 2024, 2025, 2026];
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const STAGE_W = 344;
const STAGE_H = 256;
// Cropped transparent PNGs share exact 540x920 dimensions
const MODEL_H = 256;
const MODEL_W = (MODEL_H * 540) / 920; // ~150.26px
const MODEL_OFFSET_X = (STAGE_W - MODEL_W) / 2; // ~96.87px

const MALE_MODEL_SRC = '/assets/aistudio/bodymap_male_atp.png';
const FEMALE_MODEL_SRC = '/assets/aistudio/bodymap_female_wta.png';

// Calibrated joint centers (xPct, yPct) inside each 540x920 PNG
const JOINT_PCT_MALE: Record<BodyZoneId, { x: number; y: number }> = {
  cabeza: { x: 50, y: 10 },
  cuello: { x: 50, y: 16 },
  hombro_d: { x: 31, y: 22 },
  hombro_i: { x: 69, y: 22 },
  codo_d: { x: 25, y: 34 },
  muneca_d: { x: 18, y: 47 },
  muneca_i: { x: 80, y: 47 },
  espalda: { x: 50, y: 38 },
  abdomen: { x: 50, y: 43 },
  cadera_d: { x: 38, y: 49 },
  muslo_i: { x: 61, y: 60 },
  rodilla_d: { x: 37, y: 69 },
  rodilla_i: { x: 63, y: 69 },
  tobillo_d: { x: 36, y: 89 },
  tobillo_i: { x: 64, y: 89 },
  pie_d: { x: 35, y: 95 },
  pie_i: { x: 65, y: 95 },
};

const JOINT_PCT_FEMALE: Record<BodyZoneId, { x: number; y: number }> = {
  cabeza: { x: 50, y: 11 },
  cuello: { x: 50, y: 17 },
  hombro_d: { x: 34, y: 22 },
  hombro_i: { x: 66, y: 22 },
  codo_d: { x: 28, y: 34 },
  muneca_d: { x: 21, y: 47 },
  muneca_i: { x: 78, y: 47 },
  espalda: { x: 50, y: 38 },
  abdomen: { x: 50, y: 43 },
  cadera_d: { x: 37, y: 49 },
  muslo_i: { x: 61, y: 60 },
  rodilla_d: { x: 38, y: 69 },
  rodilla_i: { x: 62, y: 69 },
  tobillo_d: { x: 37, y: 89 },
  tobillo_i: { x: 63, y: 89 },
  pie_d: { x: 35, y: 95 },
  pie_i: { x: 65, y: 95 },
};

function eventTypeStyle(type: MedicalEventType) {
  if (type === 'RETIRO') {
    return {
      text: 'text-[#FF4D4D]',
      bg: 'bg-[#FF4D4D]/15',
      border: 'border-[#FF4D4D]/45',
      fill: '#FF4D4D',
      cellBg: 'bg-[#FF4D4D]',
      label: 'RETIRO',
      shortLabel: 'Retiro',
    };
  }
  if (type === 'BAJA') {
    return {
      text: 'text-[#F5B700]',
      bg: 'bg-[#F5B700]/15',
      border: 'border-[#F5B700]/45',
      fill: '#F5B700',
      cellBg: 'bg-[#F5B700]',
      label: 'BAJA',
      shortLabel: 'Baja',
    };
  }
  return {
    text: 'text-[#7CE8FF]',
    bg: 'bg-[#00C8FF]/15',
    border: 'border-[#00C8FF]/45',
    fill: '#00C8FF',
    cellBg: 'bg-[#00C8FF]',
    label: 'MOLESTIA',
    shortLabel: 'Molestia',
  };
}

function eventTypePriority(type: MedicalEventType): number {
  if (type === 'RETIRO') return 3;
  if (type === 'BAJA') return 2;
  return 1;
}

interface PositionedNode extends BodyMapNode {
  stageX: number;
  stageY: number;
  calloutY: number;
  calloutPctY: number;
}

function computePositionedNodes(nodes: BodyMapNode[], tour: RapidTour): PositionedNode[] {
  const MIN_GAP = 46;
  const MIN_Y = 38;
  const MAX_Y = 228;
  const jointMap = tour === 'WTA' ? JOINT_PCT_FEMALE : JOINT_PCT_MALE;

  const mapped = nodes.map((n) => {
    const pct = jointMap[n.zoneId];
    return {
      ...n,
      stageX: MODEL_OFFSET_X + (pct.x / 100) * MODEL_W,
      stageY: (pct.y / 100) * MODEL_H,
    };
  });

  const placeSide = (sideNodes: typeof mapped): PositionedNode[] => {
    const sorted = [...sideNodes].sort((a, b) => a.stageY - b.stageY);
    const ys = sorted.map((n) => Math.max(MIN_Y, Math.min(MAX_Y, n.stageY)));

    for (let i = 1; i < ys.length; i++) {
      if (ys[i] - ys[i - 1] < MIN_GAP) {
        ys[i] = ys[i - 1] + MIN_GAP;
      }
    }
    if (ys.length > 0 && ys[ys.length - 1] > MAX_Y) {
      ys[ys.length - 1] = MAX_Y;
      for (let i = ys.length - 2; i >= 0; i--) {
        if (ys[i + 1] - ys[i] < MIN_GAP) {
          ys[i] = ys[i + 1] - MIN_GAP;
        }
      }
    }

    return sorted.map((node, i) => {
      const cy = Math.max(MIN_Y, Math.min(MAX_Y, ys[i]));
      return {
        ...node,
        calloutY: cy,
        calloutPctY: (cy / STAGE_H) * 100,
      };
    });
  };

  return [
    ...placeSide(mapped.filter((n) => n.side === 'left')),
    ...placeSide(mapped.filter((n) => n.side === 'right')),
  ];
}

export const PlayersMedicalView: React.FC<PlayersMedicalViewProps> = ({
  profile,
  playerName,
  tour,
  countryCode,
}) => {
  const [selectedZone, setSelectedZone] = useState<BodyZoneId | null>(null);
  const [selectedCellKey, setSelectedCellKey] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<EventFilter>('ALL');
  const [surfaceFilter, setSurfaceFilter] = useState<SurfaceCardKey | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    key: string;
    year: number;
    month: number;
    event: MedicalIncidentRecord;
  } | null>(null);
  const [activeBottomPanel, setActiveBottomPanel] = useState<'ledger' | 'risk'>('ledger');
  const [expandedRiskFactorId, setExpandedRiskFactorId] = useState<RiskFactorId | null>(null);
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);
  const calendarRef = useRef<HTMLDivElement | null>(null);

  // Reset filters when switching player
  useEffect(() => {
    setSelectedZone(null);
    setSelectedCellKey(null);
    setTypeFilter('ALL');
    setSurfaceFilter(null);
    setExpandedRiskFactorId(null);
    setIsReportOpen(false);
  }, [playerName]);

  const jumpToEventInCalendar = (event: MedicalIncidentRecord | undefined) => {
    setExpandedRiskFactorId(null);
    setIsReportOpen(false);
    setActiveBottomPanel('ledger');
    setTypeFilter('ALL');
    if (!event) return;
    setSelectedCellKey(`${event.year}-${event.month}`);
    setSelectedZone(event.zoneId ?? null);
    requestAnimationFrame(() => {
      calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const latestAbsenceOrEvent = useMemo(() => {
    return (
      profile.events.find((e) => e.eventType === 'RETIRO' || e.eventType === 'BAJA') ??
      profile.events[0]
    );
  }, [profile.events]);

  const latestDiscomfortEvent = useMemo(() => {
    return profile.events.find((e) => e.eventType === 'MOLESTIA');
  }, [profile.events]);

  const riskBreakdownData = useMemo(() => buildRiskBreakdownData(profile), [profile]);
  const surfaceIncidenceData = useMemo(() => buildSurfaceIncidenceData(profile), [profile]);
  const dominantRiskFactorId = useMemo<RiskFactorId>(() => {
    const sorted = [...riskBreakdownData.factors].sort((a, b) => b.points - a.points);
    return sorted[0]?.factorId ?? 'recencia';
  }, [riskBreakdownData.factors]);

  const heatmapFilteredEvents = useMemo(() => {
    if (typeFilter === 'ALL') return profile.events;
    return profile.events.filter((ev) => ev.eventType === typeFilter);
  }, [profile.events, typeFilter]);

  const heatmapMap = useMemo(() => {
    const map = new Map<string, MedicalIncidentRecord>();
    for (const ev of heatmapFilteredEvents) {
      const key = `${ev.year}-${ev.month}`;
      const prev = map.get(key);
      if (!prev || eventTypePriority(ev.eventType) > eventTypePriority(prev.eventType)) {
        map.set(key, ev);
      }
    }
    return map;
  }, [heatmapFilteredEvents]);

  const visibleEvents = useMemo(() => {
    return profile.events.filter((ev) => {
      if (typeFilter !== 'ALL' && ev.eventType !== typeFilter) return false;
      if (selectedZone && ev.zoneId !== selectedZone) return false;
      if (selectedCellKey && `${ev.year}-${ev.month}` !== selectedCellKey) return false;
      if (surfaceFilter && !eventMatchesSurfaceKey(ev.surface, surfaceFilter)) return false;
      return true;
    });
  }, [profile.events, typeFilter, selectedZone, selectedCellKey, surfaceFilter]);

  const activeSurfaceMeta = useMemo(() => {
    if (!surfaceFilter) return null;
    const item = surfaceIncidenceData.surfaces.find((s) => s.key === surfaceFilter);
    const label = item?.shortLabel ?? (surfaceFilter === 'hard_indoor' ? 'Dura' : surfaceFilter === 'clay' ? 'Arcilla' : 'Césped');
    const ringClass =
      surfaceFilter === 'hard_indoor'
        ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#080F1E] shadow-[0_0_12px_rgba(56,189,248,0.65)]'
        : surfaceFilter === 'clay'
        ? 'ring-2 ring-orange-400 ring-offset-1 ring-offset-[#080F1E] shadow-[0_0_12px_rgba(251,146,60,0.65)]'
        : 'ring-2 ring-emerald-400 ring-offset-1 ring-offset-[#080F1E] shadow-[0_0_12px_rgba(74,222,128,0.65)]';
    const pillClass =
      surfaceFilter === 'hard_indoor'
        ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.3)]'
        : surfaceFilter === 'clay'
        ? 'bg-orange-500/20 border-orange-400/70 text-orange-200 shadow-[0_0_12px_rgba(251,146,60,0.3)]'
        : 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 shadow-[0_0_12px_rgba(74,222,128,0.3)]';
    const dotClass =
      surfaceFilter === 'hard_indoor'
        ? 'bg-sky-400'
        : surfaceFilter === 'clay'
        ? 'bg-orange-400'
        : 'bg-emerald-400';
    return { key: surfaceFilter, label, count: item?.count ?? 0, ringClass, pillClass, dotClass };
  }, [surfaceFilter, surfaceIncidenceData.surfaces]);

  const handleSelectSurfaceFromCard = (key: SurfaceCardKey) => {
    setSelectedZone(null);
    setSelectedCellKey(null);
    setTypeFilter('ALL');
    setSurfaceFilter(key);
    setExpandedRiskFactorId(null);
    setIsReportOpen(false);
    setActiveBottomPanel('ledger');
    requestAnimationFrame(() => {
      calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const positionedNodes = useMemo(
    () => computePositionedNodes(profile.nodes, tour),
    [profile.nodes, tour]
  );

  const activeZoneLabel = selectedZone
    ? profile.nodes.find((n) => n.zoneId === selectedZone)?.zoneLabel ?? null
    : null;

  const riskColor =
    profile.clinicalStatus === 'ALTO RIESGO'
      ? '#FF4D4D'
      : profile.clinicalStatus === 'PRECAUCIÓN'
      ? '#F5B700'
      : '#00E676';

  const statusPillClass =
    profile.clinicalStatus === 'ÓPTIMO'
      ? 'text-[#00E676] bg-[#00E676]/12 border-[#00E676]/40'
      : profile.clinicalStatus === 'PRECAUCIÓN'
      ? 'text-[#F5B700] bg-[#F5B700]/12 border-[#F5B700]/40'
      : 'text-[#FF4D4D] bg-[#FF4D4D]/12 border-[#FF4D4D]/45';

  const streakColor = profile.isCurrentlyOut
    ? '#FF4D4D'
    : profile.daysSinceLastAbsence >= 180
    ? '#00E676'
    : profile.daysSinceLastAbsence >= 60
    ? '#F5B700'
    : '#FF4D4D';

  const streakPct = profile.isCurrentlyOut
    ? 6
    : profile.longestStreakDays > 0
    ? Math.min(100, (profile.daysSinceLastAbsence / profile.longestStreakDays) * 100)
    : 100;

  const showRecentDiscomfort =
    !profile.isCurrentlyOut &&
    profile.daysSinceLastDiscomfort !== null &&
    profile.daysSinceLastDiscomfort < profile.daysSinceLastAbsence;

  const filterTabs: Array<{
    id: EventFilter;
    label: string;
    count: number;
    activeClass: string;
  }> = [
    {
      id: 'ALL',
      label: 'Todos',
      count: profile.ownCount,
      activeClass: NEON_PRIMARY_ACTIVE,
    },
    {
      id: 'RETIRO',
      label: 'Retiros',
      count: profile.retirosCount,
      activeClass:
        'bg-gradient-to-r from-rose-500 to-red-600 border border-rose-300/75 text-white shadow-[0_0_16px_rgba(244,63,94,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] font-semibold',
    },
    {
      id: 'BAJA',
      label: 'Bajas',
      count: profile.bajasCount,
      activeClass:
        'bg-gradient-to-r from-amber-400 to-orange-500 border border-amber-300/80 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] font-semibold',
    },
    {
      id: 'MOLESTIA',
      label: 'Molestias',
      count: profile.molestiasCount,
      activeClass: NEON_SECONDARY_ACTIVE,
    },
  ];

  return (
    <>
      <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-3.5 min-w-0 lg:h-[576px]">
        {/* COLUMNA IZQUIERDA (4/12): 01 · MAPA ANATÓMICO + RUEDAS MARGIN GAUGE */}
        <div className="lg:col-span-4 flex flex-col justify-between bg-[#080F1E] border border-white/10 rounded-xl p-3.5 min-h-0">
          <div className="shrink-0">
            <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200">
              01 · Mapa Anatómico de Lesiones
            </h3>
          </div>

          <div className="relative flex-1 min-h-0 flex items-center justify-center my-0.5 overflow-hidden rounded-lg bg-[radial-gradient(circle,rgba(0,200,255,0.14)_0%,transparent_72%)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="w-[208px] h-[208px] rounded-full border border-[#38BDF8]/12" />
              <div className="absolute w-[150px] h-[150px] rounded-full border border-dashed border-[#38BDF8]/15" />
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-[116px] h-3 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,200,255,0.28)_0%,transparent_72%)]"
            />

            <div className="relative h-[256px] w-full max-w-[344px]">
              <svg
                viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
                aria-hidden="true"
              >
                {positionedNodes.map((node) => {
                  const isSelected = selectedZone === node.zoneId;
                  const meta = eventTypeStyle(node.eventType);
                  const isLeft = node.side === 'left';
                  const elbowX = isLeft ? node.stageX - 18 : node.stageX + 18;
                  const targetX = isLeft ? 102 : 242;
                  return (
                    <polyline
                      key={`line-${node.zoneId}`}
                      points={`${node.stageX.toFixed(1)},${node.stageY.toFixed(1)} ${elbowX.toFixed(1)},${node.calloutY.toFixed(1)} ${targetX},${node.calloutY.toFixed(1)}`}
                      fill="none"
                      stroke={isSelected ? '#FFFFFF' : meta.fill}
                      strokeOpacity={isSelected ? 0.95 : 0.78}
                      strokeWidth={isSelected ? 1.9 : 1.35}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  );
                })}
              </svg>

              <img
                src={tour === 'WTA' ? FEMALE_MODEL_SRC : MALE_MODEL_SRC}
                alt={`Modelo anatómico ${tour === 'WTA' ? 'femenino WTA' : 'masculino ATP'} de ${playerName}`}
                draggable={false}
                className="absolute left-1/2 top-0 -translate-x-1/2 h-full w-auto select-none pointer-events-none object-contain drop-shadow-[0_0_18px_rgba(0,200,255,0.22)]"
              />

              {positionedNodes.map((node) => {
                const meta = eventTypeStyle(node.eventType);
                const isSelected = selectedZone === node.zoneId;
                const isLeft = node.side === 'left';
                const nodeLeftPct = (node.stageX / STAGE_W) * 100;
                const nodeTopPct = (node.stageY / STAGE_H) * 100;

                return (
                  <React.Fragment key={node.zoneId}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCellKey(null);
                        setSelectedZone((prev) =>
                          prev === node.zoneId ? null : node.zoneId
                        );
                        setActiveBottomPanel('ledger');
                      }}
                      aria-label={`Filtrar por ${node.zoneLabel}: ${node.shortNote}`}
                      aria-pressed={isSelected}
                      className="absolute z-20 -translate-x-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF] rounded-full"
                      style={{ left: `${nodeLeftPct}%`, top: `${nodeTopPct}%` }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute w-3.5 h-3.5 rounded-full animate-ping opacity-65"
                        style={{ backgroundColor: meta.fill }}
                      />
                      <span
                        aria-hidden="true"
                        className={`relative w-3.5 h-3.5 rounded-full border border-white shadow-[0_0_10px_rgba(0,0,0,0.65)] ${
                          isSelected ? 'ring-2 ring-[#00C8FF] ring-offset-1 ring-offset-[#080F1E]' : ''
                        }`}
                        style={{ backgroundColor: meta.fill }}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCellKey(null);
                        setSelectedZone((prev) =>
                          prev === node.zoneId ? null : node.zoneId
                        );
                        setActiveBottomPanel('ledger');
                      }}
                      aria-label={`Filtrar por ${node.zoneLabel}: ${node.shortNote}`}
                      aria-pressed={isSelected}
                      style={{
                        top: `${node.calloutPctY}%`,
                        ...(isLeft ? { left: '0%' } : { right: '0%' }),
                      }}
                      className={`absolute z-20 -translate-y-1/2 max-w-[122px] text-left bg-[#0B1324]/95 rounded-lg px-2 py-1 shadow-xl transition cursor-pointer ${
                        isSelected
                          ? 'border border-[#00C8FF] shadow-[0_0_12px_rgba(0,200,255,0.28)]'
                          : 'border border-white/15 hover:border-white/35'
                      }`}
                    >
                      <div
                        className={`text-xs font-bold leading-tight whitespace-nowrap ${
                          isSelected ? 'text-[#00C8FF]' : 'text-white'
                        }`}
                      >
                        {node.zoneLabel}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5 text-[11px] font-medium text-slate-300 leading-tight whitespace-nowrap tabular-nums">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.fill }}
                        />
                        <span>
                          {node.year} · {meta.shortLabel}
                        </span>
                      </div>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>

            {profile.nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center z-20">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B1324]/95 border border-[#00E676]/40 text-[11px] font-bold text-[#00E676] shadow-lg">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Sin zonas de riesgo registradas
                </span>
              </div>
            )}
          </div>

          {/* Footer: Dual Margin Gauge Blueprint v3.1 precision radial dials */}
          <div className="border-t border-white/10 pt-2 shrink-0">
            <div className="grid grid-cols-2 gap-2.5">
              {/* Wheel 1: Índice de Riesgo (PDF v1.0 4-factor model) */}
              <div
                className={`group relative rounded-xl px-2 py-2 flex flex-col items-center justify-between gap-1.5 min-w-0 border transition ${
                  activeBottomPanel === 'risk'
                    ? 'bg-gradient-to-b from-[#0D1E38] to-[#081224] border-[#00C8FF] shadow-[0_0_20px_rgba(0,200,255,0.22)]'
                    : 'bg-[#060B16]/85 border-white/12 hover:border-[#00C8FF]/60 hover:bg-[#0A162A]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedRiskFactorId(null);
                    setIsReportOpen(false);
                    setActiveBottomPanel('risk');
                  }}
                  aria-pressed={activeBottomPanel === 'risk'}
                  aria-label={`Ver desglose del Índice de Riesgo (${profile.riskIndexPct}%)`}
                  title="Tocá para ver el Desglose de Riesgo e Incidencia por Superficie"
                  className="w-full flex flex-col items-center gap-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF] rounded-lg"
                >
                  <div className="flex items-center justify-between gap-1.5 w-full px-0.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-200 leading-tight text-left">
                      Índice Riesgo
                    </span>
                    <span
                      aria-hidden="true"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border-[1.5px] transition shrink-0 ${
                        activeBottomPanel === 'risk'
                          ? 'bg-[#00C8FF]/25 border-[#00C8FF] text-white shadow-[0_0_16px_rgba(0,200,255,0.5)]'
                          : 'bg-[#0C1D36] border-[#00C8FF]/70 text-[#7CE8FF] shadow-[0_0_12px_rgba(0,200,255,0.25)] group-hover:bg-[#00C8FF]/25 group-hover:border-[#00C8FF] group-hover:text-white'
                      }`}
                    >
                      <Fingerprint className="w-[22px] h-[22px]" strokeWidth={2.2} />
                      <Info className="w-4 h-4" strokeWidth={2.5} />
                    </span>
                  </div>

                  <MarginGauge
                    size={96}
                    pct={profile.riskIndexPct}
                    displayValue={`${profile.riskIndexPct}%`}
                    sideLabel={profile.riskLabel}
                    accentColorOverride={riskColor}
                    valueColorOverride="#FFFFFF"
                    ariaLabel={`Índice de riesgo ${profile.riskIndexPct}% ${profile.clinicalStatusLong}`}
                    valueClassName="text-[19px] font-extrabold font-mono tabular-nums tracking-tight leading-none"
                    subLabelClassName="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#94A3B8] mt-1"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => jumpToEventInCalendar(latestAbsenceOrEvent)}
                  disabled={!latestAbsenceOrEvent}
                  title={
                    latestAbsenceOrEvent
                      ? `Ir a ${latestAbsenceOrEvent.dateLabel} (${latestAbsenceOrEvent.tournament}) en el calendario`
                      : 'Sin eventos registrados en el calendario'
                  }
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold tracking-wide whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF] ${
                    profile.clinicalStatus === 'ALTO RIESGO'
                      ? 'bg-[#FF4D4D]/20 border-[#FF4D4D]/75 text-[#FF8585] shadow-[0_0_14px_rgba(255,77,77,0.3)] hover:bg-[#FF4D4D]/30 hover:text-white'
                      : profile.clinicalStatus === 'PRECAUCIÓN'
                      ? 'bg-[#F5B700]/18 border-[#F5B700]/70 text-[#FFD866] shadow-[0_0_12px_rgba(245,183,0,0.25)] hover:bg-[#F5B700]/28 hover:text-white'
                      : 'bg-[#00E676]/15 border-[#00E676]/55 text-[#5EF7A6] shadow-[0_0_10px_rgba(0,230,118,0.18)] hover:bg-[#00E676]/25 hover:text-white'
                  } ${latestAbsenceOrEvent ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      profile.clinicalStatus !== 'ÓPTIMO' ? 'animate-pulse' : ''
                    }`}
                    style={{ backgroundColor: riskColor }}
                  />
                  <span>{profile.clinicalStatus}</span>
                  {latestAbsenceOrEvent && (
                    <Crosshair className="w-3 h-3 opacity-85 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Wheel 2: Días sin Baja Oficial (+ última molestia) */}
              <div
                className={`group relative rounded-xl px-2 py-2 flex flex-col items-center justify-between gap-1.5 min-w-0 border transition ${
                  activeBottomPanel === 'ledger'
                    ? 'bg-gradient-to-b from-[#0D1E38] to-[#081224] border-[#00C8FF] shadow-[0_0_20px_rgba(0,200,255,0.2)]'
                    : 'bg-[#060B16]/85 border-white/12 hover:border-[#00C8FF]/60 hover:bg-[#0A162A]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedRiskFactorId(null);
                    setIsReportOpen(false);
                    setActiveBottomPanel('ledger');
                  }}
                  aria-pressed={activeBottomPanel === 'ledger'}
                  aria-label="Ver Registro Cronológico y Fuentes Verificadas en el panel 03"
                  title="Tocá para ver el Registro Cronológico en el panel 03"
                  className="w-full flex flex-col items-center gap-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF] rounded-lg"
                >
                  <div className="flex items-center justify-between gap-1.5 w-full px-0.5">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-200 leading-tight text-left">
                      Días sin Baja
                    </span>
                    <span
                      aria-hidden="true"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border-[1.5px] transition shrink-0 ${
                        activeBottomPanel === 'ledger'
                          ? 'bg-[#00C8FF]/25 border-[#00C8FF] text-white shadow-[0_0_16px_rgba(0,200,255,0.5)]'
                          : 'bg-[#0C1D36] border-[#00C8FF]/70 text-[#7CE8FF] shadow-[0_0_12px_rgba(0,200,255,0.25)] group-hover:bg-[#00C8FF]/25 group-hover:border-[#00C8FF] group-hover:text-white'
                      }`}
                    >
                      <Fingerprint className="w-[22px] h-[22px]" strokeWidth={2.2} />
                      <Info className="w-4 h-4" strokeWidth={2.5} />
                    </span>
                  </div>

                  <MarginGauge
                    size={96}
                    pct={streakPct}
                    displayValue={profile.isCurrentlyOut ? '0d' : `${profile.daysSinceLastAbsence}d`}
                    sideLabel={profile.isCurrentlyOut ? 'BAJA' : 'SIN BAJA'}
                    accentColorOverride={streakColor}
                    valueColorOverride="#FFFFFF"
                    ariaLabel={
                      profile.isCurrentlyOut
                        ? 'En baja médica activa'
                        : `${profile.daysSinceLastAbsence} días sin baja oficial`
                    }
                    valueClassName="text-[18px] font-extrabold font-mono tabular-nums tracking-tight leading-none"
                    subLabelClassName="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#94A3B8] mt-1"
                  />
                </button>

                {showRecentDiscomfort ? (
                  <button
                    type="button"
                    onClick={() => jumpToEventInCalendar(latestDiscomfortEvent)}
                    title={
                      latestDiscomfortEvent
                        ? `Ir a ${latestDiscomfortEvent.dateLabel} (${latestDiscomfortEvent.tournament}) en el calendario`
                        : 'Ver última molestia'
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00C8FF]/18 border border-[#00C8FF]/65 text-[11px] font-mono tabular-nums text-[#7CE8FF] shadow-[0_0_12px_rgba(0,200,255,0.22)] hover:bg-[#00C8FF]/28 hover:text-white cursor-pointer whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF]"
                  >
                    <span>Molestia:</span>
                    <strong className="text-white">{profile.daysSinceLastDiscomfort}d</strong>
                    <Crosshair className="w-3 h-3 opacity-85 shrink-0" aria-hidden="true" />
                  </button>
                ) : profile.isCurrentlyOut ? (
                  <button
                    type="button"
                    onClick={() => jumpToEventInCalendar(latestAbsenceOrEvent)}
                    title="Ir a la baja activa en el calendario"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FF4D4D]/20 border border-[#FF4D4D]/70 text-[11px] font-mono font-bold text-[#FF8585] shadow-[0_0_12px_rgba(255,77,77,0.25)] hover:bg-[#FF4D4D]/30 hover:text-white cursor-pointer whitespace-nowrap transition"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#FF4D4D] animate-pulse shrink-0" />
                    <span>En recuperación</span>
                    <Crosshair className="w-3 h-3 opacity-85 shrink-0" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedRiskFactorId(null);
                      setIsReportOpen(false);
                      setActiveBottomPanel('ledger');
                    }}
                    className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1324] border border-white/15 hover:border-[#00C8FF]/60 text-[11px] font-mono tabular-nums text-slate-300 cursor-pointer whitespace-nowrap transition"
                  >
                    <span>Récord:</span>
                    <strong className="text-[#7CE8FF]">{profile.longestStreakDays}d</strong>
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setExpandedRiskFactorId(null);
                setIsReportOpen((prev) => !prev);
              }}
              aria-pressed={isReportOpen}
              title={
                isReportOpen
                  ? 'Tocá para ocultar el reporte y volver al calendario'
                  : 'Tocá para desplegar el reporte analítico y médico del jugador'
              }
              className={`mt-1.5 w-full h-8 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-full text-xs uppercase tracking-wider whitespace-nowrap cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isReportOpen ? NEON_SECONDARY_ACTIVE : NEON_SECONDARY_INACTIVE
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
              <span>{isReportOpen ? 'Ocultar reporte' : 'Ver reporte'}</span>
            </button>
          </div>
        </div>

        {/* COLUMNA DERECHA (8/12): 02 · CALENDARIO + 03 · REGISTRO/RIESGO — o GRÁFICO / REPORTE COMPLETO */}
        <div className="lg:col-span-8 flex flex-col gap-3 min-h-0 min-w-0">
          {expandedRiskFactorId ? (
            <RiskFactorFullView
              profile={profile}
              playerName={playerName}
              factorId={expandedRiskFactorId}
              onSelectFactor={setExpandedRiskFactorId}
              onClose={() => setExpandedRiskFactorId(null)}
            />
          ) : isReportOpen ? (
            <PlayerMedicalReportCard
              profile={profile}
              playerName={playerName}
              tour={tour}
              onClose={() => setIsReportOpen(false)}
              onOpenRiskBreakdown={() => {
                setIsReportOpen(false);
                setExpandedRiskFactorId(null);
                setActiveBottomPanel('risk');
              }}
            />
          ) : activeBottomPanel === 'risk' ? (
            <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto pr-0.5">
              {/* Top navigation bar for Risk Breakdown view */}
              <div className="bg-[#080F1E] border border-white/10 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200 truncate">
                    02 · Índice de Riesgo · {playerName}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Eventos propios (2022–2026) · Sin valoración médica
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setExpandedRiskFactorId(dominantRiskFactorId)}
                    title="Ver cálculo matemático completo de Recencia, Carga, Recurrencia y Regreso"
                    className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-full text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${NEON_SECONDARY_INACTIVE}`}
                  >
                    <Fingerprint className="w-3.5 h-3.5 text-[#7CE8FF]" strokeWidth={2.2} />
                    <Info className="w-3 h-3 text-[#7CE8FF]" strokeWidth={2.4} />
                    <span>Ver cálculo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveBottomPanel('ledger')}
                    className={`h-8 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${NEON_SECONDARY_INACTIVE}`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Volver al calendario</span>
                  </button>
                </div>
              </div>

              {/* Dual Analytical Cards Grid (Opción 02 + Opción 03) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch flex-1 min-h-0">
                <RiskBreakdownCard
                  riskScore={riskBreakdownData.riskScore}
                  riskLevel={riskBreakdownData.riskLevel}
                  factors={riskBreakdownData.factors}
                  dominantFactor={riskBreakdownData.dominantFactor}
                  onInspectFactor={(key) => {
                    const matched = riskBreakdownData.factors.find((f) => f.key === key);
                    setExpandedRiskFactorId(matched?.factorId ?? 'recencia');
                  }}
                />
                <SurfaceIncidenceCard
                  totalEvents={surfaceIncidenceData.totalEvents}
                  surfaces={surfaceIncidenceData.surfaces}
                  onSelectSurface={handleSelectSurfaceFromCard}
                />
              </div>
            </div>
          ) : (
            <>
          {/* BLOQUE SUPERIOR: 02 · CALENDARIO MULTIANUAL (2022 - 2026) */}
          <div
            ref={calendarRef}
            className="bg-[#080F1E] border border-white/10 rounded-xl p-3 shrink-0 relative"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200">
                02 · Calendario Multianual (2022 – 2026)
              </h3>
              {/* Segmented event-type filter pills (ZERO rivals!) */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrar eventos propios">
                {filterTabs.map((tab) => {
                  const isActive = typeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setSelectedCellKey(null);
                        if (tab.id === 'ALL') {
                          setSurfaceFilter(null);
                          setSelectedZone(null);
                        }
                        setTypeFilter(tab.id);
                        setActiveBottomPanel('ledger');
                      }}
                      aria-pressed={isActive}
                      className={`h-8 px-3 rounded-lg text-xs font-mono tabular-nums transition-all duration-200 cursor-pointer whitespace-nowrap ${
                        isActive ? tab.activeClass : NEON_SECONDARY_INACTIVE
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5x12 Heatmap Grid (2022–2026) — Own events ONLY */}
            <div className="space-y-1">
              <div className="grid grid-cols-[44px_repeat(12,minmax(0,1fr))] gap-1 items-center">
                <span />
                {MONTHS.map((m) => (
                  <span
                    key={m}
                    className="text-center text-[11px] font-medium text-slate-300 leading-none"
                  >
                    {m}
                  </span>
                ))}
              </div>

              {YEARS.map((yr) => (
                <div
                  key={yr}
                  className="grid grid-cols-[44px_repeat(12,minmax(0,1fr))] gap-1 items-center"
                >
                  <span className="text-[11px] font-mono font-semibold tabular-nums text-slate-300">
                    {yr}
                  </span>
                  {MONTHS.map((mLabel, mIdx) => {
                    const key = `${yr}-${mIdx}`;
                    const ev = heatmapMap.get(key) ?? null;
                    const isSelected = selectedCellKey === key;
                    const matchesSurface =
                      ev && activeSurfaceMeta
                        ? eventMatchesSurfaceKey(ev.surface, activeSurfaceMeta.key)
                        : false;
                    const isDimmedBySurface = Boolean(ev && activeSurfaceMeta && !matchesSurface);
                    const bgClass = !ev
                      ? 'bg-[#121C2E]/85 hover:bg-[#1B2B45]'
                      : `${eventTypeStyle(ev.eventType).cellBg} hover:brightness-110`;

                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!ev}
                        onClick={() => {
                          if (!ev) return;
                          setSelectedZone(null);
                          setSelectedCellKey((prev) => (prev === key ? null : key));
                          setActiveBottomPanel('ledger');
                        }}
                        onMouseEnter={() => {
                          if (ev) setHoveredCell({ key, year: yr, month: mIdx, event: ev });
                        }}
                        onMouseLeave={() => setHoveredCell(null)}
                        aria-label={
                          ev
                            ? `${mLabel} ${yr} (${ev.eventType} · ${ev.surface}): ${ev.tournament} — ${ev.diagnosis}`
                            : `${mLabel} ${yr}: Sin incidencias`
                        }
                        className={`h-[20px] rounded transition ${bgClass} ${
                          ev ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          isSelected
                            ? 'ring-2 ring-white ring-offset-1 ring-offset-[#080F1E]'
                            : matchesSurface && activeSurfaceMeta
                            ? `z-10 relative ${activeSurfaceMeta.ringClass}`
                            : ''
                        } ${isDimmedBySurface ? 'opacity-25 saturate-50' : ''}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Hover Tooltip */}
            {hoveredCell && (
              <div className="pointer-events-none absolute top-11 right-3 z-30 rounded-lg border border-white/15 bg-[#060912]/95 px-3 py-2 shadow-xl max-w-[310px]">
                <div className="text-xs font-bold text-white flex items-center justify-between gap-3">
                  <span>{hoveredCell.event.tournament}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[11px] font-mono font-bold shrink-0 ${
                      eventTypeStyle(hoveredCell.event.eventType).bg
                    } ${eventTypeStyle(hoveredCell.event.eventType).border} ${
                      eventTypeStyle(hoveredCell.event.eventType).text
                    }`}
                  >
                    {hoveredCell.event.eventType}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] mt-0.5">
                  <span className="text-[#7CE8FF] font-medium">{hoveredCell.event.opponent}</span>
                  <span className="font-mono text-slate-300 tabular-nums shrink-0">
                    {hoveredCell.event.dateLabel}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {hoveredCell.event.diagnosis}
                </div>
              </div>
            )}

            {/* Legend */}
            <div className="text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2 mt-2">
              <div className="flex flex-wrap items-center gap-3.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#FF4D4D]" />
                  Retiro en partido
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F5B700]" />
                  Baja oficial
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#00C8FF]" />
                  Molestia en cancha
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#121C2E] border border-white/15" />
                  Sin incidencias
                </span>
                {activeSurfaceMeta && (
                  <button
                    type="button"
                    onClick={() => setSurfaceFilter(null)}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold cursor-pointer transition hover:brightness-110 ${activeSurfaceMeta.pillClass}`}
                  >
                    <span className={`w-2 h-2 rounded-[2px] ${activeSurfaceMeta.dotClass}`} />
                    <span>
                      Marcadas: {activeSurfaceMeta.label} ({activeSurfaceMeta.count})
                    </span>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              {profile.lastAbsenceDateLabel && (
                <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Últ. baja: {profile.lastAbsenceDateLabel}
                </span>
              )}
            </div>
          </div>

          {/* BLOQUE INFERIOR: 03 · REGISTRO CRONOLÓGICO Y FUENTES VERIFICADAS */}
          <div className="bg-[#080F1E] border border-white/10 rounded-xl p-2.5 flex-1 flex flex-col min-h-0">
            <>
            <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
              <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200">
                03 · Registro Cronológico y Fuentes Verificadas
              </h3>
              {(activeZoneLabel || selectedCellKey || activeSurfaceMeta || typeFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedZone(null);
                    setSelectedCellKey(null);
                    setSurfaceFilter(null);
                    setTypeFilter('ALL');
                  }}
                  className={`inline-flex items-center gap-1 h-8 px-3 rounded-full text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    activeSurfaceMeta ? `border ${activeSurfaceMeta.pillClass}` : NEON_SECONDARY_ACTIVE
                  }`}
                >
                  <span>
                    Filtro:{' '}
                    {activeSurfaceMeta?.label ??
                      activeZoneLabel ??
                      selectedCellKey ??
                      (typeFilter === 'RETIRO'
                        ? 'Retiros'
                        : typeFilter === 'BAJA'
                        ? 'Bajas'
                        : 'Molestias')}
                  </span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              data-medical-ledger="true"
              className="overflow-y-auto overflow-x-hidden flex-1 min-h-0 scrollbar-thin-subtle pr-0.5"
            >
              {visibleEvents.length === 0 ? (
                <div className="h-full min-h-[120px] flex flex-col items-center justify-center text-center px-4">
                  <ShieldCheck className="w-7 h-7 text-[#00E676] mb-1.5 opacity-90" />
                  <p className="text-xs font-semibold text-slate-200">
                    Sin eventos registrados con el filtro actual (2022–2026)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {activeZoneLabel || selectedCellKey || typeFilter !== 'ALL'
                      ? 'Limpiá el filtro activo para ver el historial completo.'
                      : 'El jugador mantiene un historial clínico limpio en la muestra.'}
                  </p>
                </div>
              ) : (
                <div className="w-full" role="table" aria-label="Registro cronológico médico">
                  <div
                    role="row"
                    className="sticky top-0 z-10 bg-[#080F1E] flex items-center gap-2 border-b border-white/15 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"
                  >
                    <div role="columnheader" className="w-[86px] shrink-0">
                      Fecha
                    </div>
                    <div role="columnheader" className="w-[152px] shrink-0">
                      Torneo / Rival
                    </div>
                    <div role="columnheader" className="flex-1 min-w-[205px]">
                      Lesión y Especificación
                    </div>
                    <div role="columnheader" className="w-[86px] shrink-0 text-center">
                      Tipo / Días
                    </div>
                    <div role="columnheader" className="w-[116px] shrink-0 text-right">
                      Referencias
                    </div>
                  </div>

                  <div role="rowgroup" className="divide-y divide-white/10">
                    {visibleEvents.map((ev: MedicalIncidentRecord) => {
                      const typeMeta = eventTypeStyle(ev.eventType);
                      const daysText = ev.isOngoing
                        ? 'En curso'
                        : ev.daysOut === 0
                        ? 'En cancha'
                        : `${ev.daysOut}d baja`;
                      return (
                        <div
                          key={ev.id}
                          role="row"
                          className="flex items-start gap-2 py-2.5 hover:bg-white/[0.03] transition-colors"
                        >
                          <div
                            role="cell"
                            className="w-[86px] shrink-0 text-[11px] font-bold font-mono tabular-nums text-slate-200 leading-snug pt-0.5 whitespace-nowrap"
                          >
                            {ev.dateLabel}
                          </div>
                          <div role="cell" className="w-[152px] shrink-0">
                            <div className="text-xs font-semibold text-white leading-snug">
                              {ev.tournament}
                            </div>
                            <div className="text-[11px] text-[#7CE8FF] font-medium leading-tight mt-0.5">
                              {ev.opponent}
                            </div>
                            <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                              {ev.round} · {ev.surface}
                            </div>
                          </div>
                          <div role="cell" className="flex-1 min-w-[205px]">
                            <div className="text-xs font-semibold text-white leading-snug">
                              {ev.diagnosis}
                            </div>
                            <div className="text-[11px] text-slate-300 leading-snug mt-0.5">
                              {ev.specification}
                            </div>
                          </div>
                          <div
                            role="cell"
                            className="w-[86px] shrink-0 flex flex-col items-center gap-1 pt-0.5"
                          >
                            <span
                              className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold tracking-wide whitespace-nowrap ${typeMeta.bg} ${typeMeta.border} ${typeMeta.text}`}
                            >
                              {typeMeta.label}
                            </span>
                            <span className="text-[11px] font-bold font-mono tabular-nums text-slate-200 leading-none whitespace-nowrap">
                              {daysText}
                            </span>
                          </div>
                          <div
                            role="cell"
                            className="w-[116px] shrink-0 flex flex-col items-end gap-1 pt-0.5"
                          >
                            {ev.sources.map((src) => (
                              <a
                                key={`${ev.id}-${src.label}`}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#121C2E] border border-white/10 hover:border-[#00C8FF] hover:text-[#00C8FF] text-[11px] font-medium text-slate-200 whitespace-nowrap transition-colors"
                              >
                                <span>{src.label}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom summary bar */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
              <span className="whitespace-nowrap">
                {visibleEvents.length}/{profile.ownCount} · Retiros:{' '}
                <strong className="text-[#FF4D4D]">{profile.retirosCount}</strong> · Bajas:{' '}
                <strong className="text-[#F5B700]">{profile.bajasCount}</strong> · Molestias:{' '}
                <strong className="text-[#7CE8FF]">{profile.molestiasCount}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#060912]/80 border border-white/10 whitespace-nowrap">
                <span className="text-slate-400 font-sans">Motivo:</span>
                <strong className="font-bold" style={{ color: riskColor }}>
                  {profile.motiveLabel}
                </strong>
                <span className="text-white/20">|</span>
                <span className="text-slate-400 font-sans">Últ. retiro:</span>
                <strong className="text-slate-200">
                  {profile.lastRetirementDateLabel ?? 'Ninguno'}
                </strong>
              </span>
            </div>
            </>
          </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};
