import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart2,
  ChevronDown,
  ChevronUp,
  Clock,
  Fingerprint,
  Info,
  Repeat,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import { CountryFlag } from '../CountryFlag';
import type { MedicalSeverity, PlayerMedicalProfile } from '../../engine/medicalTelemetry';
import type { RapidTour } from '../../types/rapid';
import styles from './RiskIndexModal.module.css';

type ViewMode = 'barras' | 'anillos' | 'curva';
type FactorId = 'recencia' | 'carga' | 'recurrencia' | 'regreso';
export type RiskViewMode = ViewMode;
export type RiskFactorId = FactorId;

interface RiskIndexModalProps {
  open: boolean;
  onClose: () => void;
  profile: PlayerMedicalProfile;
  playerName: string;
  tour: RapidTour;
  countryCode?: string;
}

interface FactorData {
  id: FactorId;
  label: string;
  weightPct: number;
  maxPoints: number;
  score100: number;
  contribution: number;
  datumText: string;
  accent: string;
  bgTint: string;
  borderActive: string;
  glow: string;
  description: string;
  formulaExpr: string;
  curveTitle: string;
  curveCaption: string;
  xTicks: Array<{ pos: number; label: string }>;
  yTicks: Array<{ value: number; label: string }>;
  curvePoints: Array<{ xNorm: number; yValue: number }>;
  currentPoint: { xNorm: number; yValue: number };
}

const ISO2_TO_IOC: Record<string, string> = {
  DE: 'GER',
  ES: 'ESP',
  IT: 'ITA',
  US: 'USA',
  GB: 'GBR',
  FR: 'FRA',
  CZ: 'CZE',
  PL: 'POL',
  GR: 'GRE',
  RS: 'SRB',
  AU: 'AUS',
  RU: 'RUS',
  NO: 'NOR',
  KZ: 'KAZ',
  BY: 'BLR',
  CN: 'CHN',
  JP: 'JPN',
  NL: 'NED',
  MC: 'MON',
  QA: 'QAT',
  CH: 'SUI',
  CA: 'CAN',
  AR: 'ARG',
  BR: 'BRA',
  AT: 'AUT',
  BE: 'BEL',
  BG: 'BUL',
  HR: 'CRO',
  DK: 'DEN',
  HU: 'HUN',
  PT: 'POR',
  RO: 'ROU',
  SE: 'SWE',
  UA: 'UKR',
  CL: 'CHI',
  CO: 'COL',
};

const TABS: Array<{ id: ViewMode; label: string }> = [
  { id: 'barras', label: 'Barras' },
  { id: 'anillos', label: 'Anillos' },
  { id: 'curva', label: 'Curva' },
];

const SEVERITY_WEIGHT: Record<MedicalSeverity, number> = {
  GRAVE: 100,
  ALERTA: 55,
  LEVE: 25,
};
const LAMBDA = 0.08;
const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.44;
const SEGMENT_COUNT = 38;

function fmtEs(value: number, decimals: number): string {
  return value.toFixed(decimals).replace('.', ',');
}

function toIocCode(code?: string): string {
  if (!code) return '---';
  const upper = code.trim().toUpperCase();
  return ISO2_TO_IOC[upper] ?? upper;
}

function FactorIcon({ id, color, size = 14 }: { id: FactorId; color: string; size?: number }) {
  if (id === 'recencia') {
    return <Clock size={size} strokeWidth={2} color={color} aria-hidden="true" />;
  }
  if (id === 'carga') {
    return <BarChart2 size={size} strokeWidth={2.2} color={color} aria-hidden="true" />;
  }
  if (id === 'recurrencia') {
    return <Repeat size={size} strokeWidth={2} color={color} aria-hidden="true" />;
  }
  return <Undo2 size={size} strokeWidth={2} color={color} aria-hidden="true" />;
}

/** Exact 4-stripe diagonal RACQUET mark */
function RacquetBrandMark() {
  return (
    <span className={styles.brandMark}>
      <svg width="26" height="16" viewBox="0 0 36 22" fill="none" aria-hidden="true">
        <path d="M5 20L11 2H15.5L9.5 20H5Z" fill="#FF6800" />
        <path d="M12.5 20L18.5 2H23L17 20H12.5Z" fill="#CBFF00" />
        <path d="M20 20L26 2H30.5L24.5 20H20Z" fill="#00F5B8" />
        <path d="M27.5 20L33.5 2H36L30 20H27.5Z" fill="#008BFF" />
      </svg>
      <span className={styles.brandWord}>racquet</span>
    </span>
  );
}

/** Main circular risk indicator with radial tick ring */
function MainIndexGauge({ score, accent }: { score: number; accent: string }) {
  const size = 146;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 53;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const dashOffset = circumference * (1 - clamped / 100);
  const angleRad = ((clamped / 100) * 360 - 90) * (Math.PI / 180);
  const dotX = cx + radius * Math.cos(angleRad);
  const dotY = cy + radius * Math.sin(angleRad);

  const ticks = useMemo(() => {
    const count = 60;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * 2 * Math.PI - Math.PI / 2;
      const major = i % 5 === 0;
      const r1 = 62;
      const r2 = major ? 69 : 66;
      return {
        x1: cx + r1 * Math.cos(a),
        y1: cy + r1 * Math.sin(a),
        x2: cx + r2 * Math.cos(a),
        y2: cy + r2 * Math.sin(a),
        major,
      };
    });
  }, [cx, cy]);

  return (
    <div className={styles.gaugeWrap}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Índice de riesgo ${clamped} sobre 100`}
      >
        <defs>
          <filter id="rq-main-gauge-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {ticks.map((t, idx) => (
          <line
            key={idx}
            x1={t.x1.toFixed(2)}
            y1={t.y1.toFixed(2)}
            x2={t.x2.toFixed(2)}
            y2={t.y2.toFixed(2)}
            stroke={t.major ? 'rgba(148,163,184,0.38)' : 'rgba(148,163,184,0.18)'}
            strokeWidth={t.major ? 1.25 : 1}
            strokeLinecap="round"
          />
        ))}

        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="#19283e"
          strokeWidth={8}
        />

        {clamped > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={accent}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            filter="url(#rq-main-gauge-glow)"
          />
        )}

        {clamped > 0 && (
          <circle
            cx={dotX}
            cy={dotY}
            r={3.2}
            fill="#ffffff"
            stroke={accent}
            strokeWidth={1.6}
          />
        )}
      </svg>

      <div className={styles.gaugeCenter}>
        <span className={styles.gaugeEyebrow}>ÍNDICE</span>
        <span className={styles.gaugeScore} style={{ color: accent }}>
          {clamped}
        </span>
        <span className={styles.gaugeSub}>sobre 100</span>
      </div>
    </div>
  );
}

/** Exact-size huella + (i) badge matching Índice Riesgo & Días sin Baja cards */
function FingerprintBadge({ active }: { active?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.fpBadge} ${active ? styles.fpBadgeActive : ''}`}
    >
      <Fingerprint size={22} strokeWidth={2.2} />
      <Info size={16} strokeWidth={2.5} />
    </span>
  );
}

/** Individual factor ring for View 02: Anillos */
function FactorRing({
  contribution,
  maxPoints,
  accent,
  size = 108,
}: {
  contribution: number;
  maxPoints: number;
  accent: string;
  size?: number;
}) {
  const compact = size < 108;
  const cx = size / 2;
  const cy = size / 2;
  const radius = compact ? Math.round(size * 0.405) : 44;
  const strokeW = compact ? 7.5 : 8.5;
  const circumference = 2 * Math.PI * radius;
  const ratio = maxPoints > 0 ? Math.max(0, Math.min(1, contribution / maxPoints)) : 0;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className={compact ? styles.ringSvgWrapCompact : styles.ringSvgWrap}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="#1d2b40"
          strokeWidth={strokeW}
        />
        {contribution > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={accent}
            strokeWidth={strokeW}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        )}
      </svg>
      <span
        className={`${styles.ringCenterVal} ${compact ? styles.ringCenterValCompact : ''}`}
        style={{ color: accent }}
      >
        +{fmtEs(contribution, 2)}
      </span>
    </div>
  );
}

/** Dynamic factor curve SVG chart for View 03: Curva */
function FactorCurveChart({ factor }: { factor: FactorData }) {
  const vbW = 440;
  const vbH = 152;
  const padL = 28;
  const padR = 14;
  const padT = 22;
  const padB = 24;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;

  const toX = (xNorm: number) => padL + Math.max(0, Math.min(1, xNorm)) * plotW;
  const toY = (val: number) =>
    padT + plotH - (Math.max(0, Math.min(factor.maxPoints, val)) / factor.maxPoints) * plotH;

  const linePath = factor.curvePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.xNorm).toFixed(2)} ${toY(p.yValue).toFixed(2)}`)
    .join(' ');

  const areaPath =
    factor.curvePoints.length > 0
      ? `${linePath} L ${toX(factor.curvePoints[factor.curvePoints.length - 1].xNorm).toFixed(2)} ${(
          padT + plotH
        ).toFixed(2)} L ${toX(factor.curvePoints[0].xNorm).toFixed(2)} ${(padT + plotH).toFixed(2)} Z`
      : '';

  const curX = toX(factor.currentPoint.xNorm);
  const curY = toY(factor.currentPoint.yValue);
  const baseLineY = padT + plotH;
  const gradId = `rq-curve-grad-${factor.id}`;
  const labelY = Math.max(12, curY - 11);

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className={styles.curveSvg}
      role="img"
      aria-label={`${factor.curveTitle}: ${factor.curveCaption}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={factor.accent} stopOpacity="0.34" />
          <stop offset="100%" stopColor={factor.accent} stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Horizontal gridlines + Y labels */}
      {factor.yTicks.map((yt) => {
        const y = toY(yt.value);
        return (
          <g key={`y-${yt.value}`}>
            <line
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke="rgba(148,163,184,0.14)"
              strokeWidth={1}
            />
            <text
              x={padL - 8}
              y={y + 3.5}
              textAnchor="end"
              fill="#94a3b8"
              fontSize="10"
              fontFamily="Geist Mono, monospace"
            >
              {yt.label}
            </text>
          </g>
        );
      })}

      {/* Area fill */}
      {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

      {/* Curve stroke */}
      <path
        d={linePath}
        fill="none"
        stroke={factor.accent}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Dashed drop guide */}
      <line
        x1={curX}
        y1={curY}
        x2={curX}
        y2={baseLineY}
        stroke={factor.accent}
        strokeWidth={1.3}
        strokeDasharray="3.5 3.5"
        strokeOpacity="0.72"
      />

      {/* Active player data point */}
      <circle cx={curX} cy={curY} r={5} fill="#ffffff" stroke={factor.accent} strokeWidth={2.6} />

      {/* Value label above dot */}
      <text
        x={Math.min(padL + plotW - 18, Math.max(padL + 18, curX))}
        y={labelY}
        textAnchor="middle"
        fill={factor.accent}
        fontSize="11.5"
        fontWeight="700"
        fontFamily="Geist Mono, monospace"
      >
        {fmtEs(factor.currentPoint.yValue, 2)}
      </text>

      {/* X axis ticks */}
      {factor.xTicks.map((xt, idx) => (
        <text
          key={`x-${idx}`}
          x={toX(xt.pos)}
          y={baseLineY + 17}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="10"
          fontFamily="Geist Mono, monospace"
        >
          {xt.label}
        </text>
      ))}
    </svg>
  );
}

