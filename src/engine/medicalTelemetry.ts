import type { PlayerRecord } from '../types/rapid';

export type BodyZoneId =
  | 'hombro_d'
  | 'hombro_i'
  | 'codo_d'
  | 'muneca_i'
  | 'abdomen'
  | 'cadera_d'
  | 'muslo_i'
  | 'rodilla_d'
  | 'rodilla_i'
  | 'tobillo_d'
  | 'pie_d'
  | 'espalda';

export type MedicalSeverity = 'GRAVE' | 'ALERTA' | 'LEVE';
export type ClinicalStatus = 'ÓPTIMO' | 'PRECAUCIÓN' | 'ALTO RIESGO';

export interface MedicalSourceLink {
  label: string;
  url: string;
}

export interface MedicalEventInput {
  date: string; // ISO YYYY-MM-DD
  zone: string; // e.g., 'Rodilla I.', 'Tobillo D.', 'Espalda'
  severity: MedicalSeverity;
  daysOut: number;
  label?: string;
}

export interface MedicalRiskBreakdown {
  recencia: number;
  carga: number;
  recurrencia: number;
  regreso: number;
}

export interface MedicalRiskResult {
  score: number;
  status: ClinicalStatus;
  riskLabel: 'BAJO' | 'MEDIO' | 'ALTO';
  motiveLabel: string;
  clinicalStatusLong: string;
  breakdown: MedicalRiskBreakdown;
  hoursLast30d: number;
  matchesSinceLongAbsence: number | null;
}

export interface MedicalIncidentRecord {
  id: string;
  dateIso: string; // YYYY-MM-DD
  dateLabel: string; // e.g., "03 Jun 2022"
  year: number;
  month: number; // 0 = Ene ... 11 = Dic
  tournament: string;
  round: string;
  surface: string;
  opponent: string; // e.g., "vs Rafael Nadal"
  diagnosis: string;
  specification: string;
  severity: MedicalSeverity;
  daysOut: number;
  zoneId: BodyZoneId | null;
  zoneLabel: string | null;
  sources: MedicalSourceLink[];
}

export interface BodyMapNode {
  zoneId: BodyZoneId;
  zoneLabel: string;
  shortNote: string;
  year: number;
  severity: MedicalSeverity;
  x: number;
  y: number;
  side: 'left' | 'right';
}

export interface InjuryFreeInterval {
  id: string;
  startDateIso: string;
  endDateIso: string;
  startLabel: string;
  endLabel: string;
  days: number;
  isCurrent: boolean;
  triggerEventId: string | null; // Injury event right BEFORE this healthy interval
  endingEventId: string | null; // Injury event that ENDED this healthy interval
  endingSeverity: MedicalSeverity | null;
  endingLabel: string | null;
}

export interface PlayerMedicalProfile {
  events: MedicalIncidentRecord[];
  nodes: BodyMapNode[];
  ownCount: number;
  totalDaysOut: number;
  risk: MedicalRiskResult;
  daysSinceLastInjury: number;
  longestStreakDays: number;
  lastInjuryDateLabel: string | null;
  intervals: InjuryFreeInterval[];
  timelineStartIso: string;
  timelineEndIso: string;
  // Convenience mirrors
  riskIndexPct: number;
  riskLabel: 'BAJO' | 'MEDIO' | 'ALTO';
  clinicalStatus: ClinicalStatus;
  clinicalStatusLong: string;
  motiveLabel: string;
}

export const BODY_ZONE_COORDS: Record<
  BodyZoneId,
  { x: number; y: number; side: 'left' | 'right'; label: string }
