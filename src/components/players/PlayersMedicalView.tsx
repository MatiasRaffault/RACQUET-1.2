import React, { useMemo, useState } from 'react';
import { ExternalLink, Info, ShieldCheck, X } from 'lucide-react';
import type {
  BodyMapNode,
  BodyZoneId,
  InjuryFreeInterval,
  MedicalIncidentRecord,
  MedicalSeverity,
  PlayerMedicalProfile,
} from '../../engine/medicalTelemetry';
import type { RapidTour } from '../../types/rapid';

interface PlayersMedicalViewProps {
  profile: PlayerMedicalProfile;
  playerName: string;
  tour: RapidTour;
}

const STAGE_W = 344;
const STAGE_H = 290;
// Cropped transparent PNGs share exact 540x920 dimensions
const MODEL_H = 290;
const MODEL_W = (MODEL_H * 540) / 920; // ~170.22px
const MODEL_OFFSET_X = (STAGE_W - MODEL_W) / 2; // ~86.89px

const MALE_MODEL_SRC = '/assets/aistudio/bodymap_male_atp.png';
const FEMALE_MODEL_SRC = '/assets/aistudio/bodymap_female_wta.png';

// Calibrated joint centers (xPct, yPct) inside each 540x920 PNG
const JOINT_PCT_MALE: Record<BodyZoneId, { x: number; y: number }> = {
  hombro_d: { x: 31, y: 22 },
  hombro_i: { x: 69, y: 22 },
  codo_d: { x: 25, y: 34 },
  muneca_i: { x: 80, y: 47 },
  espalda: { x: 50, y: 38 },
  abdomen: { x: 50, y: 43 },
  cadera_d: { x: 38, y: 49 },
  muslo_i: { x: 61, y: 60 },
  rodilla_d: { x: 37, y: 69 },
  rodilla_i: { x: 63, y: 69 },
  tobillo_d: { x: 36, y: 89 },
  pie_d: { x: 35, y: 95 },
};

const JOINT_PCT_FEMALE: Record<BodyZoneId, { x: number; y: number }> = {
  hombro_d: { x: 34, y: 22 },
  hombro_i: { x: 66, y: 22 },
  codo_d: { x: 28, y: 34 },
  muneca_i: { x: 78, y: 47 },
  espalda: { x: 50, y: 38 },
  abdomen: { x: 50, y: 43 },
  cadera_d: { x: 37, y: 49 },
  muslo_i: { x: 61, y: 60 },
  rodilla_d: { x: 38, y: 69 },
  rodilla_i: { x: 62, y: 69 },
  tobillo_d: { x: 37, y: 89 },
  pie_d: { x: 35, y: 95 },
};

function severityStyle(sev: MedicalSeverity) {
  if (sev === 'GRAVE') {
    return {
      text: 'text-[#FF4D4D]',
      bg: 'bg-[#FF4D4D]/15',
      border: 'border-[#FF4D4D]/45',
      fill: '#FF4D4D',
      label: 'GRAVE',
      shortLabel: 'Grave',
    };
  }
  if (sev === 'ALERTA') {
    return {
      text: 'text-[#F5B700]',
      bg: 'bg-[#F5B700]/15',
      border: 'border-[#F5B700]/45',
      fill: '#F5B700',
      label: 'ALERTA',
      shortLabel: 'Alerta',
    };
  }
  return {
    text: 'text-[#F5B700]',
    bg: 'bg-[#F5B700]/12',
    border: 'border-[#F5B700]/40',
    fill: '#F5B700',
    label: 'LEVE',
    shortLabel: 'Leve',
  };
}

interface PositionedNode extends BodyMapNode {
  stageX: number;
  stageY: number;
  calloutY: number;
  calloutPctY: number;
}

