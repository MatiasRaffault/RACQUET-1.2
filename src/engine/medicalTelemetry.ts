import type { PlayerRecord } from '../types/rapid';

export type BodyZoneId =
  | 'cabeza'
  | 'cuello'
  | 'hombro_d'
  | 'hombro_i'
  | 'codo_d'
  | 'muneca_d'
  | 'muneca_i'
  | 'abdomen'
  | 'cadera_d'
  | 'muslo_i'
  | 'rodilla_d'
  | 'rodilla_i'
  | 'tobillo_d'
  | 'tobillo_i'
  | 'pie_d'
  | 'pie_i'
  | 'espalda';

export type MedicalSeverity = 'GRAVE' | 'ALERTA' | 'LEVE';
export type MedicalEventType = 'RETIRO' | 'BAJA' | 'MOLESTIA';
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
  isActive?: boolean;
}

export interface MedicalRiskBreakdown {
  recencia: number;
  carga: number;
  recurrencia: number;
  regreso: number;
  sinergia?: number;
}

export interface RMAIOutput {
  score: number;
  status: ClinicalStatus;
  dominantReason: string;
  acuteFloorApplied: boolean;
  breakdown: {
    recencia: number;
    cargaIcc: number;
    recurrencia: number;
    regreso: number;
    sinergia: number;
  };
}

export interface MedicalRiskResult {
  score: number;
  status: ClinicalStatus;
  riskLabel: 'BAJO' | 'MEDIO' | 'ALTO';
  motiveLabel: string;
  clinicalStatusLong: string;
  breakdown: MedicalRiskBreakdown;
  hoursLast30d: number;
  iccV2Score?: number;
  acuteFloorApplied?: boolean;
  matchesSinceLongAbsence: number | null;
}

/** RMAI v2 differentiated biological decay and recurrence weight configuration. */
export const SEVERITY_CONFIG: Record<
  MedicalSeverity,
  { base: number; lambda: number; recPts: number }
> = {
  GRAVE: { base: 100, lambda: 0.08, recPts: 2 },
  ALERTA: { base: 55, lambda: 0.16, recPts: 1 },
  LEVE: { base: 25, lambda: 0.35, recPts: 0 },
};

export interface MedicalIncidentRecord {
  id: string;
  dateIso: string; // YYYY-MM-DD
  dateLabel: string; // e.g., "15 May 2026"
  year: number;
  month: number; // 0 = Ene ... 11 = Dic
  eventType: MedicalEventType;
  tournament: string;
  round: string;
  surface: string;
  opponent: string; // e.g., "vs Rafael Nadal"
  diagnosis: string;
  specification: string;
  severity: MedicalSeverity;
  daysOut: number;
  isOngoing?: boolean;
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
  eventType: MedicalEventType;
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
  triggerEventId: string | null;
  endingEventId: string | null;
  endingSeverity: MedicalSeverity | null;
  endingLabel: string | null;
}