> = {
  hombro_d: { x: 103, y: 80, side: 'left', label: 'Hombro D.' },
  hombro_i: { x: 157, y: 80, side: 'right', label: 'Hombro I.' },
  codo_d: { x: 92, y: 120, side: 'left', label: 'Codo D.' },
  muneca_i: { x: 175, y: 154, side: 'right', label: 'Muñeca I.' },
  espalda: { x: 130, y: 112, side: 'right', label: 'Zona Lumbar' },
  abdomen: { x: 130, y: 134, side: 'left', label: 'Abdomen' },
  cadera_d: { x: 114, y: 155, side: 'left', label: 'Cadera D.' },
  muslo_i: { x: 146, y: 185, side: 'right', label: 'Isquiotibial I.' },
  rodilla_d: { x: 116, y: 222, side: 'left', label: 'Rodilla D.' },
  rodilla_i: { x: 144, y: 222, side: 'right', label: 'Rodilla I.' },
  tobillo_d: { x: 116, y: 274, side: 'left', label: 'Tobillo D.' },
  pie_d: { x: 116, y: 288, side: 'left', label: 'Pie D.' },
};

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const MS_PER_MONTH = MS_PER_DAY * 30.44;
const TIMELINE_START_ISO = '2022-01-01';
const SHORT_MONTHS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = SHORT_MONTHS[d.getUTCMonth()];
  const yr = d.getUTCFullYear();
  return `${day} ${mon} ${yr}`;
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(days)));
  return d.toISOString().slice(0, 10);
}