function computePositionedNodes(
  nodes: BodyMapNode[],
  tour: RapidTour
): PositionedNode[] {
  const MIN_GAP = 54;
  const MIN_Y = 44;
  const MAX_Y = 256;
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
}) => {
  const [selectedZone, setSelectedZone] = useState<BodyZoneId | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [hoveredInterval, setHoveredInterval] = useState<InjuryFreeInterval | null>(null);
  const [isRiskPinned, setIsRiskPinned] = useState<boolean>(false);
  const [isRiskHovered, setIsRiskHovered] = useState<boolean>(false);
  const showRiskInfo = isRiskPinned || isRiskHovered;

  const visibleEvents = useMemo(() => {
    return profile.events.filter((ev) => {
      if (selectedZone && ev.zoneId !== selectedZone) return false;
      if (selectedEventId && ev.id !== selectedEventId) return false;
      return true;
    });
  }, [profile.events, selectedZone, selectedEventId]);

  const positionedNodes = useMemo(
    () => computePositionedNodes(profile.nodes, tour),
    [profile.nodes, tour]
  );

  const activeZoneLabel = selectedZone
    ? profile.nodes.find((n) => n.zoneId === selectedZone)?.zoneLabel ?? null
    : null;
  const activeEventLabel = selectedEventId
    ? profile.events.find((e) => e.id === selectedEventId)?.tournament ?? null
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

  const streakColor =
    profile.daysSinceLastInjury >= 180
      ? '#00E676'
      : profile.daysSinceLastInjury >= 60
      ? '#F5B700'
      : '#FF4D4D';

  const ringRadius = 21;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - profile.riskIndexPct / 100);

  // Max value for the Injury-Free Days chart Y axis
  const maxIntervalDays = Math.max(
    180,
    ...profile.intervals.map((i) => i.days)
  );
  const niceMaxDays =
    maxIntervalDays <= 365
      ? Math.ceil(maxIntervalDays / 60) * 60
      : Math.ceil(maxIntervalDays / 200) * 200;

  return (
    <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-3.5 min-w-0 lg:h-[514px]">
      {/* COLUMNA IZQUIERDA (4/12): 01 · MAPA ANATÓMICO + ÍNDICE DE RIESGO 4 FACTORES */}
      <div className="lg:col-span-4 flex flex-col justify-between bg-[#080F1E] border border-white/10 rounded-xl p-3.5 min-h-0 relative">
        <div className="shrink-0">
          <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200">
            01 · Mapa Anatómico de Lesiones
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Incidencias Propias &amp; Historial Musculoesquelético
          </p>
        </div>

        {/* Center athletic anatomical model (Male for ATP / Female for WTA) + pulsing nodes + floating callouts */}
        <div className="relative flex-1 min-h-[268px] flex items-center justify-center my-1 overflow-hidden rounded-lg bg-[radial-gradient(circle,rgba(0,200,255,0.14)_0%,transparent_72%)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="w-[228px] h-[228px] rounded-full border border-[#38BDF8]/12" />
            <div className="absolute w-[166px] h-[166px] rounded-full border border-dashed border-[#38BDF8]/15" />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-[124px] h-3 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,200,255,0.28)_0%,transparent_72%)]"
          />

          <div className="relative h-[290px] w-full max-w-[344px]">
            {/* SVG leader lines */}
            <svg
              viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              aria-hidden="true"
            >
              {positionedNodes.map((node) => {
                const isSelected = selectedZone === node.zoneId;
                const color = node.severity === 'GRAVE' ? '#FF4D4D' : '#F5B700';
                const isLeft = node.side === 'left';
                const elbowX = isLeft ? node.stageX - 18 : node.stageX + 18;
                const targetX = isLeft ? 102 : 242;
                return (
                  <polyline
                    key={`line-${node.zoneId}`}
                    points={`${node.stageX.toFixed(1)},${node.stageY.toFixed(1)} ${elbowX.toFixed(1)},${node.calloutY.toFixed(1)} ${targetX},${node.calloutY.toFixed(1)}`}
                    fill="none"
                    stroke={isSelected ? '#00C8FF' : color}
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
              const color = node.severity === 'GRAVE' ? '#FF4D4D' : '#F5B700';
              const isSelected = selectedZone === node.zoneId;
              const isLeft = node.side === 'left';
              const nodeLeftPct = (node.stageX / STAGE_W) * 100;
              const nodeTopPct = (node.stageY / STAGE_H) * 100;
              const sevShort =
                node.severity === 'GRAVE'
                  ? 'Grave'
                  : node.severity === 'ALERTA'
                  ? 'Alerta'
                  : 'Leve';

              return (
                <React.Fragment key={node.zoneId}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEventId(null);
                      setSelectedZone((prev) =>
                        prev === node.zoneId ? null : node.zoneId
                      );
                    }}
                    aria-label={`Filtrar por ${node.zoneLabel}: ${node.shortNote}`}
                    aria-pressed={isSelected}
                    className="absolute z-20 -translate-x-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C8FF] rounded-full"
                    style={{ left: `${nodeLeftPct}%`, top: `${nodeTopPct}%` }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute w-3.5 h-3.5 rounded-full animate-ping opacity-65"
                      style={{ backgroundColor: color }}
                    />
                    <span
                      aria-hidden="true"
                      className={`relative w-3.5 h-3.5 rounded-full border border-white shadow-[0_0_10px_rgba(0,0,0,0.65)] ${
                        isSelected ? 'ring-2 ring-[#00C8FF] ring-offset-1 ring-offset-[#080F1E]' : ''
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEventId(null);
                      setSelectedZone((prev) =>
                        prev === node.zoneId ? null : node.zoneId
                      );
                    }}
                    aria-label={`Filtrar por ${node.zoneLabel}: ${node.shortNote}`}
                    aria-pressed={isSelected}
                    style={{
                      top: `${node.calloutPctY}%`,
                      ...(isLeft ? { left: '0%' } : { right: '0%' }),
                    }}
                    className={`absolute z-20 -translate-y-1/2 max-w-[116px] text-left bg-[#0B1324]/95 rounded-lg px-2.5 py-1.5 shadow-xl transition cursor-pointer ${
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
                        style={{ backgroundColor: color }}
                      />
                      <span>
                        {node.year} · {sevShort}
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

        {/* Footer: 52px Risk ring + (i) 4-factor popover + Own counter + Status pill + Motive */}
        <div className="border-t border-white/10 pt-2.5 mt-1 shrink-0 space-y-2 relative">
          {/* Interactive 4-factor breakdown popover */}
          {showRiskInfo && (
            <div
              role="dialog"
              aria-label="Desglose del Índice de Riesgo Clínico"
              className="absolute bottom-full left-0 right-0 mb-2 z-40 rounded-xl border border-[#00C8FF]/45 bg-[#060912]/98 p-3 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7CE8FF]">
                  Desglose del Índice ({profile.riskIndexPct}%)
                </span>
                <button
                  type="button"
                  onClick={() => setIsRiskPinned(false)}
                  aria-label="Cerrar desglose"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <ul className="space-y-1 text-[11px] font-mono tabular-nums text-slate-200">
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 font-sans">Historial reciente (decaimiento):</span>
                  <span className="font-bold text-white">+{profile.risk.breakdown.recencia.toFixed(1)}%</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 font-sans">
                    Carga física 30d ({profile.risk.hoursLast30d.toFixed(1)}h):
                  </span>
                  <span className="font-bold text-white">+{profile.risk.breakdown.carga.toFixed(1)}%</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 font-sans">Recurrencia de zona (18m):</span>
                  <span className="font-bold text-white">+{profile.risk.breakdown.recurrencia.toFixed(1)}%</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 font-sans">Ritmo post-regreso:</span>
                  <span className="font-bold text-white">+{profile.risk.breakdown.regreso.toFixed(1)}%</span>
                </li>
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-[52px] h-[52px] shrink-0">
                <svg viewBox="0 0 52 52" className="w-[52px] h-[52px]">
                  <circle
                    cx="26"
                    cy="26"
                    r={ringRadius}
                    fill="none"
                    stroke="#152238"
                    strokeWidth="5"
                  />
                  <circle
                    cx="26"
                    cy="26"
                    r={ringRadius}
                    fill="none"
                    stroke={riskColor}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 26 26)"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold font-mono tabular-nums text-white">
                  {profile.riskIndexPct}%
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 whitespace-nowrap">
                    Índice de Riesgo
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsRiskPinned((prev) => !prev)}
                    onMouseEnter={() => setIsRiskHovered(true)}
                    onMouseLeave={() => setIsRiskHovered(false)}
                    aria-label="Ver desglose de factores del Índice de Riesgo"
                    aria-expanded={showRiskInfo}
                    className="text-[#00C8FF] hover:text-[#7CE8FF] transition cursor-pointer shrink-0"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div
                  className="text-xs font-bold font-mono tabular-nums mt-0.5"
                  style={{ color: riskColor }}
                >
                  {profile.riskIndexPct}% · {profile.riskLabel}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-right shrink-0">
              <div>
                <div className="text-sm font-extrabold font-mono tabular-nums text-white leading-none">
                  {profile.ownCount}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {profile.ownCount === 1 ? 'Lesión' : 'Lesiones'}
                </div>
              </div>
              <div>
                <div className="text-sm font-extrabold font-mono tabular-nums text-slate-200 leading-none">
                  {profile.totalDaysOut}d
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Baja</div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-mono font-bold tracking-wider whitespace-nowrap ${statusPillClass}`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: riskColor }}
              />
              {profile.clinicalStatusLong}
            </span>
            <span className="text-[11px] font-medium text-slate-300 truncate">
              {profile.motiveLabel}
            </span>
          </div>
        </div>
      </div>

      {/* COLUMNA DERECHA (8/12): 02 · GRÁFICO DÍAS SIN LESIÓN + 03 · REGISTRO CRONOLÓGICO PROPIO */}
      <div className="lg:col-span-8 flex flex-col gap-3 min-h-0 min-w-0">
        {/* BLOQUE SUPERIOR: 02 · GRÁFICO DE DÍAS SIN LESIÓN (2022 - HOY) */}
        <div className="bg-[#080F1E] border border-white/10 rounded-xl p-3 shrink-0 relative">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200 whitespace-nowrap">
                02 · Días sin Lesión (2022 - Hoy)
              </h3>
              {profile.lastInjuryDateLabel && (
                <span className="text-[11px] text-slate-400 whitespace-nowrap hidden sm:inline">
                  · Última: {profile.lastInjuryDateLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
              <div className="inline-flex items-baseline gap-1.5 bg-[#060912]/80 border border-white/10 rounded-lg px-2.5 py-1">
                <span
                  className="text-xs font-extrabold"
                  style={{ color: streakColor }}
                >
                  {profile.daysSinceLastInjury}d
                </span>
                <span className="text-[11px] font-sans text-slate-300">racha actual</span>
              </div>
              <div className="inline-flex items-baseline gap-1.5 bg-[#060912]/80 border border-white/10 rounded-lg px-2.5 py-1">
                <span className="text-xs font-bold text-[#7CE8FF]">
                  {profile.longestStreakDays}d
                </span>
                <span className="text-[11px] font-sans text-slate-400">récord</span>
              </div>
            </div>
          </div>

          {/* Interactive Bar Chart of consecutive Injury-Free intervals */}
          <div className="flex items-stretch gap-2 h-[120px]">
            {/* Y-Axis Labels aligned strictly to bar plot box */}
            <div className="w-[40px] shrink-0 flex flex-col justify-between text-right text-[11px] font-mono tabular-nums text-slate-400 pt-4 pb-5">
              <span>{niceMaxDays}d</span>
              <span>{Math.round(niceMaxDays / 2)}d</span>
              <span>0d</span>
            </div>

            {/* Bars + Clickable Injury Gap Markers */}
            <div className="flex-1 min-w-0 flex flex-col">
              <div className="flex-1 relative flex items-end gap-1.5 border-l border-b border-white/15 pl-2 pr-1 pt-4 pb-[1px]">
                {/* Horizontal gridlines aligned with pt-4 top edge */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-4 bottom-0 flex flex-col justify-between">
                  <div className="border-t border-dashed border-white/[0.08] w-full" />
                  <div className="border-t border-dashed border-white/[0.08] w-full" />
                  <div className="w-full" />
                </div>

                {profile.intervals.map((interval) => {
                  const pctH = Math.max(8, Math.min(100, (interval.days / niceMaxDays) * 100));
                  const barBg = interval.isCurrent
                    ? 'bg-gradient-to-t from-[#00E676]/45 to-[#00E676]'
                    : 'bg-gradient-to-t from-[#00C8FF]/35 to-[#00C8FF]/90';
                  const isEndingSelected =
                    interval.endingEventId !== null && selectedEventId === interval.endingEventId;
                  const gapColor =
                    interval.endingSeverity === 'GRAVE' ? '#FF4D4D' : '#F5B700';

                  return (
                    <React.Fragment key={interval.id}>
                      <div
                        className="relative flex-1 min-w-[28px] h-full flex flex-col justify-end group"
                        onMouseEnter={() => setHoveredInterval(interval)}
                        onMouseLeave={() => setHoveredInterval(null)}
                      >
                        <div
                          style={{ height: `${pctH}%` }}
                          className={`relative w-full rounded-t-md transition-all ${barBg} ${
                            hoveredInterval?.id === interval.id ? 'brightness-115 ring-1 ring-white/40' : ''
                          }`}
                        >
                          <span
                            className={`absolute -top-4 inset-x-0 text-center text-[11px] font-mono font-bold tabular-nums leading-none whitespace-nowrap ${
                              interval.isCurrent ? 'text-[#00E676]' : 'text-slate-200'
                            }`}
                          >
                            {interval.days}d
                          </span>
                        </div>
                      </div>

                      {/* Clickable Injury Marker between intervals */}
                      {interval.endingEventId && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedZone(null);
                            setSelectedEventId((prev) =>
                              prev === interval.endingEventId ? null : interval.endingEventId
                            );
                          }}
                          title={`Filtrar lesión: ${interval.endingLabel ?? ''}`}
                          aria-label={`Filtrar lesión ${interval.endingLabel ?? ''}`}
                          aria-pressed={isEndingSelected}
                          className={`relative shrink-0 w-3.5 h-full flex flex-col items-center justify-end cursor-pointer group focus:outline-none`}
                        >
                          <span
                            className={`w-0.5 flex-1 rounded-full opacity-55 transition ${
                              isEndingSelected ? 'opacity-100 w-1' : 'group-hover:opacity-90'
                            }`}
                            style={{ backgroundColor: gapColor }}
                          />
                          <span
                            className={`w-3 h-3 rounded-full border border-white shrink-0 mb-0.5 transition ${
                              isEndingSelected ? 'ring-2 ring-[#00C8FF] scale-110' : 'group-hover:scale-110'
                            }`}
                            style={{ backgroundColor: gapColor }}
                          />
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* X-Axis range labels */}
              <div className="flex items-center gap-1.5 pl-2 pr-1 pt-1 h-5">
                {profile.intervals.map((interval) => (
                  <React.Fragment key={`lbl-${interval.id}`}>
                    <div className="flex-1 min-w-[28px] text-center text-[11px] font-mono tabular-nums text-slate-300 truncate leading-none">
                      {interval.isCurrent
                        ? `${interval.startDateIso.slice(0, 4)}–Hoy`
                        : `${interval.startDateIso.slice(0, 4)}–${interval.endDateIso.slice(0, 4)}`}
                    </div>
                    {interval.endingEventId && <div className="w-3.5 shrink-0" />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {/* Hover Tooltip for streak bar */}
          {hoveredInterval && (
            <div className="pointer-events-none absolute top-11 right-3 z-30 rounded-lg border border-white/15 bg-[#060912]/95 px-3 py-2 shadow-xl max-w-[300px]">
              <div className="text-xs font-bold text-white flex items-center justify-between gap-3">
                <span>{hoveredInterval.isCurrent ? 'Racha saludable activa' : 'Tramo sin lesiones'}</span>
                <span
                  className="font-mono text-[11px] font-bold tabular-nums"
                  style={{ color: hoveredInterval.isCurrent ? '#00E676' : '#7CE8FF' }}
                >
                  {hoveredInterval.days} días
                </span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                {hoveredInterval.startLabel} → {hoveredInterval.endLabel}
              </div>
              {hoveredInterval.endingLabel && (
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Corte: {hoveredInterval.endingLabel}
                </div>
              )}
            </div>
          )}

          {/* Legend */}
          <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-4 mt-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00E676]" />
              Racha actual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#00C8FF]" />
              Rachas previas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF4D4D]" />
              Lesión grave / retiro
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5B700]" />
              Alerta / leve
            </span>
          </div>
        </div>

        {/* BLOQUE INFERIOR: 03 · REGISTRO CRONOLÓGICO PROPIO Y FUENTES VERIFICADAS */}
        <div className="bg-[#080F1E] border border-white/10 rounded-xl p-3 flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
            <h3 className="text-xs font-bold tracking-wider uppercase text-slate-200">
              03 · Registro Cronológico y Fuentes Verificadas
            </h3>
            {(activeZoneLabel || activeEventLabel) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedZone(null);
                  setSelectedEventId(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#00C8FF]/15 border border-[#00C8FF]/40 text-[11px] font-semibold text-[#7CE8FF] hover:text-white cursor-pointer"
              >
                <span>Filtro: {activeZoneLabel ?? activeEventLabel}</span>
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
                  Sin lesiones ni retiros propios registrados en el período 2022–2026
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {activeZoneLabel || activeEventLabel
                    ? 'Limpiá el filtro activo para ver el historial completo.'
                    : 'El jugador mantiene un historial clínico limpio en la muestra.'}
                </p>
              </div>
            ) : (
              <div className="w-full" role="table" aria-label="Registro cronológico médico">
                {/* Sticky Table Header */}
                <div
                  role="row"
                  className="sticky top-0 z-10 bg-[#080F1E] flex items-center gap-2 border-b border-white/15 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"
                >
                  <div role="columnheader" className="w-[78px] shrink-0">
                    Fecha
                  </div>
                  <div role="columnheader" className="w-[152px] shrink-0">
                    Torneo / Rival
                  </div>
                  <div role="columnheader" className="flex-1 min-w-[205px]">
                    Lesión y Especificación
                  </div>
                  <div role="columnheader" className="w-[78px] shrink-0 text-center">
                    Sev. / Días
                  </div>
                  <div role="columnheader" className="w-[116px] shrink-0 text-right">
                    Referencias
                  </div>
                </div>

                {/* Rows — Own injuries ONLY with opponent, round, exact date, clinical specification & direct links */}
                <div role="rowgroup" className="divide-y divide-white/10">
                  {visibleEvents.map((ev: MedicalIncidentRecord) => {
                    const sev = severityStyle(ev.severity);
                    return (
                      <div
                        key={ev.id}
                        role="row"
                        className="flex items-start gap-2 py-2.5 hover:bg-white/[0.03] transition-colors"
                      >
                        <div
                          role="cell"
                          className="w-[78px] shrink-0 text-[11px] font-bold font-mono tabular-nums text-slate-200 leading-snug pt-0.5"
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
                          className="w-[78px] shrink-0 flex flex-col items-center gap-1 pt-0.5"
                        >
                          <span
                            className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold tracking-wide ${sev.bg} ${sev.border} ${sev.text}`}
                          >
                            {sev.label}
                          </span>
                          <span className="text-xs font-bold font-mono tabular-nums text-white leading-none">
                            {ev.daysOut}d baja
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

          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
            <span>
              Mostrando {visibleEvents.length} de {profile.ownCount}{' '}
              {profile.ownCount === 1 ? 'lesión propia' : 'lesiones propias'}
            </span>
            <span>Total acumulado: {profile.totalDaysOut}d de baja</span>
          </div>
        </div>
      </div>
    </div>
  );
};