function useRiskIndexData(profile: PlayerMedicalProfile) {
  return useMemo(() => {
    const refDate = new Date(`${profile.timelineEndIso}T12:00:00Z`);

    // 1. Recencia exact calculation (matching calculateMedicalRiskIndex verbatim)
    let rawRecency = 0;
    let latestMonthsAgo: number | null = null;
    const zoneCount18m: Record<string, number> = {};
    const recencyTerms: string[] = [];
    const decayEvents: Array<{
      id: string;
      dateLabel: string;
      tournament: string;
      zoneLabel: string;
      severity: MedicalSeverity;
      weight: number;
      monthsAgo: number;
      impact: number;
    }> = [];

    for (const ev of profile.events) {
      const evTime = new Date(
        ev.dateIso.includes('T') ? ev.dateIso : `${ev.dateIso}T00:00:00Z`
      ).getTime();
      const monthsAgo = Math.max(0, (refDate.getTime() - evTime) / MS_PER_MONTH);
      if (latestMonthsAgo === null || monthsAgo < latestMonthsAgo) {
        latestMonthsAgo = monthsAgo;
      }
      const w = SEVERITY_WEIGHT[ev.severity];
      const impact = w * Math.exp(-LAMBDA * monthsAgo);
      rawRecency += impact;
      decayEvents.push({
        id: ev.id,
        dateLabel: ev.dateLabel,
        tournament: ev.tournament,
        zoneLabel: ev.zoneLabel ?? '',
        severity: ev.severity,
        weight: w,
        monthsAgo,
        impact,
      });
      if (recencyTerms.length < 3) {
        recencyTerms.push(`${w}·e^(-0,08·${fmtEs(monthsAgo, 1)})`);
      }
      if (monthsAgo <= 18 && ev.zoneLabel) {
        zoneCount18m[ev.zoneLabel] = (zoneCount18m[ev.zoneLabel] ?? 0) + 1;
      }
    }

    decayEvents.sort((a, b) => b.impact - a.impact);

    const sRecencia = Math.min(100, rawRecency);
    const contribRecencia = sRecencia * 0.4;

    // 2. Carga 30d exact calculation
    const safeHours = Number.isFinite(profile.risk.hoursLast30d)
      ? Math.max(0, profile.risk.hoursLast30d)
      : 0;
    const sCarga = Math.max(0, Math.min(100, ((safeHours - 10) / 14) * 100));
    const contribCarga = sCarga * 0.3;

    // 3. Recurrencia 18m exact calculation
    let maxZoneCount = 0;
    let recurrentZonesCount = 0;
    let topZoneName = '';
    for (const [z, cnt] of Object.entries(zoneCount18m)) {
      if (cnt >= 2) recurrentZonesCount += 1;
      if (cnt > maxZoneCount) {
        maxZoneCount = cnt;
        topZoneName = z;
      }
    }
    const sRecurrencia = maxZoneCount >= 3 ? 100 : maxZoneCount === 2 ? 50 : 0;
    const contribRecurrencia = sRecurrencia * 0.2;

    // 4. Regreso post-baja >= 30d exact calculation
    const matchesBack = profile.risk.matchesSinceLongAbsence;
    const sRegreso =
      matchesBack === null ? 0 : matchesBack < 3 ? 100 : matchesBack <= 5 ? 50 : 0;
    const contribRegreso = sRegreso * 0.1;

    const rawSum = contribRecencia + contribCarga + contribRecurrencia + contribRegreso;
    const displayScore = profile.riskIndexPct;

    // Datum labels strictly from active profile (no invented fallbacks)
    const recenciaDatum =
      profile.events.length === 0
        ? 'Sin eventos'
        : profile.isCurrentlyOut
        ? '0 días'
        : `${profile.daysSinceLastAbsence} días`;

    const cargaDatum = `${fmtEs(safeHours, 1)} h`;
    const recurrenciaDatum = `${recurrentZonesCount} ${
      recurrentZonesCount === 1 ? 'zona' : 'zonas'
    }`;
    const regresoDatum = matchesBack === null ? '0 bajas' : `${matchesBack} part.`;

    // Curve coordinates for each factor
    const recencyCurvePts = Array.from({ length: 25 }, (_, i) => {
      const m = i * 2;
      const baseWeight =
        profile.events.length > 0
          ? Math.min(100, rawRecency * Math.exp(LAMBDA * (latestMonthsAgo ?? 0)))
          : 100;
      const val = Math.min(100, baseWeight * Math.exp(-LAMBDA * m)) * 0.4;
      return { xNorm: m / 48, yValue: val };
    });

    const cargaMaxX = 32;
    const cargaCurvePts = [
      { xNorm: 0, yValue: 0 },
      { xNorm: 10 / cargaMaxX, yValue: 0 },
      { xNorm: 24 / cargaMaxX, yValue: 30 },
      { xNorm: 1, yValue: 30 },
    ];
    const cargaXNorm = Math.min(1, safeHours / cargaMaxX);
    const cargaXTicks = [
      { pos: 0, label: '0h' },
      { pos: 10 / cargaMaxX, label: '10h' },
      {
        pos: cargaXNorm > 0.36 && cargaXNorm < 0.69 ? cargaXNorm : 18 / cargaMaxX,
        label:
          cargaXNorm > 0.36 && cargaXNorm < 0.69 ? `${Math.round(safeHours)}h` : '18h',
      },
      { pos: 24 / cargaMaxX, label: '24h' },
      { pos: 1, label: '32h' },
    ];

    const recurrenciaCurvePts = [
      { xNorm: 0, yValue: 0 },
      { xNorm: 0.25, yValue: 0 },
      { xNorm: 0.25, yValue: 0 },
      { xNorm: 0.5, yValue: 10 },
      { xNorm: 0.75, yValue: 20 },
      { xNorm: 1, yValue: 20 },
    ];

    const regresoCurvePts = [
      { xNorm: 0, yValue: 10 },
      { xNorm: 2 / 6, yValue: 10 },
      { xNorm: 3 / 6, yValue: 5 },
      { xNorm: 5 / 6, yValue: 5 },
      { xNorm: 1, yValue: 0 },
    ];

    const moreEvents = Math.max(0, profile.events.length - 3);
    const factors: FactorData[] = [
      {
        id: 'recencia',
        label: 'Recencia',
        weightPct: 40,
        maxPoints: 40,
        score100: sRecencia,
        contribution: contribRecencia,
        datumText: recenciaDatum,
        accent: '#38BDF8',
        bgTint: 'rgba(56, 189, 248, 0.08)',
        borderActive: 'rgba(56, 189, 248, 0.72)',
        glow: '0 0 18px rgba(56, 189, 248, 0.14)',
        description:
          'Mide qué tan recientes son las lesiones, bajas y retiros propios. Cuanto más reciente es un episodio, más pesa; con los meses decae de forma exponencial (λ = 0,08).',
        formulaExpr:
          profile.events.length === 0
            ? '0 eventos propios ⇒ S = 0,0 · 0,40 = +0,00'
            : `min(100, ${recencyTerms.join(' + ')}${
                moreEvents > 0 ? ` + ${moreEvents} más` : ''
              }) = ${fmtEs(sRecencia, 1)} · 0,40 = +${fmtEs(contribRecencia, 2)}`,
        curveTitle: 'Aporte de recencia · decaimiento exponencial · puntos',
        curveCaption:
          profile.events.length === 0
            ? `Sin eventos registrados · ${fmtEs(contribRecencia, 2)} de 40 puntos posibles`
            : `${recenciaDatum} sin baja · ${fmtEs(contribRecencia, 2)} de 40 puntos posibles`,
        xTicks: [
          { pos: 0, label: '0m' },
          { pos: 12 / 48, label: '12m' },
          { pos: 24 / 48, label: '24m' },
          { pos: 36 / 48, label: '36m' },
          { pos: 1, label: '48m' },
        ],
        yTicks: [
          { value: 0, label: '0' },
          { value: 20, label: '20' },
          { value: 40, label: '40' },
        ],
        curvePoints: recencyCurvePts,
        currentPoint: {
          xNorm: Math.min(1, (latestMonthsAgo ?? 48) / 48),
          yValue: contribRecencia,
        },
      },
      {
        id: 'carga',
        label: 'Carga · 30 días',
        weightPct: 30,
        maxPoints: 30,
        score100: sCarga,
        contribution: contribCarga,
        datumText: cargaDatum,
        accent: '#F5B700',
        bgTint: 'rgba(245, 183, 0, 0.08)',
        borderActive: 'rgba(245, 183, 0, 0.78)',
        glow: '0 0 18px rgba(245, 183, 0, 0.14)',
        description:
          'Mide la fatiga acumulada por horas en cancha en los últimos 30 días. Hasta 10 h suma 0 pts; luego sube en línea recta y se satura desde las 24 h (máx. 30 pts).',
        formulaExpr: `clamp(0, 100, (${fmtEs(safeHours, 1)} − 10) / 14 · 100) = ${fmtEs(
          sCarga,
          1
        )} · 0,30 = +${fmtEs(contribCarga, 2)}`,
        curveTitle: 'Aporte de carga · 30 días · puntos',
        curveCaption: `${cargaDatum} · ${fmtEs(contribCarga, 2)} de 30 puntos posibles`,
        xTicks: cargaXTicks,
        yTicks: [
          { value: 0, label: '0' },
          { value: 15, label: '15' },
          { value: 30, label: '30' },
        ],
        curvePoints: cargaCurvePts,
        currentPoint: { xNorm: cargaXNorm, yValue: contribCarga },
      },
      {
        id: 'recurrencia',
        label: 'Recurrencia',
        weightPct: 20,
        maxPoints: 20,
        score100: sRecurrencia,
        contribution: contribRecurrencia,
        datumText: recurrenciaDatum,
        accent: '#A78BFA',
        bgTint: 'rgba(167, 139, 250, 0.08)',
        borderActive: 'rgba(167, 139, 250, 0.72)',
        glow: '0 0 18px rgba(167, 139, 250, 0.14)',
        description:
          'Detecta episodios repetidos en la misma zona anatómica en los últimos 18 meses. 0–1 episodio = 0 pts, 2 episodios = 10 pts y 3 o más = 20 pts.',
        formulaExpr: `máx. episodios/zona (18m) = ${maxZoneCount}${
          topZoneName ? ` (${topZoneName})` : ''
        } ⇒ ${sRecurrencia} · 0,20 = +${fmtEs(contribRecurrencia, 2)}`,
        curveTitle: 'Aporte de recurrencia · misma zona (18m) · puntos',
        curveCaption: `${recurrenciaDatum} recurrentes · ${fmtEs(
          contribRecurrencia,
          2
        )} de 20 puntos posibles`,
        xTicks: [
          { pos: 0, label: '0 ep' },
          { pos: 0.25, label: '1 ep' },
          { pos: 0.5, label: '2 ep' },
          { pos: 0.75, label: '3 ep' },
          { pos: 1, label: '4+ ep' },
        ],
        yTicks: [
          { value: 0, label: '0' },
          { value: 10, label: '10' },
          { value: 20, label: '20' },
        ],
        curvePoints: recurrenciaCurvePts,
        currentPoint: {
          xNorm: Math.min(1, maxZoneCount / 4),
          yValue: contribRecurrencia,
        },
      },
      {
        id: 'regreso',
        label: 'Regreso',
        weightPct: 10,
        maxPoints: 10,
        score100: sRegreso,
        contribution: contribRegreso,
        datumText: regresoDatum,
        accent: '#34D399',
        bgTint: 'rgba(52, 211, 153, 0.08)',
        borderActive: 'rgba(52, 211, 153, 0.72)',
        glow: '0 0 18px rgba(52, 211, 153, 0.14)',
        description:
          'Evalúa la falta de ritmo competitivo al volver de una baja de 30 días o más. 0–2 partidos = 10 pts, 3–5 partidos = 5 pts y más de 5 partidos = 0 pts.',
        formulaExpr:
          matchesBack === null
            ? 'sin baja ≥30d reciente ⇒ 0 · 0,10 = +0,00'
            : `${matchesBack} part. post-baja ≥30d ⇒ ${sRegreso} · 0,10 = +${fmtEs(
                contribRegreso,
                2
              )}`,
        curveTitle: 'Aporte de regreso · partidos post-baja ≥30d · puntos',
        curveCaption:
          matchesBack === null
            ? `Sin baja ≥30d reciente · ${fmtEs(contribRegreso, 2)} de 10 puntos posibles`
            : `${matchesBack} partidos desde el alta · ${fmtEs(
                contribRegreso,
                2
              )} de 10 puntos posibles`,
        xTicks: [
          { pos: 0, label: '0p' },
          { pos: 2 / 6, label: '2p' },
          { pos: 3 / 6, label: '3p' },
          { pos: 5 / 6, label: '5p' },
          { pos: 1, label: '6p+' },
        ],
        yTicks: [
          { value: 0, label: '0' },
          { value: 5, label: '5' },
          { value: 10, label: '10' },
        ],
        curvePoints: regresoCurvePts,
        currentPoint: {
          xNorm: matchesBack === null ? 1 : Math.min(1, matchesBack / 6),
          yValue: contribRegreso,
        },
      },
    ];

    const dominant = [...factors].sort((a, b) => b.contribution - a.contribution)[0];
    const mainAccent =
      profile.clinicalStatus === 'ALTO RIESGO'
        ? '#FF4D4D'
        : profile.clinicalStatus === 'PRECAUCIÓN'
        ? '#F5B700'
        : '#00E699';

    return {
      factors,
      rawSum,
      displayScore,
      dominantId: dominant.id,
      mainAccent,
      decayEvents,
      rawRecency,
      hoursLast30d: safeHours,
      maxZoneCount,
      topZoneName,
      matchesBack,
    };
  }, [profile]);
}