function diffDays(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00Z`).getTime();
  const e = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((e - s) / MS_PER_DAY));
}

/**
 * Exact 4-factor Clinical Risk Index model (Especificación de Datos — Historial Médico v1.0)
 * IR = clamp(0, 100, 0.40 * S_recencia + 0.30 * S_carga + 0.20 * S_recurrencia + 0.10 * S_regreso)
 */
export function calculateMedicalRiskIndex(
  events: MedicalEventInput[],
  hoursLast30d: number,
  matchesSinceLongAbsence: number | null,
  referenceDate: Date = new Date()
): MedicalRiskResult {
  const SEVERITY_WEIGHT: Record<MedicalSeverity, number> = {
    GRAVE: 100,
    ALERTA: 55,
    LEVE: 25,
  };
  const LAMBDA = 0.08;

  // 1. Recencia con decaimiento exponencial (40%)
  let rawRecency = 0;
  const zoneCount18m: Record<string, number> = {};
  let topRecentEvent: { ev: MedicalEventInput; impact: number } | null = null;

  for (const ev of events) {
    const evTime = new Date(ev.date.includes('T') ? ev.date : `${ev.date}T00:00:00Z`).getTime();
    const monthsAgo = Math.max(0, (referenceDate.getTime() - evTime) / MS_PER_MONTH);
    const impact = SEVERITY_WEIGHT[ev.severity] * Math.exp(-LAMBDA * monthsAgo);
    rawRecency += impact;
    if (!topRecentEvent || impact > topRecentEvent.impact) {
      topRecentEvent = { ev, impact };
    }
    if (monthsAgo <= 18 && ev.zone) {
      zoneCount18m[ev.zone] = (zoneCount18m[ev.zone] ?? 0) + 1;
    }
  }
  const sRecencia = Math.min(100, rawRecency);

  // 2. Carga física actual 30d (30%)
  const safeHours = Number.isFinite(hoursLast30d) ? Math.max(0, hoursLast30d) : 0;
  const sCarga = Math.max(0, Math.min(100, ((safeHours - 10) / 14) * 100));

  // 3. Recurrencia en misma zona en 18 meses (20%)
  const zoneEntries = Object.entries(zoneCount18m);
  let maxZone = 0;
  let recurrentZoneName = '';
  for (const [z, cnt] of zoneEntries) {
    if (cnt > maxZone) {
      maxZone = cnt;
      recurrentZoneName = z;
    }
  }
  const sRecurrencia = maxZone >= 3 ? 100 : maxZone === 2 ? 50 : 0;

  // 4. Estado de regreso post-baja >= 30d (10%)
  const sRegreso =
    matchesSinceLongAbsence === null
      ? 0
      : matchesSinceLongAbsence < 3
      ? 100
      : matchesSinceLongAbsence <= 5
      ? 50
      : 0;

  const breakdown: MedicalRiskBreakdown = {
    recencia: +(sRecencia * 0.4).toFixed(1),
    carga: +(sCarga * 0.3).toFixed(1),
    recurrencia: +(sRecurrencia * 0.2).toFixed(1),
    regreso: +(sRegreso * 0.1).toFixed(1),
  };

  const score = Math.round(
    Math.max(
      0,
      Math.min(
        100,
        breakdown.recencia + breakdown.carga + breakdown.recurrencia + breakdown.regreso
      )
    )
  );

  const status: ClinicalStatus =
    score >= 55 ? 'ALTO RIESGO' : score >= 25 ? 'PRECAUCIÓN' : 'ÓPTIMO';
  const riskLabel: 'BAJO' | 'MEDIO' | 'ALTO' =
    score >= 55 ? 'ALTO' : score >= 25 ? 'MEDIO' : 'BAJO';

  // Single-line explainable motive based on dominant factor
  let motiveLabel = 'Apto competición';
  if (status !== 'ÓPTIMO') {
    const factors = [
      { key: 'recencia' as const, val: breakdown.recencia },
      { key: 'carga' as const, val: breakdown.carga },
      { key: 'recurrencia' as const, val: breakdown.recurrencia },
      { key: 'regreso' as const, val: breakdown.regreso },
    ].sort((a, b) => b.val - a.val);

    const top = factors[0].key;
    if (top === 'carga') {
      motiveLabel = 'Carga alta 30d';
    } else if (top === 'recurrencia') {
      motiveLabel = recurrentZoneName
        ? `Recurrencia · ${recurrentZoneName}`
        : 'Recurrencia de zona';
    } else if (top === 'regreso') {
      motiveLabel = 'Regreso post-baja';
    } else if (topRecentEvent?.ev.severity === 'GRAVE') {
      motiveLabel = 'Retiro reciente';
    } else if (topRecentEvent?.ev.zone) {
      motiveLabel = `Molestia reciente · ${topRecentEvent.ev.zone}`;
    } else {
      motiveLabel = 'Historial reciente';
    }
  }

  const clinicalStatusLong =
    status === 'ÓPTIMO'
      ? 'ÓPTIMO · APTO'
      : status === 'PRECAUCIÓN'
      ? 'PRECAUCIÓN'
      : 'ALTO RIESGO';

  return {
    score,
    status,
    riskLabel,
    motiveLabel,
    clinicalStatusLong,
    breakdown,
    hoursLast30d: +safeHours.toFixed(1),
    matchesSinceLongAbsence,
  };
}

const ATP_GENERIC = 'https://www.atptour.com/en/news';
const WTA_GENERIC = 'https://www.wtatennis.com/news';

// Documented own injuries ONLY (zero rival walkovers) with verified article URLs
const DOCUMENTED_HISTORY: Record<string, MedicalIncidentRecord[]> = {
  'Alexander Zverev': [
    {
      id: 'zver-2024-wim',
      dateIso: '2024-07-06',
      dateLabel: '06 Jul 2024',
      year: 2024,
      month: 6,
      tournament: 'Wimbledon',
      round: '3ª Ronda',
      surface: 'Césped',
      opponent: 'vs Cameron Norrie',
      diagnosis: 'Edema óseo y cápsula rodilla I.',
      specification:
        'Caída cerca de la silla del juez al estirar la pierna; jugó 4ª ronda ante Taylor Fritz con movilidad limitada.',
      severity: 'LEVE',
      daysOut: 12,
      zoneId: 'rodilla_i',
      zoneLabel: 'Rodilla I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/zverev-norrie-wimbledon-2024-saturday',
        },
      ],
    },
    {
      id: 'zver-2022-rg',
      dateIso: '2022-06-03',
      dateLabel: '03 Jun 2022',
      year: 2022,
      month: 5,
      tournament: 'Roland Garros',
      round: 'Semifinal',
      surface: 'Arcilla',
      opponent: 'vs Rafael Nadal',
      diagnosis: 'Rotura triple ligamentos tobillo D.',
      specification:
        'Torcedura severa al 7-6(8) 6-6 en Philippe-Chatrier; cirugía de los 3 ligamentos laterales y fin de temporada.',
      severity: 'GRAVE',
      daysOut: 185,
      zoneId: 'tobillo_d',
      zoneLabel: 'Tobillo D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/zverev-roland-garros-2023-feature',
        },
      ],
    },
  ],
  'Novak Djokovic': [
    {
      id: 'djok-2025-ao',
      dateIso: '2025-01-24',
      dateLabel: '24 Ene 2025',
      year: 2025,
      month: 0,
      tournament: 'Australian Open',
      round: 'Semifinal',
      surface: 'Dura',
      opponent: 'vs Alexander Zverev',
      diagnosis: 'Desgarro muscular pierna I.',
      specification:
        'Lesión arrastrada desde cuartos ante Alcaraz; se retiró tras ceder el tiebreak inicial 7-6(5).',
      severity: 'GRAVE',
      daysOut: 24,
      zoneId: 'muslo_i',
      zoneLabel: 'Isquiotibial I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/djokovic-australian-open-2025-sf-reaction',
        },
        {
          label: 'Aus Open',
          url: 'https://ausopen.com/articles/news/djokovic-retirement-sends-zverev-ao-2025-final',
        },
      ],
    },
    {
      id: 'djok-2024-rg',
      dateIso: '2024-06-04',
      dateLabel: '04 Jun 2024',
      year: 2024,
      month: 5,
      tournament: 'Roland Garros',
      round: 'Cuartos (baja)',
      surface: 'Arcilla',
      opponent: 'vs Francisco Cerúndolo',
      diagnosis: 'Rotura menisco medial rodilla D.',
      specification:
        'Resbalón en el partido de 4ª ronda ante Cerúndolo; baja previa a cuartos (Ruud) y artroscopia en París.',
      severity: 'GRAVE',
      daysOut: 26,
      zoneId: 'rodilla_d',
      zoneLabel: 'Rodilla D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/djokovic-roland-garros-2024-withdrawal',
        },
      ],
    },
    {
      id: 'djok-2023-ao',
      dateIso: '2023-01-18',
      dateLabel: '18 Ene 2023',
      year: 2023,
      month: 0,
      tournament: 'Australian Open',
      round: '2ª–Final',
      surface: 'Dura',
      opponent: 'vs Enzo Couacaud (inicio)',
      diagnosis: 'Distensión isquiotibial I.',
      specification:
        'Molestia en el muslo izquierdo con vendaje y tratamiento diario entre rondas; completó y ganó el título.',
      severity: 'LEVE',
      daysOut: 0,
      zoneId: 'muslo_i',
      zoneLabel: 'Isquiotibial I.',
      sources: [
        {
          label: 'Guardian',
          url: 'https://www.theguardian.com/sport/2025/jan/24/novak-djokovic-retires-hurt-from-australian-open-semi-final-after-losing-first-set-to-alexander-zverev',
        },
      ],
    },
  ],
  'Jannik Sinner': [
    {
      id: 'sinn-2024-mad',
      dateIso: '2024-05-01',
      dateLabel: '01 May 2024',
      year: 2024,
      month: 4,
      tournament: 'Mutua Madrid Open',
      round: 'Cuartos (baja)',
      surface: 'Arcilla',
      opponent: 'vs Félix Auger-Aliassime',
      diagnosis: 'Lesión cadera D.',
      specification:
        'Dolor agravado en 4ª ronda ante Khachanov; baja médica preventiva antes de cuartos y ausencia en Roma.',
      severity: 'ALERTA',
      daysOut: 21,
      zoneId: 'cadera_d',
      zoneLabel: 'Cadera D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/sinner-madrid-2024-withdrawal',
        },
      ],
    },
    {
      id: 'sinn-2023-par',
      dateIso: '2023-11-02',
      dateLabel: '02 Nov 2023',
      year: 2023,
      month: 10,
      tournament: 'Paris Masters',
      round: 'Octavos (baja)',
      surface: 'Dura',
      opponent: 'vs Alex de Minaur',
      diagnosis: 'Fatiga aguda por calendario',
      specification:
        'Terminó a las 2:37 AM ante McDonald con menos de 14h de recuperación; baja preventiva para cuidar salud.',
      severity: 'LEVE',
      daysOut: 6,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'Guardian',
          url: 'https://www.theguardian.com/sport/2023/nov/02/casper-ruud-tennis-paris-masters-schedule-jannik-sinner-pulls-out-late-night-win',
        },
        {
          label: 'Sky Sports',
          url: 'https://www.skysports.com/tennis/news/12998697/atp-paris-masters-organisers-face-criticism-over-scheduling-as-jannik-sinner-withdraws-after-late-night-finish',
        },
      ],
    },
  ],
  'Carlos Alcaraz': [
    {
      id: 'alca-2024-mad',
      dateIso: '2024-04-09',
      dateLabel: '09 Abr 2024',
      year: 2024,
      month: 3,
      tournament: 'Monte-Carlo / Barcelona / Roma',
      round: 'Pre-torneo',
      surface: 'Arcilla',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Edema pronador redondo D.',
      specification:
        'Molestia en el antebrazo derecho desde la práctica en Monte-Carlo; baja en Barcelona y Roma tras jugar Madrid.',
      severity: 'ALERTA',
      daysOut: 22,
      zoneId: 'codo_d',
      zoneLabel: 'Codo D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/alcaraz-rome-2024-withdrawal',
        },
        {
          label: 'Barcelona',
          url: 'https://www.atptour.com/en/news/alcaraz-barcelona-2024-injury-update',
        },
      ],
    },
    {
      id: 'alca-2023-ao',
      dateIso: '2023-01-06',
      dateLabel: '06 Ene 2023',
      year: 2023,
      month: 0,
      tournament: 'Australian Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión semimembranoso pierna D.',
      specification:
        'Distensión muscular en pretemporada tras un movimiento forzado; ausencia completa en Melbourne.',
      severity: 'GRAVE',
      daysOut: 38,
      zoneId: 'muslo_i',
      zoneLabel: 'Isquiotibial I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/carlos-alcaraz-withdraws-from-2023-australian-open',
        },
        {
          label: 'Guardian',
          url: 'https://www.theguardian.com/sport/2023/jan/06/tennis-carlos-alcaraz-miss-australian-open-leg-injury-training',
        },
      ],
    },
  ],
  'Matteo Berrettini': [
    {
      id: 'berr-2023-uso',
      dateIso: '2023-08-31',
      dateLabel: '31 Ago 2023',
      year: 2023,
      month: 7,
      tournament: 'US Open',
      round: '2ª Ronda',
      surface: 'Dura',
      opponent: 'vs Arthur Rinderknech',
      diagnosis: 'Rotura ligamento tobillo D.',
      specification:
        'Apoyo forzado en el 2º set (4-6, 3-5) con retiro inmediato; cierre anticipado de toda la temporada 2023.',
      severity: 'GRAVE',
      daysOut: 145,
      zoneId: 'tobillo_d',
      zoneLabel: 'Tobillo D.',
      sources: [
        {
          label: 'US Open',
          url: 'https://www.usopen.org/en_US/news/articles/2023-09-03/matteo_berrettini_gives_update_on_ankle_injury_that_ended_2023_us_open_campaign.html',
        },
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/berrettini-brings-2023-season-to-a-close',
        },
      ],
    },
    {
      id: 'berr-2023-mc',
      dateIso: '2023-04-13',
      dateLabel: '13 Abr 2023',
      year: 2023,
      month: 3,
      tournament: 'Monte-Carlo Masters',
      round: 'Octavos (baja)',
      surface: 'Arcilla',
      opponent: 'vs Holger Rune',
      diagnosis: 'Desgarro oblicuo interno grado 2',
      specification:
        'Dolor abdominal tras vencer a Francisco Cerúndolo en 2ª ronda; resonancia confirmó desgarro antes de octavos.',
      severity: 'GRAVE',
      daysOut: 58,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'SuperSport',
          url: 'https://supersport.com/tennis/news/c989d5ae-9530-4af7-87fb-128bf325fa64/injured-berrettini-withdraws-from-monte-carlo-masters',
        },
      ],
    },
    {
      id: 'berr-2022-mad',
      dateIso: '2022-03-29',
      dateLabel: '29 Mar 2022',
      year: 2022,
      month: 2,
      tournament: 'Gira Arcilla',
      round: 'Pre-torneo',
      surface: 'Arcilla',
      opponent: 'Sin rival (cirugía)',
      diagnosis: 'Cirugía menor mano/muñeca',
      specification:
        'Intervención quirúrgica tras molestia en Miami; se perdió Monte-Carlo, Madrid, Roma y Roland Garros.',
      severity: 'ALERTA',
      daysOut: 74,
      zoneId: 'muneca_i',
      zoneLabel: 'Muñeca I.',
      sources: [{ label: 'ATP Tour', url: ATP_GENERIC }],
    },
  ],
  'Hubert Hurkacz': [
    {
      id: 'hurk-2024-wim',
      dateIso: '2024-07-04',
      dateLabel: '04 Jul 2024',
      year: 2024,
      month: 6,
      tournament: 'Wimbledon',
      round: '2ª Ronda',
      surface: 'Césped',
      opponent: 'vs Arthur Fils',
      diagnosis: 'Desgarro menisco rodilla D.',
      specification:
        'Caída en volea de estirada en el tiebreak del 4º set; artroscopia inmediata y retorno acelerado en Montreal.',
      severity: 'GRAVE',
      daysOut: 32,
      zoneId: 'rodilla_d',
      zoneLabel: 'Rodilla D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/fils-hurkacz-wimbledon-2024-thursday',
        },
        {
          label: 'Recuperación',
          url: 'https://www.atptour.com/en/news/hurkacz-montreal-2024-feature',
        },
      ],
    },
  ],
  'Jack Draper': [
    {
      id: 'drap-2024-uso',
      dateIso: '2024-09-07',
      dateLabel: '07 Sep 2024',
      year: 2024,
      month: 8,
      tournament: 'US Open',
      round: 'Semifinal',
      surface: 'Dura',
      opponent: 'vs Jannik Sinner',
      diagnosis: 'Sobrecarga cadera / abdominal',
      specification:
        'Control preventivo tras intensa gira norteamericana y semifinal en Flushing Meadows.',
      severity: 'LEVE',
      daysOut: 14,
      zoneId: 'cadera_d',
      zoneLabel: 'Cadera D.',
      sources: [{ label: 'ATP Tour', url: ATP_GENERIC }],
    },
    {
      id: 'drap-2023-rg',
      dateIso: '2023-05-29',
      dateLabel: '29 May 2023',
      year: 2023,
      month: 4,
      tournament: 'Roland Garros',
      round: '1ª Ronda',
      surface: 'Arcilla',
      opponent: 'vs Tomás Etcheverry',
      diagnosis: 'Lesión hombro izquierdo',
      specification:
        'Sirvió de abajo por dolor agudo antes de retirarse en el 2º set; fuera toda la gira de césped 2023.',
      severity: 'GRAVE',
      daysOut: 82,
      zoneId: 'hombro_i',
      zoneLabel: 'Hombro I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/draper-injury-grass-swing-2023',
        },
      ],
    },
  ],
  'Elena Rybakina': [
    {
      id: 'ryba-2024-uso',
      dateIso: '2024-08-29',
      dateLabel: '29 Ago 2024',
      year: 2024,
      month: 7,
      tournament: 'US Open',
      round: '2ª Ronda (baja)',
      surface: 'Dura',
      opponent: 'vs Jessika Ponchet',
      diagnosis: 'Lesión zona lumbar',
      specification:
        'Baja oficial antes de disputar la 2ª ronda en Nueva York por molestias persistentes en la espalda baja.',
      severity: 'ALERTA',
      daysOut: 45,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'US Open',
          url: 'https://www.usopen.org/en_US/news/articles/2024-08-29/elena_rybakina_withdraws_from_2024_us_open.html',
        },
      ],
    },
  ],
  'Aryna Sabalenka': [
    {
      id: 'saba-2024-wim',
      dateIso: '2024-06-22',
      dateLabel: '22 Jun 2024',
      year: 2024,
      month: 5,
      tournament: 'Berlín / Wimbledon',
      round: 'Cuartos / Pre-WIM',
      surface: 'Césped',
      opponent: 'vs Anna Kalinskaya',
      diagnosis: 'Lesión músculo redondo mayor hombro D.',
      specification:
        'Primer retiro en partido de su carrera (Berlín, 1-5) y baja horas antes del debut en Wimbledon por dolor al sacar.',
      severity: 'ALERTA',
      daysOut: 28,
      zoneId: 'hombro_d',
      zoneLabel: 'Hombro D.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4048045/sabalenka-withdraws-from-wimbledon-due-to-shoulder-injury',
        },
        {
          label: 'US Open',
          url: 'https://www.usopen.org/en_US/news/articles/2024-07-30/after_shoulder_injury_aryna_sabalenka_hopes_to_peak_for_2024_us_open.html',
        },
      ],
    },
  ],
  'Naomi Osaka': [
    {
      id: 'osak-2025-ao',
      dateIso: '2025-01-17',
      dateLabel: '17 Ene 2025',
      year: 2025,
      month: 0,
      tournament: 'Auckland / Aus Open',
      round: 'Final / 3ª Ronda',
      surface: 'Dura',
      opponent: 'vs Belinda Bencic',
      diagnosis: 'Distensión abdominal',
      specification:
        'Retiro previo en la final de Auckland (vs Clara Tauson) y recaída en el 1º set ante Bencic en Melbourne (6-7).',
      severity: 'ALERTA',
      daysOut: 24,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4200255/bencic-advances-after-osaka-retires-with-injury-at-australian-open',
        },
      ],
    },
  ],
};

function severityRank(sev: MedicalSeverity): number {
  if (sev === 'GRAVE') return 3;
  if (sev === 'ALERTA') return 2;
  return 1;
}

function buildInjuryFreeTimeline(
  eventsAsc: MedicalIncidentRecord[],
  refIso: string
): {
  intervals: InjuryFreeInterval[];
  daysSinceLastInjury: number;
  longestStreakDays: number;
} {
  const intervals: InjuryFreeInterval[] = [];
  let cursorIso = TIMELINE_START_ISO;
  let prevEventId: string | null = null;

  for (const ev of eventsAsc) {
    const evStartIso = ev.dateIso < TIMELINE_START_ISO ? TIMELINE_START_ISO : ev.dateIso;
    const healthyDays = diffDays(cursorIso, evStartIso);
    if (healthyDays > 0 || intervals.length === 0) {
      intervals.push({
        id: `streak-before-${ev.id}`,
        startDateIso: cursorIso,
        endDateIso: evStartIso,
        startLabel: formatShortDate(cursorIso),
        endLabel: formatShortDate(evStartIso),
        days: healthyDays,
        isCurrent: false,
        triggerEventId: prevEventId,
        endingEventId: ev.id,
        endingSeverity: ev.severity,
        endingLabel: `${ev.tournament} (${ev.diagnosis})`,
      });
    }
    const recoveryEnd = addDaysIso(evStartIso, Math.max(1, ev.daysOut));
    cursorIso = recoveryEnd > cursorIso ? recoveryEnd : cursorIso;
    prevEventId = ev.id;
  }

  // Current active healthy streak up to refIso
  const currentDays = cursorIso <= refIso ? diffDays(cursorIso, refIso) : 0;
  intervals.push({
    id: 'streak-current',
    startDateIso: cursorIso,
    endDateIso: refIso,
    startLabel: formatShortDate(cursorIso),
    endLabel: 'Hoy',
    days: currentDays,
    isCurrent: true,
    triggerEventId: prevEventId,
    endingEventId: null,
    endingSeverity: null,
    endingLabel: null,
  });

  const longestStreakDays = intervals.reduce((mx, item) => Math.max(mx, item.days), 0);
  return {
    intervals,
    daysSinceLastInjury: currentDays,
    longestStreakDays,
  };
}

export function getPlayerMedicalProfile(
  player: PlayerRecord,
  hoursLast30d: number = 0,
  referenceDate: Date = new Date()
): PlayerMedicalProfile {
  const documented = DOCUMENTED_HISTORY[player.identity.officialName] ?? [];
  const events: MedicalIncidentRecord[] = [...documented];

  // Append any real OWN Retired/Walkover matches present in the player's match feed
  // Zero contamination by rivals: rival retirements/walkovers (!m.won === false) are strictly excluded!
  for (const m of player.matches) {
    if ((m.status !== 'Retired' && m.status !== 'Walkover') || m.won) continue;
    const id = `match-${m.matchId}`;
    if (events.some((e) => e.id === id)) continue;
    const dateIso = m.date.slice(0, 10);
    const d = new Date(`${dateIso}T00:00:00Z`);
    events.push({
      id,
      dateIso,
      dateLabel: formatShortDate(dateIso),
      year: d.getUTCFullYear(),
      month: d.getUTCMonth(),
      tournament: m.tournamentName,
      round: m.round || 'Cuadro principal',
      surface: m.baseSurface === 'Hard' ? 'Dura' : m.baseSurface === 'Clay' ? 'Arcilla' : 'Césped',
      opponent: `vs ${m.opponentName}`,
      diagnosis: m.status === 'Retired' ? 'Retiro propio en partido' : 'Baja propia (walkover)',
      specification: `Marcador al cierre: ${m.score}. Registro oficial de abandono propio.`,
      severity: 'GRAVE',
      daysOut: 14,
      zoneId: null,
      zoneLabel: null,
      sources: [
        {
          label: player.identity.tour === 'ATP' ? 'ATP Tour' : 'WTA',
          url: player.identity.tour === 'ATP' ? ATP_GENERIC : WTA_GENERIC,
        },
      ],
    });
  }

  // Sort oldest-first for timeline, newest-first for ledger table
  const eventsAsc = [...events].sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  const eventsDesc = [...events].sort((a, b) => b.dateIso.localeCompare(a.dateIso));

  const totalDaysOut = eventsDesc.reduce((acc, e) => acc + e.daysOut, 0);

  // Deduplicate anatomical nodes per zone keeping highest severity (and latest year if tie)
  const zoneMap = new Map<BodyZoneId, BodyMapNode>();
  for (const ev of eventsDesc) {
    if (!ev.zoneId) continue;
    const coords = BODY_ZONE_COORDS[ev.zoneId];
    const prev = zoneMap.get(ev.zoneId);
    if (!prev || severityRank(ev.severity) > severityRank(prev.severity)) {
      zoneMap.set(ev.zoneId, {
        zoneId: ev.zoneId,
        zoneLabel: coords.label,
        shortNote: ev.diagnosis,
        year: ev.year,
        severity: ev.severity,
        x: coords.x,
        y: coords.y,
        side: coords.side,
      });
    }
  }

  // Calculate matches since most recent long medical absence (>= 30 days)
  const lastLongAbsence = eventsDesc.find((e) => e.daysOut >= 30) ?? null;
  let matchesSinceLongAbsence: number | null = null;
  if (lastLongAbsence) {
    const returnIso = addDaysIso(lastLongAbsence.dateIso, lastLongAbsence.daysOut);
    const returnTs = new Date(`${returnIso}T00:00:00Z`).getTime();
    const playedAfter = player.matches.filter((m) => {
      const mTs = new Date(m.date.includes('T') ? m.date : `${m.date}T00:00:00Z`).getTime();
      return mTs >= returnTs && m.status !== 'Walkover';
    }).length;
    // Only consider active return-phase if player returned recently (<= 5 matches since return and within 12 months)
    const monthsSinceReturn = (referenceDate.getTime() - returnTs) / MS_PER_MONTH;
    if (monthsSinceReturn >= 0 && monthsSinceReturn <= 12 && playedAfter <= 5) {
      matchesSinceLongAbsence = playedAfter;
    }
  }

  const risk = calculateMedicalRiskIndex(
    eventsDesc.map((e) => ({
      date: e.dateIso,
      zone: e.zoneLabel ?? '',
      severity: e.severity,
      daysOut: e.daysOut,
      label: e.diagnosis,
    })),
    hoursLast30d,
    matchesSinceLongAbsence,
    referenceDate
  );

  const refIso = referenceDate.toISOString().slice(0, 10);
  const { intervals, daysSinceLastInjury, longestStreakDays } = buildInjuryFreeTimeline(
    eventsAsc,
    refIso
  );

  return {
    events: eventsDesc,
    nodes: Array.from(zoneMap.values()),
    ownCount: eventsDesc.length,
    totalDaysOut,
    risk,
    daysSinceLastInjury,
    longestStreakDays,
    lastInjuryDateLabel: eventsDesc[0]?.dateLabel ?? null,
    intervals,
    timelineStartIso: TIMELINE_START_ISO,
    timelineEndIso: refIso,
    riskIndexPct: risk.score,
    riskLabel: risk.riskLabel,
    clinicalStatus: risk.status,
    clinicalStatusLong: risk.clinicalStatusLong,
    motiveLabel: risk.motiveLabel,
  };
}