export interface PlayerMedicalProfile {
  events: MedicalIncidentRecord[];
  nodes: BodyMapNode[];
  ownCount: number;
  retirosCount: number;
  bajasCount: number;
  molestiasCount: number;
  totalDaysOut: number;
  risk: MedicalRiskResult;
  daysSinceLastInjury: number; // Days since last official BAJA or RETIRO
  daysSinceLastAbsence: number; // Alias of daysSinceLastInjury
  daysSinceLastDiscomfort: number | null; // Days since last on-court MOLESTIA
  daysSinceLastRetirement: number | null; // Days since last mid-match RETIRO
  isCurrentlyOut: boolean;
  longestStreakDays: number;
  lastAbsenceDateLabel: string | null;
  lastAbsenceLabel: string | null;
  lastDiscomfortDateLabel: string | null;
  lastRetirementDateLabel: string | null;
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
  cabeza: { x: 130, y: 40, side: 'right', label: 'Cabeza / Ojo' },
  cuello: { x: 130, y: 62, side: 'left', label: 'Cuello' },
  hombro_d: { x: 103, y: 80, side: 'left', label: 'Hombro D.' },
  hombro_i: { x: 157, y: 80, side: 'right', label: 'Hombro I.' },
  codo_d: { x: 92, y: 120, side: 'left', label: 'Brazo / Codo D.' },
  muneca_d: { x: 84, y: 154, side: 'left', label: 'Muñeca D.' },
  muneca_i: { x: 175, y: 154, side: 'right', label: 'Brazo / Muñ. I.' },
  espalda: { x: 130, y: 112, side: 'right', label: 'Zona Lumbar' },
  abdomen: { x: 130, y: 134, side: 'left', label: 'Abdomen' },
  cadera_d: { x: 114, y: 155, side: 'left', label: 'Cadera D.' },
  muslo_i: { x: 146, y: 185, side: 'right', label: 'Muslo / Isq. I.' },
  rodilla_d: { x: 116, y: 222, side: 'left', label: 'Rodilla D.' },
  rodilla_i: { x: 144, y: 222, side: 'right', label: 'Rodilla I.' },
  tobillo_d: { x: 116, y: 274, side: 'left', label: 'Tobillo D.' },
  tobillo_i: { x: 144, y: 274, side: 'right', label: 'Aquiles I.' },
  pie_d: { x: 116, y: 288, side: 'left', label: 'Pie D.' },
  pie_i: { x: 144, y: 288, side: 'right', label: 'Pie I.' },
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
 * RMAI v2 — Registro Médico Acoplado a ICC v2
 * RMAI_base = 0.40 * S_recencia + 0.25 * S_carga + 0.20 * S_recurrencia + 0.15 * S_regreso + B_sinergia
 * RMAI_v2   = clamp(0, 100, max(RMAI_base, P_agudo))
 */
export function calculateRMAI_v2(
  events: MedicalEventInput[],
  iccV2Score: number,
  matchesSinceLongAbsence: number | null,
  referenceDate: Date = new Date()
): RMAIOutput {
  let rawRecency = 0;
  let acuteFloor = 0;
  const zoneScore18m: Record<string, number> = {};

  for (const ev of events) {
    const evTime = new Date(ev.date.includes('T') ? ev.date : `${ev.date}T00:00:00Z`).getTime();
    const diffDaysVal = Math.max(0, (referenceDate.getTime() - evTime) / MS_PER_DAY);
    const monthsAgo = diffDaysVal / 30.44;
    const cfg = SEVERITY_CONFIG[ev.severity];

    rawRecency += cfg.base * Math.exp(-cfg.lambda * monthsAgo);

    if (monthsAgo <= 18 && cfg.recPts > 0 && ev.zone) {
      zoneScore18m[ev.zone] = (zoneScore18m[ev.zone] ?? 0) + cfg.recPts;
    }

    if (ev.isActive || (ev.severity === 'GRAVE' && diffDaysVal <= 21)) {
      acuteFloor = 60;
    }
  }

  const sRecencia = Math.min(100, rawRecency);
  const sCarga = Math.max(0, Math.min(100, Number.isFinite(iccV2Score) ? iccV2Score : 0));

  const zoneValues = Object.values(zoneScore18m);
  const maxZonePts = zoneValues.length > 0 ? Math.max(...zoneValues) : 0;
  const sRecurrencia =
    maxZonePts >= 4 ? 100 : maxZonePts === 3 ? 75 : maxZonePts === 2 ? 45 : 0;

  const sRegreso =
    matchesSinceLongAbsence === null
      ? 0
      : matchesSinceLongAbsence < 3
      ? 100
      : matchesSinceLongAbsence <= 5
      ? 50
      : 0;

  const sinergia =
    sRecencia >= 40 && sCarga >= 65
      ? Math.min(10, Math.round(((sRecencia - 40) * (sCarga - 65)) / 210))
      : 0;

  const breakdown = {
    recencia: +(sRecencia * 0.4).toFixed(1),
    cargaIcc: +(sCarga * 0.25).toFixed(1),
    recurrencia: +(sRecurrencia * 0.2).toFixed(1),
    regreso: +(sRegreso * 0.15).toFixed(1),
    sinergia,
  };

  const baseScore =
    breakdown.recencia +
    breakdown.cargaIcc +
    breakdown.recurrencia +
    breakdown.regreso +
    breakdown.sinergia;

  const finalScore = Math.round(Math.max(0, Math.min(100, Math.max(baseScore, acuteFloor))));
  const status: ClinicalStatus =
    finalScore >= 55 ? 'ALTO RIESGO' : finalScore >= 25 ? 'PRECAUCIÓN' : 'ÓPTIMO';

  const dominantReason =
    acuteFloor > 0
      ? 'Evento grave o baja reciente (<=21d)'
      : breakdown.recencia >= breakdown.cargaIcc && breakdown.recencia >= 15
      ? 'Historial reciente'
      : breakdown.cargaIcc >= 15
      ? `Carga ICC v2 elevada (${Math.round(sCarga)})`
      : breakdown.recurrencia >= 9
      ? 'Recurrencia en zona anatómica'
      : breakdown.regreso >= 7.5
      ? 'Regreso tras baja prolongada'
      : 'Apto competición';

  return {
    score: finalScore,
    status,
    dominantReason,
    acuteFloorApplied: acuteFloor > baseScore,
    breakdown,
  };
}

/**
 * RMAI v2 risk index wrapper compatible with PlayerMedicalProfile.
 * Couples S_carga directly to iccV2Score (falls back to mapped 30d hours when omitted).
 */
export function calculateMedicalRiskIndex(
  events: MedicalEventInput[],
  hoursLast30d: number,
  matchesSinceLongAbsence: number | null,
  referenceDate: Date = new Date(),
  iccV2Score?: number
): MedicalRiskResult {
  const safeHours = Number.isFinite(hoursLast30d) ? Math.max(0, hoursLast30d) : 0;
  const effectiveIcc =
    typeof iccV2Score === 'number' && Number.isFinite(iccV2Score)
      ? Math.max(0, Math.min(100, iccV2Score))
      : Math.max(0, Math.min(100, Math.round((safeHours / 22) * 100)));

  const rmai = calculateRMAI_v2(events, effectiveIcc, matchesSinceLongAbsence, referenceDate);

  const riskLabel: 'BAJO' | 'MEDIO' | 'ALTO' =
    rmai.status === 'ALTO RIESGO'
      ? 'ALTO'
      : rmai.status === 'PRECAUCIÓN'
      ? 'MEDIO'
      : 'BAJO';

  const clinicalStatusLong =
    rmai.status === 'ÓPTIMO'
      ? 'ÓPTIMO · APTO'
      : rmai.status === 'PRECAUCIÓN'
      ? 'PRECAUCIÓN'
      : 'ALTO RIESGO';

  return {
    score: rmai.score,
    status: rmai.status,
    riskLabel,
    motiveLabel: rmai.dominantReason,
    clinicalStatusLong,
    breakdown: {
      recencia: rmai.breakdown.recencia,
      carga: rmai.breakdown.cargaIcc,
      recurrencia: rmai.breakdown.recurrencia,
      regreso: rmai.breakdown.regreso,
      sinergia: rmai.breakdown.sinergia,
    },
    hoursLast30d: +safeHours.toFixed(1),
    iccV2Score: Math.round(effectiveIcc),
    acuteFloorApplied: rmai.acuteFloorApplied,
    matchesSinceLongAbsence,
  };
}

const ATP_GENERIC = 'https://www.atptour.com/en/news';
const WTA_GENERIC = 'https://www.wtatennis.com/news';

/**
 * 100% real documented own medical incidents (2022–2026) for all 26 players in the app.
 * Strictly distinguishes:
 * - RETIRO: mid-match official retirement
 * - BAJA: official pre-tournament / pre-match withdrawal
 * - MOLESTIA: reported on-court physical discomfort without withdrawal/retirement
 * Zero rival walkovers or invented/simulated records.
 */
const DOCUMENTED_HISTORY: Record<string, MedicalIncidentRecord[]> = {
  // ─────────────────────────── ATP (16) ───────────────────────────
  'Alexander Zverev': [
    {
      id: 'zver-2026-atpf',
      dateIso: '2026-11-20',
      dateLabel: '20 Nov 2026',
      year: 2026,
      month: 10,
      eventType: 'MOLESTIA',
      tournament: 'ATP Finals Turín',
      round: 'RR / Final',
      surface: 'Dura indoor',
      opponent: 'vs Arthur Fils · Carlos Alcaraz',
      diagnosis: 'Dolor crónico tobillo D. al sacar',
      specification:
        'Secuela recurrente de RG 2022 que reaparece aprox. cada 2 meses; alteró su mecánica de saque, pero completó el torneo y jugó la final (2-6, 6-7).',
      severity: 'LEVE',
      daysOut: 0,
      zoneId: 'tobillo_d',
      zoneLabel: 'Tobillo D.',
      sources: [
        {
          label: 'Tennis Now',
          url: 'https://tennisnow.com/zverev-hobbled-by-ankle-pain-in-latest-loss-to-alcaraz/',
        },
      ],
    },
    {
      id: 'zver-2026-ham',
      dateIso: '2026-05-15',
      dateLabel: '15 May 2026',
      year: 2026,
      month: 4,
      eventType: 'BAJA',
      tournament: 'Hamburg Open',
      round: 'Pre-torneo',
      surface: 'Arcilla',
      opponent: 'Sin rival (baja previa)',
      diagnosis: 'Problema lumbar / espalda',
      specification:
        'Última baja oficial por lesión antes de Roland Garros; desde entonces compitió de forma ininterrumpida hasta el cierre de 2026.',
      severity: 'ALERTA',
      daysOut: 9,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/zverev-hamburg-2026-withdrawal',
        },
      ],
    },
    {
      id: 'zver-2026-rot',
      dateIso: '2026-02-07',
      dateLabel: '07 Feb 2026',
      year: 2026,
      month: 1,
      eventType: 'BAJA',
      tournament: 'ABN AMRO Rotterdam',
      round: 'Pre-torneo',
      surface: 'Dura indoor',
      opponent: 'Sin rival (baja previa)',
      diagnosis: 'Molestia preventiva tobillo D.',
      specification:
        'Baja preventiva antes del inicio de Rotterdam por inflamación en el tobillo derecho operado en 2022.',
      severity: 'ALERTA',
      daysOut: 10,
      zoneId: 'tobillo_d',
      zoneLabel: 'Tobillo D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/zverev-2026-rotterdam-withdrawal',
        },
      ],
    },
    {
      id: 'zver-2024-wim',
      dateIso: '2024-07-06',
      dateLabel: '06 Jul 2024',
      year: 2024,
      month: 6,
      eventType: 'MOLESTIA',
      tournament: 'Wimbledon',
      round: '3ª Ronda',
      surface: 'Césped',
      opponent: 'vs Cameron Norrie',
      diagnosis: 'Edema óseo y cápsula rodilla I.',
      specification:
        'Caída cerca de la silla del juez al estirar la pierna; jugó 4ª ronda ante Taylor Fritz con movilidad limitada.',
      severity: 'LEVE',
      daysOut: 0,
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
      eventType: 'RETIRO',
      tournament: 'Roland Garros',
      round: 'Semifinal',
      surface: 'Arcilla',
      opponent: 'vs Rafael Nadal',
      diagnosis: 'Rotura triple ligamentos tobillo D.',
      specification:
        'Último retiro en pleno partido oficial (7-6(8), 6-6); cirugía de los 3 ligamentos laterales y fin de temporada 2022.',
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

  'Jannik Sinner': [
    {
      id: 'sinn-2026-surg',
      dateIso: '2026-11-24',
      dateLabel: '24 Nov 2026',
      year: 2026,
      month: 10,
      eventType: 'BAJA',
      tournament: 'Cierre de Temporada / Cirugía',
      round: 'Post-temporada',
      surface: 'Fuera de gira',
      opponent: 'Sin rival (artroscopia)',
      diagnosis: 'Artroscopia rodilla D. (ITBS)',
      specification:
        'Cirugía menor en Turku (Finlandia) con el Prof. Lasse Lempainen por síndrome de la banda iliotibial; baja confirmada para Aus Open 2027.',
      severity: 'GRAVE',
      daysOut: 60,
      isOngoing: true,
      zoneId: 'rodilla_d',
      zoneLabel: 'Rodilla D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/sinner-november-2026-surgery',
        },
      ],
    },
    {
      id: 'sinn-2026-uso',
      dateIso: '2026-08-24',
      dateLabel: '24 Ago 2026',
      year: 2026,
      month: 7,
      eventType: 'BAJA',
      tournament: 'US Open / ATP Finals',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión rodilla D. post-Wimbledon',
      specification:
        'Tras ausentarse de Montreal y Cincinnati, se bajó del US Open y en octubre cerró definitivamente su temporada 2026 (baja de Turín).',
      severity: 'GRAVE',
      daysOut: 92,
      zoneId: 'rodilla_d',
      zoneLabel: 'Rodilla D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/sinner-us-open-2026-withdrawal',
        },
      ],
    },
    {
      id: 'sinn-2024-mad',
      dateIso: '2024-05-01',
      dateLabel: '01 May 2024',
      year: 2024,
      month: 4,
      eventType: 'BAJA',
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
      zoneLabel: 'Cadera / Aductor',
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
      eventType: 'BAJA',
      tournament: 'Paris Masters',
      round: 'Octavos (baja)',
      surface: 'Dura indoor',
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
      ],
    },
  ],

  'Carlos Alcaraz': [
    {
      id: 'alca-2026-bcn',
      dateIso: '2026-04-16',
      dateLabel: '16 Abr 2026',
      year: 2026,
      month: 3,
      eventType: 'BAJA',
      tournament: 'Barcelona / RG / Wimbledon',
      round: '2ª Rda (baja)',
      surface: 'Arcilla / Césped',
      opponent: 'vs Otto Virtanen (inicio)',
      diagnosis: 'Lesión muñeca derecha',
      specification:
        'Sustentada ante Virtanen en Barcelona; causó baja en Madrid, Roma, Roland Garros, Queen’s y Wimbledon (~4 meses de recuperación).',
      severity: 'GRAVE',
      daysOut: 118,
      zoneId: 'muneca_d',
      zoneLabel: 'Muñeca D.',
      sources: [
        {
          label: 'Roland Garros',
          url: 'https://www.rolandgarros.com/en-us/article/withdraw-carlos-alcaraz-edition-2026-back-to-back-champion-careful-wrist',
        },
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/alcaraz-barcelona-2026-withdrawal-reaction',
        },
      ],
    },
    {
      id: 'alca-2024-mad',
      dateIso: '2024-04-09',
      dateLabel: '09 Abr 2024',
      year: 2024,
      month: 3,
      eventType: 'BAJA',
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
      zoneLabel: 'Brazo / Codo D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/alcaraz-rome-2024-withdrawal',
        },
      ],
    },
    {
      id: 'alca-2023-ao',
      dateIso: '2023-01-06',
      dateLabel: '06 Ene 2023',
      year: 2023,
      month: 0,
      eventType: 'BAJA',
      tournament: 'Australian Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión semimembranoso pierna D.',
      specification:
        'Distensión muscular en pretemporada tras movimiento forzado; ausencia completa en Melbourne.',
      severity: 'GRAVE',
      daysOut: 38,
      zoneId: 'muslo_i',
      zoneLabel: 'Muslo / Isq. I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/carlos-alcaraz-withdraws-from-2023-australian-open',
        },
      ],
    },
  ],

  'Novak Djokovic': [
    {
      id: 'djok-2026-mc',
      dateIso: '2026-03-27',
      dateLabel: '27 Mar 2026',
      year: 2026,
      month: 2,
      eventType: 'BAJA',
      tournament: 'Miami / Monte-Carlo Masters',
      round: 'Pre-torneo',
      surface: 'Dura / Arcilla',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión hombro derecho',
      specification:
        'Se bajó de Miami (15 Mar) y luego de Monte-Carlo (27 Mar) tras sentir dolor físico en la 4ª ronda de Indian Wells.',
      severity: 'ALERTA',
      daysOut: 32,
      zoneId: 'hombro_d',
      zoneLabel: 'Hombro D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/djokovic-monte-carlo-2026-withdrawal',
        },
        {
          label: 'Miami',
          url: 'https://www.atptour.com/en/news/djokovic-miami-2026-withdrawal',
        },
      ],
    },
    {
      id: 'djok-2025-ao',
      dateIso: '2025-01-24',
      dateLabel: '24 Ene 2025',
      year: 2025,
      month: 0,
      eventType: 'RETIRO',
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
      zoneLabel: 'Muslo / Isq. I.',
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
      eventType: 'BAJA',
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
      eventType: 'MOLESTIA',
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
      zoneLabel: 'Muslo / Isq. I.',
      sources: [
        {
          label: 'Guardian',
          url: 'https://www.theguardian.com/sport/2025/jan/24/novak-djokovic-retires-hurt-from-australian-open-semi-final-after-losing-first-set-to-alexander-zverev',
        },
      ],
    },
  ],

  'Ben Shelton': [
    {
      id: 'shel-2025-uso',
      dateIso: '2025-08-29',
      dateLabel: '29 Ago 2025',
      year: 2025,
      month: 7,
      eventType: 'RETIRO',
      tournament: 'US Open',
      round: '3ª Ronda',
      surface: 'Dura',
      opponent: 'vs Adrian Mannarino',
      diagnosis: 'Lesión hombro izquierdo',
      specification:
        'Primer retiro en pleno partido de su carrera profesional; dolor agudo al inicio del 4º set (3-6, 6-3, 4-6, 6-4 ret.).',
      severity: 'GRAVE',
      daysOut: 28,
      zoneId: 'hombro_i',
      zoneLabel: 'Hombro I.',
      sources: [
        {
          label: 'US Open',
          url: 'https://www.usopen.org/en_US/news/articles/2025-08-29/grateful_ben_shelton_finds_positives_amid_2025_us_open_retirement.html',
        },
      ],
    },
  ],

  'Taylor Fritz': [
    {
      id: 'frit-2026-eas',
      dateIso: '2026-06-23',
      dateLabel: '23 Jun 2026',
      year: 2026,
      month: 5,
      eventType: 'BAJA',
      tournament: 'Eastbourne International',
      round: 'Pre-partido',
      surface: 'Césped',
      opponent: 'Sin rival (baja previa)',
      diagnosis: 'Precaución física / tendinitis rodilla',
      specification:
        'Baja previa a su debut defendiendo título como 4 veces campeón para llegar recuperado a Wimbledon.',
      severity: 'ALERTA',
      daysOut: 7,
      zoneId: 'rodilla_d',
      zoneLabel: 'Rodilla D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/fritz-eastbourne-2026-withdrawal',
        },
      ],
    },
    {
      id: 'frit-2026-mc',
      dateIso: '2026-03-31',
      dateLabel: '31 Mar 2026',
      year: 2026,
      month: 2,
      eventType: 'BAJA',
      tournament: 'Monte-Carlo / Múnich',
      round: 'Pre-torneo',
      surface: 'Arcilla',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Tendinitis rotuliana crónica',
      specification:
        'Baja consecutiva en Monte-Carlo y Múnich por sobrecarga rotuliana tras la gira de Miami.',
      severity: 'ALERTA',
      daysOut: 21,
      zoneId: 'rodilla_d',
      zoneLabel: 'Rodilla D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/fritz-monte-carlo-2026-withdrawal',
        },
      ],
    },
    {
      id: 'frit-2026-ao',
      dateIso: '2026-01-26',
      dateLabel: '26 Ene 2026',
      year: 2026,
      month: 0,
      eventType: 'MOLESTIA',
      tournament: 'Australian Open',
      round: '4ª Ronda',
      surface: 'Dura',
      opponent: 'vs Lorenzo Musetti',
      diagnosis: 'Tendinitis rodilla y molestia oblicua',
      specification:
        'Compitió con dolor rotuliano y distensión oblicua sin retirarse hasta caer en octavos de Melbourne.',
      severity: 'LEVE',
      daysOut: 0,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/fritz-australian-open-2026-r4-reaction',
        },
      ],
    },
  ],

  'Daniil Medvedev': [
    {
      id: 'medv-2025-bej',
      dateIso: '2025-09-30',
      dateLabel: '30 Sep 2025',
      year: 2025,
      month: 8,
      eventType: 'RETIRO',
      tournament: 'China Open Beijing',
      round: 'Semifinal',
      surface: 'Dura',
      opponent: 'vs Learner Tien',
      diagnosis: 'Calambres severos generalizados',
      specification:
        'Calambres en manos, piernas, glúteos y abdomen por calor/humedad; retiro en 5-7, 7-5, 4-0. ATP revocó multa del juez.',
      severity: 'ALERTA',
      daysOut: 7,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'Express',
          url: 'https://www.express.co.uk/sport/tennis/2115237/Daniil-Medvedev-umpire-retire-Learner-Tien',
        },
      ],
    },
  ],

  'Alex de Minaur': [
    {
      id: 'demi-2026-bej',
      dateIso: '2026-10-06',
      dateLabel: '06 Oct 2026',
      year: 2026,
      month: 9,
      eventType: 'RETIRO',
      tournament: 'China Open Beijing',
      round: 'Final',
      surface: 'Dura',
      opponent: 'vs Novak Djokovic',
      diagnosis: 'Lesión ingle / aductor',
      specification:
        'Retiro en pleno partido durante la final en Pekín mientras cedía 7-6(3), 1-0 frente a Djokovic.',
      severity: 'GRAVE',
      daysOut: 18,
      zoneId: 'cadera_d',
      zoneLabel: 'Cadera / Aductor',
      sources: [
        {
          label: 'Tennis AU',
          url: 'https://www.tennis.com.au/fan-zone/news/2026/10/06/de-minaur-djokovic-china-open-beijing-final-injury',
        },
      ],
    },
  ],

  'Jakub Mensik': [
    {
      id: 'mens-2026-par',
      dateIso: '2026-10-29',
      dateLabel: '29 Oct 2026',
      year: 2026,
      month: 9,
      eventType: 'BAJA',
      tournament: 'Rolex Paris Masters',
      round: 'Pre-torneo',
      surface: 'Dura indoor',
      opponent: 'vs Adrian Mannarino (Viena)',
      diagnosis: 'Traumatismo craneal por caída',
      specification:
        'Baja oficial en París por precaución médica tras sufrir una caída dura frente a Mannarino en el torneo de Viena.',
      severity: 'ALERTA',
      daysOut: 14,
      zoneId: 'cabeza',
      zoneLabel: 'Cabeza / Ojo',
      sources: [
        {
          label: 'Dongqiudi',
          url: 'https://m.dongqiudi.com/en/news/106731',
        },
      ],
    },
    {
      id: 'mens-2026-ao',
      dateIso: '2026-01-25',
      dateLabel: '25 Ene 2026',
      year: 2026,
      month: 0,
      eventType: 'BAJA',
      tournament: 'Australian Open',
      round: 'Octavos (baja)',
      surface: 'Dura',
      opponent: 'vs Novak Djokovic',
      diagnosis: 'Lesión músculo abdominal',
      specification:
        'Baja previa al cruce de 4ª ronda en Melbourne; también se perdió la eliminatoria de Copa Davis.',
      severity: 'ALERTA',
      daysOut: 21,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/mensik-australian-open-2026-withdrawal',
        },
      ],
    },
  ],

  'Casper Ruud': [
    {
      id: 'ruud-2026-cin',
      dateIso: '2026-08-14',
      dateLabel: '14 Ago 2026',
      year: 2026,
      month: 7,
      eventType: 'RETIRO',
      tournament: 'Cincinnati Open',
      round: '2ª Ronda',
      surface: 'Dura',
      opponent: "vs Christopher O'Connell",
      diagnosis: 'Dolor lumbar y tronco',
      specification:
        'Retiro en pleno partido (7-5, 1-2 abajo) por dolor agudo en espalda baja; posteriormente causó baja en US Open 2026.',
      severity: 'GRAVE',
      daysOut: 28,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/es/scores/stats-centre/live/2026/422/MS051',
        },
      ],
    },
  ],

  'Andrey Rublev': [
    {
      id: 'rubl-2025-mc',
      dateIso: '2025-04-09',
      dateLabel: '09 Abr 2025',
      year: 2025,
      month: 3,
      eventType: 'MOLESTIA',
      tournament: 'Monte-Carlo Masters',
      round: '2ª Ronda',
      surface: 'Arcilla',
      opponent: 'vs Gaël Monfils',
      diagnosis: 'Molestia física con analgesia',
      specification:
        'Disputó el inicio de la gira de arcilla bajo fuerte medicación analgésica sin llegar a retirarse ni causar baja.',
      severity: 'LEVE',
      daysOut: 0,
      zoneId: 'hombro_d',
      zoneLabel: 'Hombro D.',
      sources: [
        {
          label: 'EssentiallySports',
          url: 'https://www.essentiallysports.com/tennis-news-andrey-rublev-takes-horse-dose-of-painkillers-at-monte-carlo-opener/',
        },
      ],
    },
  ],

  'Hubert Hurkacz': [
    {
      id: 'hurk-2025-wim',
      dateIso: '2025-07-02',
      dateLabel: '02 Jul 2025',
      year: 2025,
      month: 6,
      eventType: 'BAJA',
      tournament: 'Wimbledon / Cierre 2025',
      round: 'Pre-torneo',
      surface: 'Césped',
      opponent: 'Sin rival (2ª cirugía)',
      diagnosis: 'Inflamación sinovial rodilla D.',
      specification:
        'Segunda artroscopia de rodilla derecha por membrana sinovial; baja de Wimbledon, US Open y cierre definitivo de 2025.',
      severity: 'GRAVE',
      daysOut: 180,
      zoneId: 'rodilla_d',
      zoneLabel: 'Rodilla D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/hurkacz-wimbledon-2025-withdrawal',
        },
        {
          label: 'Cierre 2025',
          url: 'https://www.atptour.com/en/news/hurkacz-shuts-down-his-2025-season',
        },
      ],
    },
    {
      id: 'hurk-2024-wim',
      dateIso: '2024-07-04',
      dateLabel: '04 Jul 2024',
      year: 2024,
      month: 6,
      eventType: 'RETIRO',
      tournament: 'Wimbledon',
      round: '2ª Ronda',
      surface: 'Césped',
      opponent: 'vs Arthur Fils',
      diagnosis: 'Desgarro menisco rodilla D.',
      specification:
        'Caída en volea de estirada en el tiebreak del 4º set; primera artroscopia y ausencia en los Juegos de París 2024.',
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

  'Stefanos Tsitsipas': [
    {
      id: 'tsit-2025-wim',
      dateIso: '2025-06-30',
      dateLabel: '30 Jun 2025',
      year: 2025,
      month: 5,
      eventType: 'RETIRO',
      tournament: 'Wimbledon',
      round: '1ª Ronda',
      surface: 'Césped',
      opponent: 'vs Valentin Royer',
      diagnosis: 'Dolor lumbar severo crónico',
      specification:
        'Retiro en pleno debut en Wimbledon por espalda; tras el US Open estuvo 2 días sin caminar y cerró su temporada en octubre.',
      severity: 'GRAVE',
      daysOut: 120,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'Field Level',
          url: 'https://fieldlevelmedia.com/atp-tour/stefanos-tsitsipas-considered-retirement-during-injury-plagued-2025/',
        },
      ],
    },
  ],

  'Matteo Berrettini': [
    {
      id: 'berr-2026-par',
      dateIso: '2026-11-28',
      dateLabel: '28 Nov 2026',
      year: 2026,
      month: 10,
      eventType: 'BAJA',
      tournament: 'Copa Davis / Aus Open 2027',
      round: 'Post-temporada',
      surface: 'Dura indoor',
      opponent: 'vs Carlos Alcaraz (baja)',
      diagnosis: 'Lesión persistente codo / brazo D.',
      specification:
        'Problemas de codo en el tramo final de 2026 (París y Copa Davis); baja médica confirmada para Aus Open 2027.',
      severity: 'ALERTA',
      daysOut: 50,
      isOngoing: true,
      zoneId: 'codo_d',
      zoneLabel: 'Brazo / Codo D.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/berrettini-australian-open-2027-withdrawal',
        },
      ],
    },
    {
      id: 'berr-2026-rg',
      dateIso: '2026-06-03',
      dateLabel: '03 Jun 2026',
      year: 2026,
      month: 5,
      eventType: 'RETIRO',
      tournament: 'Roland Garros',
      round: 'Cuartos de final',
      surface: 'Arcilla',
      opponent: 'vs Matteo Arnaldi',
      diagnosis: 'Lesión cadera derecha',
      specification:
        'Retiro en pleno partido de cuartos en París (5-7, 2-5); estudios descartaron desgarro grave.',
      severity: 'ALERTA',
      daysOut: 14,
      zoneId: 'cadera_d',
      zoneLabel: 'Cadera / Aductor',
      sources: [
        {
          label: 'Roland Garros',
          url: 'https://www.rolandgarros.com/en-us/article/2026-edition-berrettini-retires-to-send-arnaldi-into-semis',
        },
      ],
    },
    {
      id: 'berr-2026-ao',
      dateIso: '2026-01-14',
      dateLabel: '14 Ene 2026',
      year: 2026,
      month: 0,
      eventType: 'BAJA',
      tournament: 'Australian Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Molestia abdominal persistente',
      specification:
        'Baja previa al primer Grand Slam del año retrasando su debut oficial hasta febrero en Buenos Aires.',
      severity: 'ALERTA',
      daysOut: 26,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/buenos-aires-2026-tuesday-report',
        },
      ],
    },
    {
      id: 'berr-2025-rom',
      dateIso: '2025-05-12',
      dateLabel: '12 May 2025',
      year: 2025,
      month: 4,
      eventType: 'RETIRO',
      tournament: 'Internazionali d’Italia (Roma)',
      round: '3ª Ronda',
      surface: 'Arcilla',
      opponent: 'vs Casper Ruud',
      diagnosis: 'Recaída física / abdominal',
      specification:
        'Segundo retiro consecutivo en arcilla (tras Madrid vs Draper); abandonó llorando en el primer set.',
      severity: 'GRAVE',
      daysOut: 35,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'Puntodebreak',
          url: 'https://www.puntodebreak.com/en/2025/05/12/this-was-berrettinis-withdrawal-amidst-tears-i-dont-deserve-it',
        },
      ],
    },
    {
      id: 'berr-2023-uso',
      dateIso: '2023-08-31',
      dateLabel: '31 Ago 2023',
      year: 2023,
      month: 7,
      eventType: 'RETIRO',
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
      eventType: 'BAJA',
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
  ],

  'Giovanni Mpetshi': [
    {
      id: 'mpet-2026-mon',
      dateIso: '2026-02-03',
      dateLabel: '03 Feb 2026',
      year: 2026,
      month: 1,
      eventType: 'RETIRO',
      tournament: 'Open Sud de France (Montpellier)',
      round: '1ª Ronda',
      surface: 'Dura indoor',
      opponent: 'vs Arthur Gea',
      diagnosis: 'Traumatismo ocular (pelotazo)',
      specification:
        'En una volea de revés la pelota rebotó en su raqueta directo al ojo izquierdo; retiro tras perder 3-6 el primer set.',
      severity: 'ALERTA',
      daysOut: 14,
      zoneId: 'cabeza',
      zoneLabel: 'Cabeza / Ojo',
      sources: [
        {
          label: '7NEWS',
          url: 'https://7news.com.au/sport/tennis/tennis-star-giovanni-mpetshi-perricard-forced-to-retire-after-copping-a-ball-to-the-eye-c-21511452',
        },
      ],
    },
  ],

  'Jack Draper': [
    {
      id: 'drap-2026-end',
      dateIso: '2026-09-10',
      dateLabel: '10 Sep 2026',
      year: 2026,
      month: 8,
      eventType: 'BAJA',
      tournament: 'Cierre de Temporada 2026',
      round: 'Pre-torneo',
      surface: 'Fuera de gira',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Edema óseo persistente brazo I.',
      specification:
        'Se perdió los 4 Grand Slams de 2026 y en septiembre cerró la temporada para sanar el brazo; tampoco jugará Aus Open 2027.',
      severity: 'GRAVE',
      daysOut: 120,
      isOngoing: true,
      zoneId: 'muneca_i',
      zoneLabel: 'Brazo / Muñ. I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/draper-announcement-september-2026',
        },
      ],
    },
    {
      id: 'drap-2026-wim',
      dateIso: '2026-06-29',
      dateLabel: '29 Jun 2026',
      year: 2026,
      month: 5,
      eventType: 'BAJA',
      tournament: 'Wimbledon',
      round: '1ª Ronda (baja)',
      surface: 'Césped',
      opponent: 'vs Taylor Fritz',
      diagnosis: 'Molestia física / rodilla y brazo',
      specification:
        'Baja oficial horas antes de su debut en Wimbledon frente a Taylor Fritz.',
      severity: 'ALERTA',
      daysOut: 35,
      zoneId: 'rodilla_i',
      zoneLabel: 'Rodilla I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/draper-wimbledon-2026-withdrawal',
        },
      ],
    },
    {
      id: 'drap-2026-bcn',
      dateIso: '2026-04-13',
      dateLabel: '13 Abr 2026',
      year: 2026,
      month: 3,
      eventType: 'RETIRO',
      tournament: 'Barcelona Open',
      round: '1ª Ronda',
      surface: 'Arcilla',
      opponent: 'vs Tomás Etcheverry',
      diagnosis: 'Recaída física en brazo izquierdo',
      specification:
        'Retiro en pleno partido en su regreso sobre polvo de ladrillo.',
      severity: 'GRAVE',
      daysOut: 28,
      zoneId: 'muneca_i',
      zoneLabel: 'Brazo / Muñ. I.',
      sources: [
        {
          label: 'ATP Tour',
          url: 'https://www.atptour.com/en/news/draper-barcelona-2026-monday-retirement',
        },
      ],
    },
    {
      id: 'drap-2023-rg',
      dateIso: '2023-05-29',
      dateLabel: '29 May 2023',
      year: 2023,
      month: 4,
      eventType: 'RETIRO',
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

  // ─────────────────────────── WTA (10) ───────────────────────────
  'Aryna Sabalenka': [
    {
      id: 'saba-2026-stu',
      dateIso: '2026-04-14',
      dateLabel: '14 Abr 2026',
      year: 2026,
      month: 3,
      eventType: 'BAJA',
      tournament: 'Porsche Tennis Stuttgart',
      round: 'Pre-torneo',
      surface: 'Arcilla indoor',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión física / desgaste de gira',
      specification:
        'Baja oficial antes del debut en Stuttgart; semanas después en Roma pidió MTO por dolor lumbar/cadera.',
      severity: 'ALERTA',
      daysOut: 14,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4484911/sabalenka-pulls-out-of-stuttgart-with-an-injury',
        },
      ],
    },
    {
      id: 'saba-2025-bej',
      dateIso: '2025-09-17',
      dateLabel: '17 Sep 2025',
      year: 2025,
      month: 8,
      eventType: 'BAJA',
      tournament: 'China Open Beijing',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión menor post-US Open',
      specification:
        'La entonces Nº1 mundial se bajó del WTA 1000 de Pekín tras conquistar el US Open para recuperarse.',
      severity: 'LEVE',
      daysOut: 14,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4364128/world-no-1-sabalenka-withdraws-from-beijing-due-to-injury',
        },
      ],
    },
    {
      id: 'saba-2024-wim',
      dateIso: '2024-06-22',
      dateLabel: '22 Jun 2024',
      year: 2024,
      month: 5,
      eventType: 'RETIRO',
      tournament: 'Berlín / Wimbledon',
      round: 'Cuartos / Pre-WIM',
      surface: 'Césped',
      opponent: 'vs Anna Kalinskaya',
      diagnosis: 'Lesión redondo mayor hombro D.',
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

  'Iga Swiatek': [
    {
      id: 'swia-2026-nin',
      dateIso: '2026-10-12',
      dateLabel: '12 Oct 2026',
      year: 2026,
      month: 9,
      eventType: 'BAJA',
      tournament: 'Ningbo Open / Cierre 2026',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión muslo izquierdo',
      specification:
        'Molestia arrastrada en la semifinal de Wuhan (vs Chwalińska); causó baja en Ningbo y cerró su temporada 2026.',
      severity: 'ALERTA',
      daysOut: 45,
      zoneId: 'muslo_i',
      zoneLabel: 'Muslo / Isq. I.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4595282/swiatek-withdraws-from-ningbo-open-with-thigh-injury',
        },
      ],
    },
  ],

  'Coco Gauff': [
    {
      id: 'gauf-2026-wuh',
      dateIso: '2026-10-05',
      dateLabel: '05 Oct 2026',
      year: 2026,
      month: 9,
      eventType: 'BAJA',
      tournament: 'Wuhan Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (fatiga aguda)',
      diagnosis: 'Fatiga física extrema post-Pekín',
      specification:
        'Tras sufrir agotamiento en cancha en Pekín, renunció a defender el título de Wuhan para recuperarse.',
      severity: 'LEVE',
      daysOut: 14,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'JWS',
          url: 'https://justwomenssports.com/reads/coco-gauff-withdraws-wuhan-open-2026/',
        },
      ],
    },
    {
      id: 'gauf-2026-iw',
      dateIso: '2026-03-08',
      dateLabel: '08 Mar 2026',
      year: 2026,
      month: 2,
      eventType: 'RETIRO',
      tournament: 'Indian Wells Open',
      round: '3ª Ronda',
      surface: 'Dura',
      opponent: 'vs Alexandra Eala',
      diagnosis: 'Lesión nerviosa brazo izquierdo',
      specification:
        'Segundo retiro de su carrera; cedió 2-6, 0-2 tras sentir ardor intenso en el antebrazo izquierdo.',
      severity: 'ALERTA',
      daysOut: 12,
      zoneId: 'muneca_i',
      zoneLabel: 'Brazo / Muñ. I.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4464840/eala-through-to-indian-wells-fourth-round-as-gauff-retires-with-left-arm-injury',
        },
      ],
    },
  ],

  'Elena Rybakina': [
    {
      id: 'ryba-2026-fin',
      dateIso: '2026-10-31',
      dateLabel: '31 Oct 2026',
      year: 2026,
      month: 9,
      eventType: 'BAJA',
      tournament: 'WTA Finals',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Cuadro viral y fatiga severa',
      specification:
        'La Nº1 mundial se bajó en la víspera de defender el título de WTA Finals; reemplazada por Marta Kostyuk.',
      severity: 'ALERTA',
      daysOut: 21,
      zoneId: 'cuello',
      zoneLabel: 'Cuello',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4606105/elena-rybakina-medically-withdraws-from-2026-wta-finals-at-indian-wells',
        },
      ],
    },
    {
      id: 'ryba-2026-tok',
      dateIso: '2026-10-22',
      dateLabel: '22 Oct 2026',
      year: 2026,
      month: 9,
      eventType: 'BAJA',
      tournament: 'Pan Pacific Open (Tokio)',
      round: 'Cuartos (baja)',
      surface: 'Dura',
      opponent: 'vs Leylah Fernandez',
      diagnosis: 'Inflamación cervical / cuello',
      specification:
        'Baja previa a los cuartos de final de Tokio por dolor e inflamación en el cuello.',
      severity: 'ALERTA',
      daysOut: 8,
      zoneId: 'cuello',
      zoneLabel: 'Cuello',
      sources: [
        {
          label: 'JWS',
          url: 'https://justwomenssports.com/reads/elena-rybakina-injury-withdraw-tokyo-pan-pacific-open-2026/',
        },
      ],
    },
    {
      id: 'ryba-2024-uso',
      dateIso: '2024-08-29',
      dateLabel: '29 Ago 2024',
      year: 2024,
      month: 7,
      eventType: 'BAJA',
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

  'Jessica Pegula': [
    {
      id: 'pegu-2026-bej',
      dateIso: '2026-09-25',
      dateLabel: '25 Sep 2026',
      year: 2026,
      month: 8,
      eventType: 'BAJA',
      tournament: 'Singapore / China Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Molestia lumbar y fatiga',
      specification:
        'Baja de Singapur y Pekín tras las semifinales del US Open para recuperar la espalda antes de volver en Wuhan.',
      severity: 'LEVE',
      daysOut: 18,
      zoneId: 'espalda',
      zoneLabel: 'Zona Lumbar',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4590642/back-to-normal-pegula-ready-for-late-season-push-in-wuhan',
        },
      ],
    },
    {
      id: 'pegu-2026-atx',
      dateIso: '2026-02-24',
      dateLabel: '24 Feb 2026',
      year: 2026,
      month: 1,
      eventType: 'BAJA',
      tournament: 'ATX Open Austin',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión rodilla izquierda',
      specification:
        'Baja para defender el título de Austin días después de coronarse campeona en Dubái.',
      severity: 'ALERTA',
      daysOut: 14,
      zoneId: 'rodilla_i',
      zoneLabel: 'Rodilla I.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4456528/pegula-pulls-out-of-atx-open-with-left-knee-injury',
        },
      ],
    },
    {
      id: 'pegu-2024-fin',
      dateIso: '2024-11-06',
      dateLabel: '06 Nov 2024',
      year: 2024,
      month: 10,
      eventType: 'BAJA',
      tournament: 'WTA Finals Riad',
      round: 'Round Robin (baja)',
      surface: 'Dura indoor',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Dolor agudo rodilla izquierda',
      specification:
        'Baja antes de su tercer partido del grupo en Riad por limitación severa de movilidad.',
      severity: 'ALERTA',
      daysOut: 30,
      zoneId: 'rodilla_i',
      zoneLabel: 'Rodilla I.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4164031/pegula-withdraws-from-wta-finals-with-injury-kasatkina-in-as-alternate',
        },
      ],
    },
  ],

  'Qinwen Zheng': [
    {
      id: 'zhen-2026-end',
      dateIso: '2026-10-19',
      dateLabel: '19 Oct 2026',
      year: 2026,
      month: 9,
      eventType: 'BAJA',
      tournament: 'Wuhan / Osaka / Tokio / HK',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (cierre 2026)',
      diagnosis: 'Lesión hombro derecho',
      specification:
        'Tras ganar 7 partidos y el título en Pekín, la sobrecarga desencadenó una lesión de hombro que cerró su año 2026.',
      severity: 'ALERTA',
      daysOut: 60,
      zoneId: 'hombro_d',
      zoneLabel: 'Hombro D.',
      sources: [
        {
          label: 'Xinhua',
          url: 'https://english.news.cn/20261019/bafb631bcc2342b4bf6985ce4245dcce/c.html',
        },
      ],
    },
    {
      id: 'zhen-2026-ao',
      dateIso: '2026-01-08',
      dateLabel: '08 Ene 2026',
      year: 2026,
      month: 0,
      eventType: 'BAJA',
      tournament: 'Australian Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (rehabilitación)',
      diagnosis: 'Recuperación artroscopia codo D.',
      specification:
        'Anunció su baja en Melbourne para completar el alta de la cirugía de codo realizada en julio de 2025.',
      severity: 'ALERTA',
      daysOut: 28,
      zoneId: 'codo_d',
      zoneLabel: 'Brazo / Codo D.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4430881/qinwen-zheng-withdraws-from-2026-australian-open-kudermetova-main-draw',
        },
      ],
    },
    {
      id: 'zhen-2025-bej',
      dateIso: '2025-09-29',
      dateLabel: '29 Sep 2025',
      year: 2025,
      month: 8,
      eventType: 'RETIRO',
      tournament: 'China Open Beijing',
      round: '3ª Ronda',
      surface: 'Dura',
      opponent: 'vs Linda Noskova',
      diagnosis: 'Recaída codo derecho post-cirugía',
      specification:
        'Retiro en pleno partido durante su primer torneo tras la artroscopia de julio de 2025; cerró el año.',
      severity: 'GRAVE',
      daysOut: 100,
      zoneId: 'codo_d',
      zoneLabel: 'Brazo / Codo D.',
      sources: [
        {
          label: 'China Open',
          url: 'https://www.chinaopen.com/en/contents/353/541.html',
        },
      ],
    },
  ],

  'Mirra Andreeva': [
    {
      id: 'andr-2024-mia',
      dateIso: '2024-03-18',
      dateLabel: '18 Mar 2024',
      year: 2024,
      month: 2,
      eventType: 'BAJA',
      tournament: 'Miami Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Tendinitis en el brazo derecho',
      specification:
        'Baja preventiva del WTA 1000 de Miami por tendinitis de sobrecarga; sin lesiones graves en 2025–2026.',
      severity: 'LEVE',
      daysOut: 20,
      zoneId: 'codo_d',
      zoneLabel: 'Brazo / Codo D.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/3931623/arm-tendonitis-forces-mirra-andreeva-out-of-miami',
        },
      ],
    },
  ],

  'Madison Keys': [
    {
      id: 'keys-2025-dub',
      dateIso: '2025-02-14',
      dateLabel: '14 Feb 2025',
      year: 2025,
      month: 1,
      eventType: 'BAJA',
      tournament: 'Dubai Championships',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión de pierna post-Aus Open',
      specification:
        'Baja del WTA 1000 de Dubái poco después de ganar su primer Grand Slam en Melbourne 2025.',
      severity: 'ALERTA',
      daysOut: 20,
      zoneId: 'muslo_i',
      zoneLabel: 'Muslo / Isq. I.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4212051/australian-open-champion-keys-withdraws-from-dubai-with-leg-injury',
        },
      ],
    },
  ],

  'Jasmine Paolini': [
    {
      id: 'paol-2026-cin',
      dateIso: '2026-08-10',
      dateLabel: '10 Ago 2026',
      year: 2026,
      month: 7,
      eventType: 'BAJA',
      tournament: 'DC / Toronto / Cincinnati Open',
      round: 'Pre-torneo',
      surface: 'Dura',
      opponent: 'Sin rival (baja médica)',
      diagnosis: 'Lesión pie izquierdo',
      specification:
        'Baja sucesiva en Washington, Toronto y Cincinnati (donde defendía final) para llegar apta al US Open 2026.',
      severity: 'ALERTA',
      daysOut: 32,
      zoneId: 'pie_i',
      zoneLabel: 'Pie I.',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4556337/karolina-muchova-2025-finalist-jasmine-paolini-to-miss-cincinnati-open-with-injuries',
        },
      ],
    },
  ],

  'Naomi Osaka': [
    {
      id: 'osak-2026-uso',
      dateIso: '2026-09-06',
      dateLabel: '06 Sep 2026',
      year: 2026,
      month: 8,
      eventType: 'MOLESTIA',
      tournament: 'US Open',
      round: 'Cuadro principal',
      surface: 'Dura',
      opponent: 'En torneo (compitió)',
      diagnosis: 'Tendinopatía Aquiles izquierdo',
      specification:
        'Molestia persistente desde la gira de césped; no se retiró y logró completar una profunda actuación en Nueva York.',
      severity: 'LEVE',
      daysOut: 0,
      zoneId: 'tobillo_i',
      zoneLabel: 'Tobillo / Aquiles I.',
      sources: [
        {
          label: 'US Open',
          url: 'https://www.usopen.org/en_US/news/articles/2026-09-06/naomi_osaka_explains_nagging_achilles_injury_at_2026_us_open.html',
        },
      ],
    },
    {
      id: 'osak-2026-ao',
      dateIso: '2026-01-24',
      dateLabel: '24 Ene 2026',
      year: 2026,
      month: 0,
      eventType: 'BAJA',
      tournament: 'Australian Open',
      round: 'Octavos (baja)',
      surface: 'Dura',
      opponent: 'vs Iga Swiatek',
      diagnosis: 'Lesión abdominal izquierda',
      specification:
        'Baja previa al duelo de 4ª ronda ante Świątek tras molestias sufridas en 3ª ronda (vs Cîrstea); también se perdió Doha y Dubái.',
      severity: 'ALERTA',
      daysOut: 28,
      zoneId: 'abdomen',
      zoneLabel: 'Abdomen',
      sources: [
        {
          label: 'WTA',
          url: 'https://www.wtatennis.com/news/4438928/osaka-withdraws-from-australian-open-inglis-advances-to-round-of-16',
        },
      ],
    },
    {
      id: 'osak-2025-osa',
      dateIso: '2025-10-16',
      dateLabel: '16 Oct 2025',
      year: 2025,
      month: 9,
      eventType: 'BAJA',
      tournament: 'Japan Open Osaka',
      round: 'Cuartos (baja)',
      surface: 'Dura',
      opponent: 'vs Jaqueline Cristian',
      diagnosis: 'Lesión muslo izquierdo',
      specification:
        'Sufrida en 2ª ronda ante Suzan Lamens; baja antes de cuartos y cierre anticipado de su temporada 2025.',
      severity: 'ALERTA',
      daysOut: 40,
      zoneId: 'muslo_i',
      zoneLabel: 'Muslo / Isq. I.',
      sources: [
        {
          label: 'SuperSport',
          url: 'https://supersport.com/hereforher/news/952fd8b4-c221-45c1-9a81-b746abda61f2/osaka-pulls-out-of-japan-open-quarterfinals-with-injury',
        },
      ],
    },
    {
      id: 'osak-2025-ao',
      dateIso: '2025-01-17',
      dateLabel: '17 Ene 2025',
      year: 2025,
      month: 0,
      eventType: 'RETIRO',
      tournament: 'Auckland / Australian Open',
      round: 'Final / 3ª Ronda',
      surface: 'Dura',
      opponent: 'vs Belinda Bencic',
      diagnosis: 'Distensión abdominal recurrente',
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
  absenceEventsAsc: MedicalIncidentRecord[],
  refIso: string
): {
  intervals: InjuryFreeInterval[];
  longestStreakDays: number;
} {
  const intervals: InjuryFreeInterval[] = [];
  let cursorIso = TIMELINE_START_ISO;
  let prevEventId: string | null = null;

  for (const ev of absenceEventsAsc) {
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
  return { intervals, longestStreakDays };
}

export function getPlayerMedicalProfile(
  player: PlayerRecord,
  hoursLast30d: number = 0,
  referenceDate: Date = new Date('2026-12-27T12:00:00Z'),
  iccV2Score?: number
): PlayerMedicalProfile {
  const documented = DOCUMENTED_HISTORY[player.identity.officialName] ?? [];
  const events: MedicalIncidentRecord[] = [...documented];

  // Append any real OWN Retired/Walkover matches present in the player's match feed
  // Zero contamination by rivals: rival retirements/walkovers (m.won === true) are strictly excluded!
  for (const m of player.matches) {
    if ((m.status !== 'Retired' && m.status !== 'Walkover') || m.won) continue;
    const id = `match-${m.matchId}`;
    if (events.some((e) => e.id === id)) continue;
    const dateIso = m.date.slice(0, 10);
    // Avoid duplicating an event already documented within 3 days
    const dup = events.some((e) => Math.abs(diffDays(e.dateIso, dateIso)) <= 3 && e.eventType !== 'MOLESTIA');
    if (dup) continue;
    const d = new Date(`${dateIso}T00:00:00Z`);
    events.push({
      id,
      dateIso,
      dateLabel: formatShortDate(dateIso),
      year: d.getUTCFullYear(),
      month: d.getUTCMonth(),
      eventType: m.status === 'Retired' ? 'RETIRO' : 'BAJA',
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

  const retiros = eventsDesc.filter((e) => e.eventType === 'RETIRO');
  const bajas = eventsDesc.filter((e) => e.eventType === 'BAJA');
  const molestias = eventsDesc.filter((e) => e.eventType === 'MOLESTIA');
  const absencesDesc = eventsDesc.filter((e) => e.eventType === 'RETIRO' || e.eventType === 'BAJA');
  const absencesAsc = eventsAsc.filter((e) => e.eventType === 'RETIRO' || e.eventType === 'BAJA');

  const totalDaysOut = absencesDesc.reduce((acc, e) => acc + e.daysOut, 0);

  // Deduplicate anatomical nodes per zone keeping highest severity (and latest year on tie)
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
        eventType: ev.eventType,
        x: coords.x,
        y: coords.y,
        side: coords.side,
      });
    }
  }

  const refIso = referenceDate.toISOString().slice(0, 10);
  const lastAbsence = absencesDesc[0] ?? null;
  const lastDiscomfort = molestias[0] ?? null;
  const lastRetirement = retiros[0] ?? null;

  // Check if player has an active ongoing injury/surgery recovery
  const isCurrentlyOut = Boolean(
    absencesDesc.some((e) => {
      if (e.isOngoing) return true;
      const recoveryEnd = addDaysIso(e.dateIso, e.daysOut);
      return recoveryEnd > refIso;
    })
  );

  // Exact days since last official BAJA/RETIRO event date (e.g., Zverev 2026-05-15 -> 226d)
  const daysSinceLastAbsence = lastAbsence
    ? diffDays(lastAbsence.dateIso, refIso)
    : diffDays(TIMELINE_START_ISO, refIso);

  const daysSinceLastDiscomfort = lastDiscomfort
    ? diffDays(lastDiscomfort.dateIso, refIso)
    : null;

  const daysSinceLastRetirement = lastRetirement
    ? diffDays(lastRetirement.dateIso, refIso)
    : null;

  // Calculate matches since most recent long medical absence (>= 30 days)
  const lastLongAbsence = absencesDesc.find((e) => e.daysOut >= 30) ?? null;
  let matchesSinceLongAbsence: number | null = null;
  if (lastLongAbsence) {
    const returnIso = addDaysIso(lastLongAbsence.dateIso, lastLongAbsence.daysOut);
    if (lastLongAbsence.isOngoing || returnIso > refIso) {
      matchesSinceLongAbsence = 0;
    } else {
      const returnTs = new Date(`${returnIso}T00:00:00Z`).getTime();
      const playedAfter = player.matches.filter((m) => {
        const mTs = new Date(m.date.includes('T') ? m.date : `${m.date}T00:00:00Z`).getTime();
        return mTs >= returnTs && m.status !== 'Walkover';
      }).length;
      const monthsSinceReturn = (referenceDate.getTime() - returnTs) / MS_PER_MONTH;
      if (monthsSinceReturn >= 0 && monthsSinceReturn <= 12 && playedAfter <= 5) {
        matchesSinceLongAbsence = playedAfter;
      }
    }
  }

  const risk = calculateMedicalRiskIndex(
    eventsDesc.map((e) => ({
      date: e.dateIso,
      zone: e.zoneLabel ?? '',
      severity: e.severity,
      daysOut: e.daysOut,
      label: e.diagnosis,
      isActive: Boolean(e.isOngoing || addDaysIso(e.dateIso, e.daysOut) > refIso),
    })),
    hoursLast30d,
    matchesSinceLongAbsence,
    referenceDate,
    iccV2Score
  );

  const { intervals, longestStreakDays } = buildInjuryFreeTimeline(absencesAsc, refIso);

  return {
    events: eventsDesc,
    nodes: Array.from(zoneMap.values()),
    ownCount: eventsDesc.length,
    retirosCount: retiros.length,
    bajasCount: bajas.length,
    molestiasCount: molestias.length,
    totalDaysOut,
    risk,
    daysSinceLastInjury: isCurrentlyOut ? 0 : daysSinceLastAbsence,
    daysSinceLastAbsence: isCurrentlyOut ? 0 : daysSinceLastAbsence,
    daysSinceLastDiscomfort,
    daysSinceLastRetirement,
    isCurrentlyOut,
    longestStreakDays: Math.max(longestStreakDays, isCurrentlyOut ? 0 : daysSinceLastAbsence),
    lastAbsenceDateLabel: lastAbsence?.dateLabel ?? null,
    lastAbsenceLabel: lastAbsence ? `${lastAbsence.tournament} (${lastAbsence.eventType})` : null,
    lastDiscomfortDateLabel: lastDiscomfort?.dateLabel ?? null,
    lastRetirementDateLabel: lastRetirement?.dateLabel ?? null,
    lastInjuryDateLabel: lastAbsence?.dateLabel ?? lastDiscomfort?.dateLabel ?? null,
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