function shortFactorLabel(f: FactorData): string {
  return f.id === 'carga' ? 'Carga 30d' : f.label;
}

function RiskViewsContent({
  factors,
  activeFactor,
  view,
  onSelectFactor,
  fluid,
}: {
  factors: FactorData[];
  activeFactor: FactorData;
  view: ViewMode;
  onSelectFactor: (id: FactorId) => void;
  fluid?: boolean;
}) {
  return (
    <section
      className={fluid ? styles.dataAreaFluid : styles.dataArea}
      role="tabpanel"
      aria-label={
        view === 'barras'
          ? 'Barras comparativas'
          : view === 'anillos'
          ? 'Anillos de aporte'
          : 'Curva del factor'
      }
    >
      {view === 'barras' && (
        <>
          <div
            className={`${styles.barsHeader} ${fluid ? styles.barsHeaderFluid : ''}`}
            aria-hidden="true"
          >
            <span>Factor</span>
            <span>Dato</span>
            <span>Peso</span>
            <span>Puntuación sobre 100</span>
            <span className={styles.barsHeaderRight}>Aporte</span>
            {fluid && <span />}
          </div>
          <div className={fluid ? styles.barsListFluid : styles.barsList}>
            {factors.map((f) => {
              const isSelected = f.id === activeFactor.id;
              const litCount =
                f.score100 <= 0
                  ? 0
                  : Math.max(1, Math.round((f.score100 / 100) * SEGMENT_COUNT));
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFactor(f.id)}
                  aria-pressed={isSelected}
                  title={
                    fluid
                      ? `Tocá para desplegar el cálculo matemático de ${f.label}`
                      : undefined
                  }
                  className={`${styles.barRow} ${fluid ? styles.barsRowFluid : ''}`}
                  style={
                    isSelected
                      ? {
                          borderColor: f.borderActive,
                          background: f.bgTint,
                          boxShadow: f.glow,
                        }
                      : undefined
                  }
                >
                  <span className={styles.factorIdentity}>
                    <span className={styles.factorIcon}>
                      <FactorIcon id={f.id} color={f.accent} size={15} />
                    </span>
                    <span className={styles.factorName}>{f.label}</span>
                  </span>

                  <span className={styles.factorDatum}>{f.datumText}</span>

                  <span className={styles.factorWeight}>{f.weightPct}%</span>

                  <span className={styles.segmentsTrack} aria-hidden="true">
                    {Array.from({ length: SEGMENT_COUNT }, (_, sIdx) => (
                      <span
                        key={sIdx}
                        className={styles.segment}
                        style={
                          sIdx < litCount ? { backgroundColor: f.accent } : undefined
                        }
                      />
                    ))}
                  </span>

                  <span className={styles.factorContribution} style={{ color: f.accent }}>
                    +{fmtEs(f.contribution, 2)}
                  </span>

                  {fluid && (
                    <span className={styles.fpCellEnd}>
                      <FingerprintBadge />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      {view === 'anillos' && (
        <div className={`${styles.ringsGrid} ${fluid ? styles.ringsGridFluid : ''}`}>
          {factors.map((f) => {
            const isSelected = f.id === activeFactor.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFactor(f.id)}
                aria-pressed={isSelected}
                aria-label={
                  fluid
                    ? `${f.label}: +${fmtEs(f.contribution, 2)}. Tocá para ver el cálculo matemático`
                    : undefined
                }
                title={
                  fluid
                    ? `Tocá para desplegar el cálculo matemático de ${f.label}`
                    : undefined
                }
                className={`${styles.ringCard} ${fluid ? styles.ringCardFluid : ''}`}
                style={
                  isSelected
                    ? {
                        borderColor: f.borderActive,
                        background: f.bgTint,
                        boxShadow: f.glow,
                      }
                    : undefined
                }
              >
                {fluid ? (
                  <span className={styles.ringCardTopBar}>
                    <span className={styles.ringCardTitleCompact}>
                      <FactorIcon id={f.id} color={f.accent} size={13} />
                      <span>{shortFactorLabel(f)}</span>
                    </span>
                    <FingerprintBadge />
                  </span>
                ) : (
                  <span className={styles.ringCardHeader}>
                    <FactorIcon id={f.id} color={f.accent} size={14} />
                    <span>{f.label}</span>
                  </span>
                )}

                <FactorRing
                  contribution={f.contribution}
                  maxPoints={f.maxPoints}
                  accent={f.accent}
                  size={fluid ? 96 : 108}
                />

                <div className={`${styles.ringFooter} ${fluid ? styles.ringFooterCompact : ''}`}>
                  <span className={styles.ringDatum}>{f.datumText}</span>
                  <span className={styles.ringMax}>Aporte máx. {f.maxPoints} pts</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {view === 'curva' && (
        <div className={`${styles.curveLayout} ${fluid ? styles.curveLayoutFluid : ''}`}>
          {fluid ? (
            <button
              type="button"
              onClick={() => onSelectFactor(activeFactor.id)}
              title={`Tocá el gráfico para desplegar el cálculo matemático de ${activeFactor.label}`}
              className={styles.curvePanelFluidBtn}
            >
              <div className={styles.curvePanelTopRow}>
                <span className={styles.curveTitle}>{activeFactor.curveTitle}</span>
                <FingerprintBadge active />
              </div>
              <div className={styles.curveSvgBox}>
                <FactorCurveChart factor={activeFactor} />
              </div>
              <div className={styles.curveCaption}>{activeFactor.curveCaption}</div>
            </button>
          ) : (
            <div className={styles.curvePanel}>
              <div className={styles.curveTitle}>{activeFactor.curveTitle}</div>
              <div className={styles.curveSvgBox}>
                <FactorCurveChart factor={activeFactor} />
              </div>
              <div className={styles.curveCaption}>{activeFactor.curveCaption}</div>
            </div>
          )}

          <div
            className={`${styles.curveSideList} ${fluid ? styles.curveSideListFluid : ''}`}
          >
            {factors.map((f) => {
              const isSelected = f.id === activeFactor.id;
              return fluid ? (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFactor(f.id)}
                  aria-pressed={isSelected}
                  title={`Tocá para desplegar el cálculo matemático de ${f.label}`}
                  className={styles.curveSideItemFluid}
                  style={
                    isSelected
                      ? {
                          borderColor: f.borderActive,
                          background: f.bgTint,
                          boxShadow: f.glow,
                        }
                      : undefined
                  }
                >
                  <div className={styles.curveSideInfoCol}>
                    <span className={styles.curveSideTitle}>
                      <FactorIcon id={f.id} color={f.accent} size={13} />
                      <span>{f.label}</span>
                    </span>
                    <div className={styles.curveSideMetaRow}>
                      <span className={styles.curveSideSub}>
                        {f.datumText} · {f.weightPct}%
                      </span>
                      <span
                        className={styles.curveSideContrib}
                        style={{ color: f.accent }}
                      >
                        +{fmtEs(f.contribution, 2)}
                      </span>
                    </div>
                  </div>
                  <FingerprintBadge active={isSelected} />
                </button>
              ) : (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFactor(f.id)}
                  aria-pressed={isSelected}
                  className={styles.curveSideItem}
                  style={
                    isSelected
                      ? {
                          borderColor: f.borderActive,
                          background: f.bgTint,
                          boxShadow: f.glow,
                        }
                      : undefined
                  }
                >
                  <div className={styles.curveSideTop}>
                    <span className={styles.curveSideTitle}>
                      <FactorIcon id={f.id} color={f.accent} size={13} />
                      <span>{f.label}</span>
                    </span>
                    <span
                      className={styles.curveSideContrib}
                      style={{ color: f.accent }}
                    >
                      +{fmtEs(f.contribution, 2)}
                    </span>
                  </div>
                  <div className={styles.curveSideSub}>
                    {f.datumText} · Peso {f.weightPct}%
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/** Compact mathematical curve SVG used inside calculation views */
function MiniMathPlot({
  factor,
  decayEvents,
  expanded,
}: {
  factor: FactorData;
  decayEvents?: Array<{
    id: string;
    weight: number;
    monthsAgo: number;
    impact: number;
  }>;
  expanded?: boolean;
}) {
  const vbW = expanded ? 460 : 310;
  const vbH = expanded ? 114 : 88;
  const padL = 28;
  const padR = 14;
  const padT = expanded ? 14 : 12;
  const padB = expanded ? 19 : 18;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;
  const baseLineY = padT + plotH;

  const toX = (xNorm: number) => padL + Math.max(0, Math.min(1, xNorm)) * plotW;
  const toY = (val: number) =>
    padT + plotH - (Math.max(0, Math.min(factor.maxPoints, val)) / factor.maxPoints) * plotH;

  // For Recencia, plot the theoretical max-severity decay curve (100 * e^(-0.08*m) * 0.40) and plot real events
  const curvePts =
    factor.id === 'recencia'
      ? Array.from({ length: 25 }, (_, i) => {
          const m = i * 2;
          return { xNorm: m / 48, yValue: 100 * Math.exp(-LAMBDA * m) * 0.4 };
        })
      : factor.curvePoints;

  const linePath = curvePts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.xNorm).toFixed(1)} ${toY(p.yValue).toFixed(1)}`)
    .join(' ');

  const areaPath =
    curvePts.length > 0
      ? `${linePath} L ${toX(curvePts[curvePts.length - 1].xNorm).toFixed(1)} ${baseLineY.toFixed(
          1
        )} L ${toX(curvePts[0].xNorm).toFixed(1)} ${baseLineY.toFixed(1)} Z`
      : '';

  const curX = toX(factor.currentPoint.xNorm);
  const curY = toY(factor.currentPoint.yValue);
  const gradId = `rq-mini-grad-${expanded ? 'exp-' : ''}${factor.id}`;

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className={expanded ? styles.expandedPlotSvg : styles.miniPlotSvg}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={factor.accent} stopOpacity="0.32" />
          <stop offset="100%" stopColor={factor.accent} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {factor.yTicks.map((yt) => {
        const y = toY(yt.value);
        return (
          <g key={`my-${yt.value}`}>
            <line
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke="rgba(148,163,184,0.14)"
              strokeWidth={1}
            />
            <text
              x={padL - 5}
              y={y + 3}
              textAnchor="end"
              fill="#94a3b8"
              fontSize="8.5"
              fontFamily="Geist Mono, monospace"
            >
              {yt.label}
            </text>
          </g>
        );
      })}

      {/* Highlight threshold bands for Carga */}
      {factor.id === 'carga' && (
        <rect
          x={toX(24 / 32)}
          y={padT}
          width={plotW - (toX(24 / 32) - padL)}
          height={plotH}
          fill="rgba(255,77,77,0.10)"
        />
      )}

      {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
      <path
        d={linePath}
        fill="none"
        stroke={factor.accent}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* For Recencia, plot individual real injury points on their decay curve */}
      {factor.id === 'recencia' &&
        decayEvents?.slice(0, 5).map((ev) => {
          if (ev.monthsAgo > 48) return null;
          const ex = toX(ev.monthsAgo / 48);
          const ey = toY(Math.min(40, ev.impact * 0.4));
          return (
            <circle
              key={ev.id}
              cx={ex}
              cy={ey}
              r={3}
              fill="#ffffff"
              stroke={factor.accent}
              strokeWidth={1.6}
            />
          );
        })}

      {/* Active result marker (skip single dot on Recencia when multiple individual dots plotted) */}
      {(factor.id !== 'recencia' || !decayEvents || decayEvents.length === 0) && (
        <>
          <line
            x1={curX}
            y1={curY}
            x2={curX}
            y2={baseLineY}
            stroke={factor.accent}
            strokeWidth={1.2}
            strokeDasharray="3 3"
            strokeOpacity="0.8"
          />
          <circle
            cx={curX}
            cy={curY}
            r={4}
            fill="#ffffff"
            stroke={factor.accent}
            strokeWidth={2}
          />
          <text
            x={Math.min(padL + plotW - 14, Math.max(padL + 14, curX))}
            y={Math.max(9, curY - 7)}
            textAnchor="middle"
            fill={factor.accent}
            fontSize="8.5"
            fontWeight="700"
            fontFamily="Geist Mono, monospace"
          >
            +{fmtEs(factor.currentPoint.yValue, 2)}
          </text>
        </>
      )}

      {factor.xTicks.map((xt, idx) => (
        <text
          key={`mx-${idx}`}
          x={toX(xt.pos)}
          y={baseLineY + 12}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="8.5"
          fontFamily="Geist Mono, monospace"
        >
          {xt.label}
        </text>
      ))}
    </svg>
  );
}

/** Full right-column mathematical workbench covering panels 02 + 03 when Ver cálculo is clicked */
export const RiskCalculationFullView: React.FC<{
  profile: PlayerMedicalProfile;
  playerName: string;
  onClose: () => void;
}> = ({ profile, playerName, onClose }) => {
  const computed = useRiskIndexData(profile);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className={styles.fullCalcRoot}>
      {/* Top header with Ocultar cálculo button right at the TOP */}
      <div className={styles.fullCalcHeader}>
        <div className={styles.fullCalcTitleGroup}>
          <h3 className={styles.fullCalcTitle}>
            Cálculo Matemático · {playerName}
          </h3>
          <span
            className={styles.embeddedScorePill}
            style={{ color: computed.mainAccent, borderColor: `${computed.mainAccent}66` }}
          >
            {computed.displayScore}/100 · {profile.clinicalStatus}
          </span>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          className={styles.hideCalcTopBtn}
        >
          <ChevronUp size={15} />
          <span>Ocultar cálculo</span>
        </button>
      </div>

      {/* Master Formula + Stacked Waterfall Bar (0..100 with 25 & 55 thresholds) */}
      <div className={styles.waterfallBox}>
        <div className={styles.waterfallFormulaRow}>
          <span className={styles.waterfallEquation}>
            IR = clamp(0, 100, 0,40·S_rec + 0,30·S_car + 0,20·S_recu + 0,10·S_reg)
          </span>
          <span className={styles.waterfallSum}>
            {fmtEs(computed.factors[0].contribution, 2)} +{' '}
            {fmtEs(computed.factors[1].contribution, 2)} +{' '}
            {fmtEs(computed.factors[2].contribution, 2)} +{' '}
            {fmtEs(computed.factors[3].contribution, 2)} = {fmtEs(computed.rawSum, 2)} →{' '}
            <span style={{ color: computed.mainAccent }}>{computed.displayScore}/100</span>
          </span>
        </div>

        <div className={styles.waterfallTrackWrap}>
          <div className={styles.waterfallTrack}>
            {computed.factors.map((f) => (
              <div
                key={`wf-${f.id}`}
                className={styles.waterfallSegment}
                style={{
                  width: `${Math.max(0, Math.min(100, f.contribution))}%`,
                  backgroundColor: f.accent,
                }}
                title={`${f.label}: +${fmtEs(f.contribution, 2)} pts`}
              />
            ))}
          </div>
          <span className={styles.waterfallTick} style={{ left: '25%' }} />
          <span className={styles.waterfallTickLabel} style={{ left: '25%' }}>
            25 Prec.
          </span>
          <span className={styles.waterfallTick} style={{ left: '55%' }} />
          <span className={styles.waterfallTickLabel} style={{ left: '55%' }}>
            55 Alto
          </span>
          <span className={styles.waterfallTickLabel} style={{ left: '0%', transform: 'none' }}>
            0
          </span>
          <span
            className={styles.waterfallTickLabel}
            style={{ left: '100%', transform: 'translateX(-100%)' }}
          >
            100
          </span>
        </div>

        <div className={styles.waterfallLegend}>
          {computed.factors.map((f) => (
            <span key={`leg-${f.id}`} className={styles.waterfallLegendItem}>
              <span
                className={styles.waterfallDot}
                style={{ backgroundColor: f.accent }}
              />
              <span>
                {f.label}: +{fmtEs(f.contribution, 2)}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* 2x2 Real Mathematical Curves & Substituted Equations */}
      <div className={styles.fullCalcScroll}>
        <div className={styles.fullCalcGrid}>
          {computed.factors.map((f) => (
            <div key={`full-${f.id}`} className={styles.fullCalcCard}>
              <div className={styles.fullCalcCardHead}>
                <span className={styles.fullCalcCardTitle}>
                  <FactorIcon id={f.id} color={f.accent} size={13} />
                  <span>
                    {f.label} · {f.weightPct}%
                  </span>
                </span>
                <span className={styles.fullCalcCardScore} style={{ color: f.accent }}>
                  S={fmtEs(f.score100, 1)} → +{fmtEs(f.contribution, 2)}
                </span>
              </div>

              <div className={styles.miniPlotBox}>
                <MiniMathPlot factor={f} decayEvents={computed.decayEvents} />
              </div>

              {f.id === 'recencia' && computed.decayEvents.length > 0 && (
                <div className={styles.eventMiniList}>
                  {computed.decayEvents.slice(0, 2).map((ev) => (
                    <div key={`ev-${ev.id}`} className={styles.eventMiniRow}>
                      <span>
                        {ev.dateLabel} · {ev.severity} ({ev.weight}) · {fmtEs(ev.monthsAgo, 1)}m
                      </span>
                      <span style={{ color: f.accent }}>
                        {fmtEs(ev.impact, 1)} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className={styles.fullCalcExpr}>{f.formulaExpr}</div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.fullCalcFooter}>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={13} strokeWidth={2} color="#94a3b8" aria-hidden="true" />
          Indicador matemático sobre eventos propios (rivales = 0%). Sin valoración médica.
        </span>
      </div>
    </div>
  );
};

/** Large, uncluttered mathematical curve SVG — point details appear ONLY when tapped */
function FullMathPlot({
  factor,
  decayEvents,
  selectedPointId,
  onSelectPoint,
  extraMeta,
}: {
  factor: FactorData;
  decayEvents?: Array<{
    id: string;
    dateLabel: string;
    tournament: string;
    zoneLabel: string;
    severity: MedicalSeverity;
    weight: number;
    monthsAgo: number;
    impact: number;
  }>;
  selectedPointId: string | null;
  onSelectPoint: (id: string | null) => void;
  extraMeta: {
    hoursLast30d: number;
    maxZoneCount: number;
    topZoneName: string;
    matchesBack: number | null;
  };
}) {
  const vbW = 560;
  const vbH = 224;
  const padL = 42;
  const padR = 22;
  const padT = 24;
  const padB = 38;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;
  const baseLineY = padT + plotH;

  const toX = (xNorm: number) => padL + Math.max(0, Math.min(1, xNorm)) * plotW;
  const toY = (val: number) =>
    padT + plotH - (Math.max(0, Math.min(factor.maxPoints, val)) / factor.maxPoints) * plotH;

  const curvePts =
    factor.id === 'recencia'
      ? Array.from({ length: 49 }, (_, i) => {
          const m = i;
          return { xNorm: m / 48, yValue: 100 * Math.exp(-LAMBDA * m) * 0.4 };
        })
      : factor.curvePoints;

  const linePath = curvePts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.xNorm).toFixed(1)} ${toY(p.yValue).toFixed(1)}`)
    .join(' ');

  const areaPath =
    curvePts.length > 0
      ? `${linePath} L ${toX(curvePts[curvePts.length - 1].xNorm).toFixed(1)} ${baseLineY.toFixed(
          1
        )} L ${toX(curvePts[0].xNorm).toFixed(1)} ${baseLineY.toFixed(1)} Z`
      : '';

  const curX = toX(factor.currentPoint.xNorm);
  const curY = toY(factor.currentPoint.yValue);
  const gradId = `rq-full-plot-grad-${factor.id}`;
  const xAxisTitle =
    factor.id === 'recencia'
      ? 'Meses transcurridos desde el evento (λ = 0,08 / mes)'
      : factor.id === 'carga'
      ? 'Horas en cancha últimos 30 días (≤10h sano · ≥24h saturación)'
      : factor.id === 'recurrencia'
      ? 'Episodios repetidos en la misma zona anatómica (18 meses)'
      : 'Partidos disputados tras una baja ≥ 30 días';

  const renderCallout = (
    cx: number,
    cy: number,
    line1: string,
    line2: string
  ) => {
    const boxW = Math.max(150, Math.min(228, Math.max(line1.length, line2.length) * 6.1 + 18));
    const boxH = 40;
    const bx = Math.min(vbW - 10 - boxW, Math.max(padL, cx - boxW / 2));
    const showAbove = cy - boxH - 12 >= 4;
    const by = showAbove ? cy - boxH - 12 : Math.min(baseLineY - boxH - 4, cy + 12);

    return (
      <g
        style={{ pointerEvents: 'auto', cursor: 'pointer' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPoint(null);
        }}
      >
        <rect
          x={bx}
          y={by}
          width={boxW}
          height={boxH}
          rx={7}
          fill="#060c19"
          fillOpacity="0.96"
          stroke={factor.accent}
          strokeWidth={1.3}
        />
        <text
          x={bx + 9}
          y={by + 16}
          fill="#f8fafc"
          fontSize="10"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {line1.length > 34 ? `${line1.slice(0, 33)}…` : line1}
        </text>
        <text
          x={bx + 9}
          y={by + 31}
          fill={factor.accent}
          fontSize="9.5"
          fontWeight="700"
          fontFamily="Geist Mono, monospace"
        >
          {line2}
        </text>
      </g>
    );
  };

  const hasRecencyDots = factor.id === 'recencia' && decayEvents && decayEvents.length > 0;
  const activeSelectedEv = hasRecencyDots
    ? decayEvents.find((ev) => ev.id === selectedPointId && ev.monthsAgo <= 48) ?? null
    : null;

  return (
    <svg viewBox={`0 0 ${vbW} ${vbH}`} className={styles.fullFactorSvg} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={factor.accent} stopOpacity="0.34" />
          <stop offset="100%" stopColor={factor.accent} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Horizontal gridlines + Y ticks */}
      {factor.yTicks.map((yt) => {
        const y = toY(yt.value);
        return (
          <g key={`fy-${yt.value}`}>
            <line
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke="rgba(148,163,184,0.16)"
              strokeDasharray={yt.value === 0 ? undefined : '4 4'}
              strokeWidth={1}
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fill="#94a3b8"
              fontSize="10.5"
              fontFamily="Geist Mono, monospace"
            >
              {yt.label}
            </text>
          </g>
        );
      })}

      {/* Vertical gridlines */}
      {factor.xTicks.map((xt, idx) => {
        const x = toX(xt.pos);
        return (
          <line
            key={`fvg-${idx}`}
            x1={x}
            y1={padT}
            x2={x}
            y2={baseLineY}
            stroke="rgba(148,163,184,0.08)"
            strokeWidth={1}
          />
        );
      })}

      {/* Carga saturation band (>=24h) */}
      {factor.id === 'carga' && (
        <g>
          <rect
            x={toX(24 / 32)}
            y={padT}
            width={plotW - (toX(24 / 32) - padL)}
            height={plotH}
            fill="rgba(255,77,77,0.12)"
          />
          <text
            x={toX(28 / 32)}
            y={padT + 14}
            textAnchor="middle"
            fill="#FF8585"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="Geist Mono, monospace"
          >
            SATURACIÓN
          </text>
        </g>
      )}

      {/* Area & main mathematical curve */}
      {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
      <path
        d={linePath}
        fill="none"
        stroke={factor.accent}
        strokeWidth={2.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Recencia: clean clickable dots — label appears ONLY when tapped */}
      {hasRecencyDots &&
        decayEvents.slice(0, 6).map((ev) => {
          if (ev.monthsAgo > 48) return null;
          const ex = toX(ev.monthsAgo / 48);
          const ey = toY(Math.min(40, ev.impact * 0.4));
          const isPicked = selectedPointId === ev.id;
          return (
            <g
              key={ev.id}
              style={{ cursor: 'pointer', pointerEvents: 'auto' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPoint(isPicked ? null : ev.id);
              }}
            >
              {isPicked && (
                <>
                  <line
                    x1={ex}
                    y1={ey}
                    x2={ex}
                    y2={baseLineY}
                    stroke={factor.accent}
                    strokeWidth={1.3}
                    strokeDasharray="3 3"
                    strokeOpacity="0.85"
                  />
                  <circle cx={ex} cy={ey} r={11} fill={factor.accent} fillOpacity="0.24" />
                </>
              )}
              {/* Invisible generous tap target */}
              <circle cx={ex} cy={ey} r={15} fill="transparent" />
              <circle
                cx={ex}
                cy={ey}
                r={isPicked ? 6.5 : 5}
                fill="#ffffff"
                stroke={factor.accent}
                strokeWidth={isPicked ? 3 : 2.2}
              />
            </g>
          );
        })}

      {/* Single active point for Carga, Recurrencia, Regreso (or Recencia with 0 events) */}
      {!hasRecencyDots && (
        <g
          style={{ cursor: 'pointer', pointerEvents: 'auto' }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPoint(selectedPointId === 'current' ? null : 'current');
          }}
        >
          <line
            x1={curX}
            y1={curY}
            x2={curX}
            y2={baseLineY}
            stroke={factor.accent}
            strokeWidth={selectedPointId === 'current' ? 1.8 : 1.3}
            strokeDasharray="4 4"
            strokeOpacity={selectedPointId === 'current' ? 0.95 : 0.45}
          />
          <circle
            cx={curX}
            cy={curY}
            r={selectedPointId === 'current' ? 12 : 9}
            fill={factor.accent}
            fillOpacity={selectedPointId === 'current' ? 0.28 : 0.16}
          />
          {/* Generous tap area */}
          <circle cx={curX} cy={curY} r={18} fill="transparent" />
          <circle
            cx={curX}
            cy={curY}
            r={selectedPointId === 'current' ? 6.5 : 5.2}
            fill="#ffffff"
            stroke={factor.accent}
            strokeWidth={selectedPointId === 'current' ? 3 : 2.4}
          />
        </g>
      )}

      {/* On-demand popover rendered on top ONLY when a point is tapped */}
      {activeSelectedEv &&
        renderCallout(
          toX(activeSelectedEv.monthsAgo / 48),
          toY(Math.min(40, activeSelectedEv.impact * 0.4)),
          `${activeSelectedEv.dateLabel} · ${activeSelectedEv.tournament}`,
          `${activeSelectedEv.severity} (${activeSelectedEv.weight}) · ${fmtEs(
            activeSelectedEv.monthsAgo,
            1
          )}m · +${fmtEs(activeSelectedEv.impact * 0.4, 2)} pts`
        )}

      {!hasRecencyDots &&
        selectedPointId === 'current' &&
        renderCallout(
          curX,
          curY,
          factor.id === 'carga'
            ? `${fmtEs(extraMeta.hoursLast30d, 1)} h en los últimos 30 días`
            : factor.id === 'recurrencia'
            ? extraMeta.topZoneName
              ? `${extraMeta.topZoneName} (${extraMeta.maxZoneCount} ep. / 18m)`
              : `Máx. ${extraMeta.maxZoneCount} ep. por zona (18m)`
            : factor.id === 'regreso'
            ? extraMeta.matchesBack === null
              ? 'Sin baja ≥30d reciente'
              : `${extraMeta.matchesBack} partidos post-baja ≥30d`
            : 'Sin eventos propios registrados',
          `S=${fmtEs(factor.score100, 1)} · +${fmtEs(factor.contribution, 2)} / ${factor.maxPoints} pts`
        )}

      {/* X ticks */}
      {factor.xTicks.map((xt, idx) => (
        <text
          key={`fx-${idx}`}
          x={toX(xt.pos)}
          y={baseLineY + 17}
          textAnchor="middle"
          fill="#cbd5e1"
          fontSize="10.5"
          fontFamily="Geist Mono, monospace"
        >
          {xt.label}
        </text>
      ))}

      {/* X axis title */}
      <text
        x={padL + plotW / 2}
        y={vbH - 4}
        textAnchor="middle"
        fill="#64748b"
        fontSize="10"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {xAxisTitle}
      </text>

      {/* Y axis unit */}
      <text
        x={padL - 8}
        y={padT - 8}
        textAnchor="end"
        fill="#64748b"
        fontSize="9.5"
        fontFamily="Geist Mono, monospace"
      >
        pts
      </text>
    </svg>
  );
}

/** Full right-column (514px tall, ZERO SCROLL) single-factor mathematical view covering panels 02 + 03 */
export const RiskFactorFullView: React.FC<{
  profile: PlayerMedicalProfile;
  playerName: string;
  factorId: RiskFactorId;
  onSelectFactor: (id: RiskFactorId) => void;
  onClose: () => void;
}> = ({ profile, playerName, factorId, onSelectFactor, onClose }) => {
  const computed = useRiskIndexData(profile);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPointId(null);
  }, [factorId, playerName]);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeFactor =
    computed.factors.find((f) => f.id === factorId) ?? computed.factors[0];

  return (
    <div className={styles.fullFactorRoot}>
      {/* Top header with Comprimir right at the TOP */}
      <div className={styles.fullCalcHeader}>
        <div className={styles.fullCalcTitleGroup}>
          <h3 className={styles.fullCalcTitle}>
            Cálculo Matemático · {playerName}
          </h3>
          <span
            className={styles.embeddedScorePill}
            style={{ color: computed.mainAccent, borderColor: `${computed.mainAccent}66` }}
          >
            {computed.displayScore}/100 · {profile.clinicalStatus}
          </span>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          className={styles.hideCalcTopBtn}
        >
          <ChevronUp size={15} />
          <span>Comprimir</span>
        </button>
      </div>

      {/* Master Stacked Contribution Bar (clickable segments switch factor directly!) */}
      <div className={styles.waterfallBox}>
        <div className={styles.waterfallFormulaRow}>
          <span className={styles.waterfallEquation}>
            IR = 0,40·Recencia + 0,30·Carga + 0,20·Recurrencia + 0,10·Regreso
          </span>
          <span className={styles.waterfallSum}>
            {fmtEs(computed.factors[0].contribution, 2)} +{' '}
            {fmtEs(computed.factors[1].contribution, 2)} +{' '}
            {fmtEs(computed.factors[2].contribution, 2)} +{' '}
            {fmtEs(computed.factors[3].contribution, 2)} = {fmtEs(computed.rawSum, 2)} →{' '}
            <span style={{ color: computed.mainAccent }}>{computed.displayScore}/100</span>
          </span>
        </div>

        <div className={styles.waterfallTrackWrap}>
          <div className={styles.waterfallTrack}>
            {computed.factors.map((f) => {
              const isActive = f.id === activeFactor.id;
              return (
                <button
                  key={`fwf-${f.id}`}
                  type="button"
                  onClick={() => onSelectFactor(f.id)}
                  title={`${f.label}: +${fmtEs(f.contribution, 2)} pts`}
                  className={styles.waterfallSegmentBtn}
                  style={{
                    width: `${Math.max(0, Math.min(100, f.contribution))}%`,
                    backgroundColor: f.accent,
                    opacity: isActive ? 1 : 0.42,
                  }}
                />
              );
            })}
          </div>
          <span className={styles.waterfallTick} style={{ left: '25%' }} />
          <span className={styles.waterfallTickLabel} style={{ left: '25%' }}>
            25 Prec.
          </span>
          <span className={styles.waterfallTick} style={{ left: '55%' }} />
          <span className={styles.waterfallTickLabel} style={{ left: '55%' }}>
            55 Alto
          </span>
          <span className={styles.waterfallTickLabel} style={{ left: '0%', transform: 'none' }}>
            0
          </span>
          <span
            className={styles.waterfallTickLabel}
            style={{ left: '100%', transform: 'translateX(-100%)' }}
          >
            100
          </span>
        </div>
      </div>

      {/* Main 2-column area (~376px height, ZERO SCROLL) */}
      <div className={styles.fullFactorBody}>
        {/* Left: Huge Clickable Mathematical Graph Card (tap background to compress, tap dots to inspect) */}
        <div
          role="button"
          tabIndex={0}
          onClick={onClose}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClose();
            }
          }}
          title="Tocá el fondo del gráfico para comprimir; tocá un punto para ver su dato"
          aria-label={`Comprimir cálculo matemático de ${activeFactor.label}`}
          className={styles.fullFactorPlotCard}
          style={{
            borderColor: activeFactor.borderActive,
            boxShadow: activeFactor.glow,
          }}
        >
          <div className={styles.fullFactorPlotHead}>
            <div className={styles.fullFactorPlotTitleBlock}>
              <span className={styles.fullFactorPlotTitle}>
                <FactorIcon id={activeFactor.id} color={activeFactor.accent} size={17} />
                <span>
                  {activeFactor.label} · Peso {activeFactor.weightPct}%
                </span>
                <span
                  className={styles.expandedCalcScore}
                  style={{
                    color: activeFactor.accent,
                    borderColor: `${activeFactor.accent}66`,
                  }}
                >
                  S={fmtEs(activeFactor.score100, 1)} → +{fmtEs(activeFactor.contribution, 2)} pts
                </span>
              </span>
              <span className={styles.fullFactorPlotSub}>
                {selectedPointId
                  ? 'Tocá el punto nuevamente para ocultar su detalle'
                  : 'Tocá un punto del gráfico para ver su información'}
              </span>
            </div>

            <span className={styles.expandedHeadRight}>
              <span className={styles.expandedCompressCue}>
                <ChevronUp size={12} />
                <span>Comprimir</span>
              </span>
              <FingerprintBadge active />
            </span>
          </div>

          <div
            className={styles.fullFactorDescBox}
            style={{ borderColor: `${activeFactor.accent}38` }}
          >
            <strong style={{ color: activeFactor.accent }}>
              ¿Qué es {shortFactorLabel(activeFactor)}?
            </strong>{' '}
            {activeFactor.description}
          </div>

          <div className={styles.fullFactorSvgWrap}>
            <FullMathPlot
              factor={activeFactor}
              decayEvents={computed.decayEvents}
              selectedPointId={selectedPointId}
              onSelectPoint={setSelectedPointId}
              extraMeta={{
                hoursLast30d: computed.hoursLast30d,
                maxZoneCount: computed.maxZoneCount,
                topZoneName: computed.topZoneName,
                matchesBack: computed.matchesBack,
              }}
            />
          </div>

          <div className={styles.fullFactorFormulaBox} title={activeFactor.formulaExpr}>
            {activeFactor.formulaExpr}
          </div>
        </div>

        {/* Right: 4 spacious indicator cards with exact-size huella + (i) badges */}
        <div className={styles.fullFactorSideList}>
          {computed.factors.map((f) => {
            const isActive = f.id === activeFactor.id;
            const fillPct = f.maxPoints > 0 ? Math.min(100, (f.contribution / f.maxPoints) * 100) : 0;
            return (
              <button
                key={`ff-sw-${f.id}`}
                type="button"
                onClick={() => (isActive ? onClose() : onSelectFactor(f.id))}
                aria-pressed={isActive}
                title={
                  isActive
                    ? `Tocá para comprimir ${f.label}`
                    : `Tocá para ver el cálculo matemático de ${f.label}`
                }
                className={styles.fullFactorSideCard}
                style={
                  isActive
                    ? {
                        borderColor: f.borderActive,
                        background: f.bgTint,
                        boxShadow: f.glow,
                      }
                    : undefined
                }
              >
                <div className={styles.fullFactorSideTop}>
                  <span className={styles.fullFactorSideName}>
                    <FactorIcon id={f.id} color={f.accent} size={14} />
                    <span>{shortFactorLabel(f)}</span>
                  </span>
                  <FingerprintBadge active={isActive} />
                </div>

                <div className={styles.fullFactorSideScoreRow}>
                  <span className={styles.fullFactorSideVal} style={{ color: f.accent }}>
                    +{fmtEs(f.contribution, 2)}
                  </span>
                  <span className={styles.fullFactorSideMax}>
                    / {f.maxPoints} pts
                  </span>
                </div>

                <div className={styles.fullFactorMiniBar}>
                  <div
                    className={styles.fullFactorMiniBarFill}
                    style={{ width: `${fillPct}%`, backgroundColor: f.accent }}
                  />
                </div>

                <span className={styles.fullFactorSideMeta}>
                  {f.datumText} · Peso {f.weightPct}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** Full-column executive analytical & sports-medicine-context report for the active player */
export const PlayerMedicalReportCard: React.FC<{
  profile: PlayerMedicalProfile;
  playerName: string;
  tour: RapidTour;
  onClose: () => void;
}> = ({ profile, playerName, tour, onClose }) => {
  const computed = useRiskIndexData(profile);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const dominant =
    computed.factors.find((f) => f.id === computed.dominantId) ?? computed.factors[0];
  const primaryZones = profile.nodes
    .slice(0, 2)
    .map((n) => n.zoneLabel.toLowerCase())
    .join(' y ');

  // Analyze real court surfaces strictly from profile.events (ignore off-tour / empty)
  const surfaceAnalysis = useMemo(() => {
    const counts = new Map<string, number>();
    let totalCourtEvents = 0;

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
      totalCourtEvents += 1;
      for (const p of parts) {
        counts.set(p, (counts.get(p) ?? 0) + 1);
      }
    }

    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const top = sorted[0] ?? null;
    // Only highlight surfaces when there is real repeated evidence (>= 2 incidents on the same surface)
    const shouldShow = Boolean(top && top[1] >= 2 && totalCourtEvents >= 2);
    return { sorted, top, totalCourtEvents, shouldShow };
  }, [profile.events]);

  const statusLine =
    profile.clinicalStatus === 'ALTO RIESGO'
      ? {
          directive: 'Monitoreo prioritario',
          subDirective: 'Control estricto de carga',
          color: '#FF4D4D',
          bg: 'rgba(255, 77, 77, 0.14)',
          border: 'rgba(255, 77, 77, 0.5)',
          impactText:
            'exige control estrecho de cargas y ventanas amplias de recuperación entre partidos, evitando picos agudos de exigencia hasta estabilizar el factor dominante.',
        }
      : profile.clinicalStatus === 'PRECAUCIÓN'
      ? {
          directive: 'Gestión activa de carga',
          subDirective: 'Seguimiento preventivo',
          color: '#F5B700',
          bg: 'rgba(245, 183, 0, 0.13)',
          border: 'rgba(245, 183, 0, 0.45)',
          impactText:
            'sugiere seguimiento preventivo y dosificación del volumen competitivo, con atención especial a la respuesta post-esfuerzo y a las zonas anatómicas con mayor carga previa.',
        }
      : {
          directive: 'Continuidad estándar',
          subDirective: 'Calendario habitual',
          color: '#00E699',
          bg: 'rgba(0, 230, 153, 0.12)',
          border: 'rgba(0, 230, 153, 0.42)',
          impactText:
            'respalda una disponibilidad competitiva favorable dentro del calendario habitual, manteniendo protocolos preventivos estándar sin señales de sobrecarga crítica.',
        };

  const partsList: string[] = [];
  if (profile.retirosCount > 0) {
    partsList.push(
      `${profile.retirosCount} retiro${profile.retirosCount === 1 ? '' : 's'}`
    );
  }
  if (profile.bajasCount > 0) {
    partsList.push(
      `${profile.bajasCount} baja${profile.bajasCount === 1 ? '' : 's'} oficial${
        profile.bajasCount === 1 ? '' : 'es'
      }`
    );
  }
  if (profile.molestiasCount > 0) {
    partsList.push(
      `${profile.molestiasCount} episodio${profile.molestiasCount === 1 ? '' : 's'} menor${
        profile.molestiasCount === 1 ? '' : 'es'
      }`
    );
  }

  const paragraph1 =
    profile.ownCount === 0
      ? `Durante el período 2022–2026 (${tour}), ${playerName} no registra retiros, bajas oficiales ni episodios menores documentados. ${
          profile.longestStreakDays > 0
            ? `Sostiene una racha limpia de ${profile.daysSinceLastAbsence} días consecutivos sin baja física.`
            : 'El perfil exhibe un historial limpio dentro de la muestra analizada.'
        }`
      : `Entre 2022 y 2026 (${tour}), ${playerName} acumula ${profile.ownCount} incidente${
          profile.ownCount === 1 ? '' : 's'
        } registrado${profile.ownCount === 1 ? '' : 's'}${
          partsList.length > 0 ? ` (${partsList.join(', ')})` : ''
        }. ${
          profile.isCurrentlyOut
            ? 'Actualmente atraviesa una baja activa en seguimiento.'
            : `Lleva ${profile.daysSinceLastAbsence} días consecutivos sin baja oficial (mejor racha: ${profile.longestStreakDays} días).`
        }${
          primaryZones ? ` Las principales zonas comprometidas son ${primaryZones}.` : ''
        }${
          computed.maxZoneCount >= 2 && computed.topZoneName
            ? ` Se observa recurrencia en ${computed.topZoneName.toLowerCase()} (${computed.maxZoneCount} episodios en 18 meses).`
            : ''
        }`;

  const dominantDetail =
    dominant.id === 'carga'
      ? `${fmtEs(computed.hoursLast30d, 1)} horas en cancha durante los últimos 30 días`
      : dominant.id === 'recencia'
      ? profile.isCurrentlyOut
        ? 'una baja física activa'
        : profile.lastAbsenceDateLabel
        ? `la cercanía de su última baja (${profile.lastAbsenceDateLabel})`
        : 'la cercanía temporal de episodios previos'
      : dominant.id === 'recurrencia'
      ? `${computed.maxZoneCount} episodios repetidos en ${computed.topZoneName || 'la misma zona'} en 18 meses`
      : computed.matchesBack === null
      ? 'la ausencia de bajas prolongadas recientes'
      : `haber disputado ${computed.matchesBack} partidos tras una baja ≥ 30 días`;

  const paragraph2 = `El Índice de Riesgo compuesto ubica a ${playerName} en ${computed.displayScore}/100 (${profile.clinicalStatus}). El componente que más aporta es ${shortFactorLabel(
    dominant
  )} (+${fmtEs(dominant.contribution, 2)} pts), explicado por ${dominantDetail}. En términos de gestión deportiva, este resultado ${
    statusLine.impactText
  }${
    profile.daysSinceLastDiscomfort !== null && profile.daysSinceLastDiscomfort <= 90
      ? ` Además, presenta una molestia reciente hace ${profile.daysSinceLastDiscomfort} días.`
      : ''
  }`;

  return (
    <div className="h-full min-h-0 bg-gradient-to-b from-[#0B162B] to-[#060D1B] border border-[#00C8FF]/40 rounded-xl p-5 flex flex-col justify-between gap-4 overflow-y-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3 shrink-0">
        <div className="min-w-0">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#7CE8FF] mb-1">
            Reporte Analítico y Contexto Médico · {tour}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-xl font-extrabold tracking-tight text-white leading-none">
              {playerName}
            </h3>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono font-bold whitespace-nowrap shrink-0"
              style={{
                color: statusLine.color,
                backgroundColor: statusLine.bg,
                borderColor: statusLine.border,
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: statusLine.color }}
              />
              {computed.displayScore}/100 · {profile.clinicalStatus}
            </span>
          </div>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00C8FF]/50 bg-[#00C8FF]/15 hover:bg-[#00C8FF]/25 hover:border-[#00C8FF] text-xs font-bold text-[#E0F7FF] hover:text-white cursor-pointer shrink-0 transition"
        >
          <span>Ocultar reporte</span>
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main readable editorial prose */}
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-3.5">
        <div className="flex flex-col gap-3">
          <p className="text-[14px] leading-[1.6] text-slate-100">{paragraph1}</p>
          <p className="text-[14px] leading-[1.6] text-slate-200">{paragraph2}</p>
        </div>

        {surfaceAnalysis.shouldShow && surfaceAnalysis.top && (
          <div className="rounded-xl bg-[#0D1B34] border border-[#00C8FF]/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#7CE8FF] mb-0.5">
                Superficie de mayor incidencia
              </div>
              <p className="text-[13px] leading-[1.45] text-slate-200">
                <strong className="text-white">{surfaceAnalysis.top[0]}</strong> concentra{' '}
                {surfaceAnalysis.top[1]} de los {surfaceAnalysis.totalCourtEvents} episodios en
                cancha de {playerName}, un factor a considerar al planificar transiciones y carga
                semanal en esa superficie.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {surfaceAnalysis.sorted.map(([surf, cnt]) => (
                <span
                  key={`surf-${surf}`}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap ${
                    surf === surfaceAnalysis.top?.[0]
                      ? 'bg-[#00C8FF]/18 border-[#00C8FF]/60 text-white'
                      : 'bg-[#071020] border-white/12 text-slate-300'
                  }`}
                >
                  {surf}: {cnt}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Executive KPI summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
        <div className="rounded-xl bg-[#0A1528] border border-white/12 px-3.5 py-2.5 min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">
            Factor dominante
          </div>
          <div
            className="text-[15px] font-extrabold truncate"
            style={{ color: dominant.accent }}
          >
            {shortFactorLabel(dominant)}
          </div>
          <div className="text-[11px] font-mono text-slate-300 tabular-nums">
            +{fmtEs(dominant.contribution, 2)} pts · peso {dominant.weightPct}%
          </div>
        </div>

        <div className="rounded-xl bg-[#0A1528] border border-white/12 px-3.5 py-2.5 min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">
            Zona foco (18m)
          </div>
          <div className="text-[15px] font-extrabold text-white truncate">
            {computed.maxZoneCount >= 2 && computed.topZoneName
              ? computed.topZoneName
              : profile.nodes[0]?.zoneLabel ?? 'Sin recurrencias'}
          </div>
          <div className="text-[11px] font-mono text-slate-300 tabular-nums">
            {computed.maxZoneCount >= 2
              ? `${computed.maxZoneCount} episodios en 18 meses`
              : 'Sin episodios repetidos'}
          </div>
        </div>

        <div className="rounded-xl bg-[#0A1528] border border-white/12 px-3.5 py-2.5 min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5">
            Criterio analítico
          </div>
          <div
            className="text-[15px] font-extrabold truncate"
            style={{ color: statusLine.color }}
          >
            {statusLine.directive}
          </div>
          <div className="text-[11px] text-slate-300 truncate">
            {statusLine.subDirective}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 border-t border-white/10 pt-2.5 text-[11px] text-slate-400 shrink-0">
        <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>
          Síntesis elaborada sobre el historial de {playerName}. Referencia informativa; no sustituye valoración médica presencial.
        </span>
      </div>
    </div>
  );
};

/** Inline slot 03 panel for Historial Médico — zero scroll, tap any factor to expand its full math calculation */
export const RiskIndexPanel: React.FC<{
  profile: PlayerMedicalProfile;
  playerName: string;
  initialView?: ViewMode;
  onViewChange?: (view: ViewMode) => void;
  onExpandFactor?: (id: FactorId) => void;
}> = ({ profile, playerName, initialView = 'barras', onViewChange, onExpandFactor }) => {
  const computed = useRiskIndexData(profile);
  const [view, setView] = useState<ViewMode>(initialView);
  const [selectedFactorId, setSelectedFactorId] = useState<FactorId>(computed.dominantId);
  const [expandedFactorId, setExpandedFactorId] = useState<FactorId | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setSelectedFactorId(computed.dominantId);
    setExpandedFactorId(null);
  }, [playerName, computed.dominantId]);

  useEffect(() => {
    if (!expandedFactorId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpandedFactorId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedFactorId]);

  const activeFactor =
    computed.factors.find((f) => f.id === selectedFactorId) ?? computed.factors[1];
  const expandedFactor =
    !onExpandFactor && expandedFactorId
      ? computed.factors.find((f) => f.id === expandedFactorId) ?? null
      : null;

  const handleToggleFactor = (id: FactorId) => {
    setSelectedFactorId(id);
    if (onExpandFactor) {
      onExpandFactor(id);
      return;
    }
    setExpandedFactorId((prev) => (prev === id ? null : id));
  };

  const handleSelectTab = (tabId: ViewMode) => {
    setView(tabId);
    onViewChange?.(tabId);
    setExpandedFactorId(null);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + dir + TABS.length) % TABS.length;
    handleSelectTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <div className={styles.embeddedRoot}>
      <div className={styles.embeddedHeader}>
        <div className={styles.embeddedTitleGroup}>
          <h3 className={styles.embeddedTitle}>
            <span>03 · Índice de Riesgo</span>
            <span
              className={styles.embeddedScorePill}
              style={{ color: computed.mainAccent, borderColor: `${computed.mainAccent}66` }}
            >
              {computed.displayScore}/100
            </span>
          </h3>
          <span className={styles.embeddedSubNote}>
            Eventos propios · Sin valoración médica
          </span>
        </div>

        <div
          className={`${styles.tabList} ${styles.embeddedTabList}`}
          role="tablist"
          aria-label="Vista del índice"
        >
          {TABS.map((tab, idx) => {
            const isActive = view === tab.id && !expandedFactor;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={view === tab.id ? 0 : -1}
                onClick={() => handleSelectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`${styles.tabBtn} ${styles.embeddedTabBtn} ${
                  isActive ? styles.tabBtnActive : ''
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.embeddedBody}>
        {expandedFactor ? (
          <div className={styles.expandedCalcLayout}>
            {/* Left: Clickable expanded math graph & substituted equation (tap to compress) */}
            <button
              type="button"
              onClick={() => setExpandedFactorId(null)}
              aria-label={`Comprimir cálculo matemático de ${expandedFactor.label}`}
              title="Tocá el gráfico para comprimir"
              className={styles.expandedCalcCard}
              style={{
                borderColor: expandedFactor.borderActive,
                boxShadow: expandedFactor.glow,
              }}
            >
              <div className={styles.expandedCalcHead}>
                <span className={styles.expandedCalcTitleWrap}>
                  <FactorIcon id={expandedFactor.id} color={expandedFactor.accent} size={15} />
                  <span className={styles.expandedCalcName}>
                    {expandedFactor.label} · {expandedFactor.weightPct}%
                  </span>
                  <span
                    className={styles.expandedCalcScore}
                    style={{
                      color: expandedFactor.accent,
                      borderColor: `${expandedFactor.accent}66`,
                    }}
                  >
                    S={fmtEs(expandedFactor.score100, 1)} → +{fmtEs(expandedFactor.contribution, 2)}
                  </span>
                </span>

                <span className={styles.expandedHeadRight}>
                  <span className={styles.expandedCompressCue}>
                    <ChevronUp size={12} />
                    <span>Comprimir</span>
                  </span>
                  <FingerprintBadge active />
                </span>
              </div>

              <div className={styles.expandedPlotWrap}>
                <MiniMathPlot
                  factor={expandedFactor}
                  decayEvents={computed.decayEvents}
                  expanded
                />
              </div>

              {expandedFactor.id === 'recencia' && computed.decayEvents.length > 0 && (
                <div className={styles.expandedEventStrip}>
                  {computed.decayEvents.slice(0, 2).map((ev) => (
                    <span key={`exp-ev-${ev.id}`} className={styles.expandedEventChip}>
                      <span className={styles.expandedEventChipText}>
                        {ev.dateLabel} · {ev.severity} · {fmtEs(ev.monthsAgo, 1)}m
                      </span>
                      <span style={{ color: expandedFactor.accent }}>
                        {fmtEs(ev.impact, 1)} pts
                      </span>
                    </span>
                  ))}
                </div>
              )}

              <div className={styles.expandedFormulaBar} title={expandedFactor.formulaExpr}>
                {expandedFactor.formulaExpr}
              </div>
            </button>

            {/* Right: 4-indicator switcher with exact-size huella + (i) badges */}
            <div className={styles.curveSideListFluid}>
              {computed.factors.map((f) => {
                const isActive = f.id === expandedFactor.id;
                return (
                  <button
                    key={`sw-${f.id}`}
                    type="button"
                    onClick={() => handleToggleFactor(f.id)}
                    aria-pressed={isActive}
                    title={
                      isActive
                        ? `Tocá para comprimir ${f.label}`
                        : `Tocá para ver el cálculo matemático de ${f.label}`
                    }
                    className={styles.curveSideItemFluid}
                    style={
                      isActive
                        ? {
                            borderColor: f.borderActive,
                            background: f.bgTint,
                            boxShadow: f.glow,
                          }
                        : undefined
                    }
                  >
                    <div className={styles.curveSideInfoCol}>
                      <span className={styles.curveSideTitle}>
                        <FactorIcon id={f.id} color={f.accent} size={13} />
                        <span>{f.label}</span>
                      </span>
                      <div className={styles.curveSideMetaRow}>
                        <span className={styles.curveSideSub}>
                          {f.datumText} · {f.weightPct}%
                        </span>
                        <span
                          className={styles.curveSideContrib}
                          style={{ color: f.accent }}
                        >
                          +{fmtEs(f.contribution, 2)}
                        </span>
                      </div>
                    </div>
                    <FingerprintBadge active={isActive} />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <RiskViewsContent
            factors={computed.factors}
            activeFactor={activeFactor}
            view={view}
            onSelectFactor={handleToggleFactor}
            fluid
          />
        )}
      </div>
    </div>
  );
};

export const RiskIndexModal: React.FC<RiskIndexModalProps> = ({
  open,
  onClose,
  profile,
  playerName,
  tour,
  countryCode,
}) => {
  const [view, setView] = useState<ViewMode>('barras');
  const [selectedFactorId, setSelectedFactorId] = useState<FactorId>('carga');
  const [showCalc, setShowCalc] = useState<boolean>(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const computed = useRiskIndexData(profile);

  // Reset to Barras & dominant factor whenever modal opens or player changes
  useEffect(() => {
    if (!open) return;
    setSelectedFactorId(computed.dominantId);
    setShowCalc(false);
    closeBtnRef.current?.focus();
  }, [open, playerName, computed.dominantId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const activeFactor =
    computed.factors.find((f) => f.id === selectedFactorId) ?? computed.factors[1];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + dir + TABS.length) % TABS.length;
    setView(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  return createPortal(
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-risk-modal-title"
      onClick={onClose}
    >
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        {/* Header (58px zone = 46px bar + 12px top gap) */}
        <header className={styles.header}>
          <div className={styles.brandGroup}>
            <RacquetBrandMark />
            <span className={styles.brandDivider} aria-hidden="true" />
            <h2 id="rq-risk-modal-title" className={styles.title}>
              Índice de riesgo
            </h2>
          </div>

          <div className={styles.headerControls}>
            <div className={styles.tabList} role="tablist" aria-label="Vista del índice">
              {TABS.map((tab, idx) => {
                const isActive = view === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => setView(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ''}`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Cerrar índice de riesgo"
              className={styles.closeBtn}
            >
              <X size={16} strokeWidth={2} />
            </button>
          </div>
        </header>

        {/* Main Body: 205px index column + 12px gap + 725px data area */}
        <div className={styles.body}>
          <aside className={styles.indexCard}>
            <MainIndexGauge score={computed.displayScore} accent={computed.mainAccent} />
            <div className={styles.playerMeta}>
              <div className={styles.playerTourRow}>
                {countryCode && (
                  <CountryFlag code={countryCode} className={styles.playerFlag} />
                )}
                <span>
                  {toIocCode(countryCode)} / {tour}
                </span>
              </div>
              <div className={styles.playerName} title={playerName}>
                {playerName}
              </div>
            </div>
          </aside>

          <RiskViewsContent
            factors={computed.factors}
            activeFactor={activeFactor}
            view={view}
            onSelectFactor={setSelectedFactorId}
          />
        </div>

        {/* Footer (42px) */}
        <footer className={styles.footer}>
          <div className={styles.footerNote}>
            <ShieldCheck size={14} strokeWidth={2} color="#94a3b8" aria-hidden="true" />
            <span>Datos del perfil activo · Sin valoración médica</span>
          </div>

          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            aria-expanded={showCalc}
            className={styles.calcToggle}
          >
            <span>{showCalc ? 'Ocultar cálculo' : 'Ver cálculo'}</span>
            {showCalc ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </footer>

        {/* Collapsible calculation breakdown */}
        {showCalc && (
          <div className={styles.calcDrawer}>
            <div className={styles.calcMaster}>
              <span className={styles.calcMasterFormula}>
                IR = clamp(0, 100, 0,40·Recencia + 0,30·Carga + 0,20·Recurrencia + 0,10·Regreso)
              </span>
              <span className={styles.calcMasterResult}>
                {fmtEs(computed.factors[0].contribution, 2)} +{' '}
                {fmtEs(computed.factors[1].contribution, 2)} +{' '}
                {fmtEs(computed.factors[2].contribution, 2)} +{' '}
                {fmtEs(computed.factors[3].contribution, 2)} = {fmtEs(computed.rawSum, 2)} →{' '}
                {computed.displayScore}/100
              </span>
            </div>

            <div className={styles.calcGrid}>
              {computed.factors.map((f) => (
                <div key={`calc-${f.id}`} className={styles.calcCard}>
                  <div className={styles.calcCardHead} style={{ color: f.accent }}>
                    <span>
                      {f.label} ({f.weightPct}%)
                    </span>
                    <span>+{fmtEs(f.contribution, 2)}</span>
                  </div>
                  <div className={styles.calcCardExpr}>{f.formulaExpr}</div>
                </div>
              ))}
            </div>

            <div className={styles.calcDisclaimer}>
              Indicador compuesto calculado exclusivamente sobre el historial propio del jugador
              (retiros y walkovers de rivales suman 0). No constituye una probabilidad ni una
              valoración médica.
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
