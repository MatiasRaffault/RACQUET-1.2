import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { PlayerRecord } from '../../types/rapid';
import type { PlayerMedicalProfile } from '../../engine/medicalTelemetry';
import type { CompetitiveLoadData } from './competitiveLoadData';
import { getPlayerProfilePortrait } from '../PlayerPortrait';
import { CountryFlag } from '../CountryFlag';
import { NeonTickRing } from './NeonTickRing';
import { ProfileCourtSvg } from './ProfileCourtSvg';
import {
  computePlayerProfileData,
  PROFILE_SURFACE_OPTIONS,
  PROFILE_WINDOW_OPTIONS,
  type ProfileMatrixCardItem,
  type ProfileMode,
  type ProfileSurfaceLabel,
  type ProfileWindowKey,
} from './playersProfileData';

export interface PlayersProfileViewProps {
  player: PlayerRecord;
  tourPlayers: PlayerRecord[];
  competitiveLoad: CompetitiveLoadData;
  medicalProfile: PlayerMedicalProfile;
  onBackToPlayers: () => void;
}

const ICC_RING_COLOR: Record<CompetitiveLoadData['iccLevel'], string> = {
  BAJA: '#10B981',
  MEDIA: '#0EA5E9',
  ALTA: '#F97316',
  CRÍTICA: '#EF4444',
};

const MATRIX_TONE_STYLES: Record<
  ProfileMatrixCardItem['tone'],
  { valueClass: string; stripColor: string; stripGlow: string }
> = {
  emerald: {
    valueClass: 'text-[#34D399]',
    stripColor: '#10B981',
    stripGlow: '0 0 12px rgba(16,185,129,0.75)',
  },
  cyan: {
    valueClass: 'text-[#38BDF8]',
    stripColor: '#0EA5E9',
    stripGlow: '0 0 12px rgba(14,165,233,0.75)',
  },
  violet: {
    valueClass: 'text-[#38BDF8]',
    stripColor: '#8B5CF6',
    stripGlow: '0 0 12px rgba(139,92,246,0.75)',
  },
  rose: {
    valueClass: 'text-[#FB7185]',
    stripColor: '#F43F5E',
    stripGlow: '0 0 12px rgba(244,63,94,0.75)',
  },
  amber: {
    valueClass: 'text-[#FBBF24]',
    stripColor: '#F59E0B',
    stripGlow: '0 0 12px rgba(245,158,11,0.75)',
  },
};

const ModeToggle: React.FC<{
  mode: ProfileMode;
  onChange: (next: ProfileMode) => void;
  testIdPrefix: string;
}> = ({ mode, onChange, testIdPrefix }) => (
  <div
    className="inline-flex items-center p-[2px] rounded-[8px] bg-[#111B2E] border border-[#1E293B] shrink-0"
    role="group"
    aria-label="Alternar fortalezas y debilidades"
  >
    <button
      type="button"
      data-testid={`${testIdPrefix}-strengths`}
      aria-pressed={mode === 'strengths'}
      onClick={() => onChange('strengths')}
      className={`h-[26px] px-3 rounded-[6px] text-[12px] font-bold whitespace-nowrap transition-all cursor-pointer ${
        mode === 'strengths'
          ? 'bg-gradient-to-r from-[#10B981]/30 to-[#059669]/25 border border-[#10B981]/65 text-[#34D399] shadow-[0_0_12px_rgba(16,185,129,0.28)]'
          : 'border border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
      }`}
    >
      Fortalezas
    </button>
    <button
      type="button"
      data-testid={`${testIdPrefix}-weaknesses`}
      aria-pressed={mode === 'weaknesses'}
      onClick={() => onChange('weaknesses')}
      className={`h-[26px] px-3 rounded-[6px] text-[12px] font-bold whitespace-nowrap transition-all cursor-pointer ${
        mode === 'weaknesses'
          ? 'bg-gradient-to-r from-[#F43F5E]/30 to-[#E11D48]/25 border border-[#F43F5E]/65 text-[#FB7185] shadow-[0_0_12px_rgba(244,63,94,0.28)]'
          : 'border border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
      }`}
    >
      Debilidades
    </button>
  </div>
);

/**
 * Full-canvas Players "Perfil" view cloning profile_copi_1218be05.webp 1:1
 * with synchronized [Fortalezas | Debilidades] toggles and compact zero-clipping layout.
 */
export const PlayersProfileView: React.FC<PlayersProfileViewProps> = ({
  player,
  tourPlayers,
  competitiveLoad,
  medicalProfile,
  onBackToPlayers,
}) => {
  const [windowKey, setWindowKey] = useState<ProfileWindowKey>('U10');
  const [surfaceLabel, setSurfaceLabel] = useState<ProfileSurfaceLabel>('Todas');
  const [mode, setMode] = useState<ProfileMode>('strengths');
  const [portraitErrored, setPortraitErrored] = useState(false);

  const portraitInfo = useMemo(
    () => getPlayerProfilePortrait(player.identity),
    [player.identity]
  );

  useEffect(() => {
    setPortraitErrored(false);
  }, [player.identity.playerId, portraitInfo?.url]);

  const profileData = useMemo(
    () => computePlayerProfileData(player, tourPlayers, windowKey, surfaceLabel),
    [player, tourPlayers, windowKey, surfaceLabel]
  );

  const isStrength = mode === 'strengths';
  const specularClass = isStrength ? 'via-[#10B981]/60' : 'via-[#F43F5E]/60';
  const topAuraClass = isStrength ? 'from-[#10B981]/12' : 'from-[#F43F5E]/12';

  const activeZones = isStrength ? profileData.strengthZones : profileData.weaknessZones;
  const activeBalance = isStrength ? profileData.strengthBalance : profileData.weaknessBalance;
  const activeScouting = isStrength
    ? profileData.strengthScoutingText
    : profileData.weaknessScoutingText;

  const activeBetRow = isStrength
    ? profileData.dataBetStrengths
    : profileData.dataBetWeaknesses;
  const activeAnalyticsRow = isStrength
    ? profileData.dataAnalyticsStrengths
    : profileData.dataAnalyticsWeaknesses;

  const iccColor = ICC_RING_COLOR[competitiveLoad.iccLevel];
  const restLabel =
    competitiveLoad.hoursSinceLastMatch !== null
      ? `${competitiveLoad.hoursSinceLastMatch}h descanso`
      : 'Sin partido reciente';

  const medicalBadgeStyles =
    medicalProfile.clinicalStatus === 'ÓPTIMO'
      ? 'bg-[#10B981]/15 border-[#10B981]/55 text-[#34D399]'
      : medicalProfile.clinicalStatus === 'PRECAUCIÓN'
      ? 'bg-[#F59E0B]/15 border-[#F59E0B]/55 text-[#FBBF24]'
      : 'bg-[#F43F5E]/15 border-[#F43F5E]/55 text-[#FB7185]';

  const medicalSubline = medicalProfile.isCurrentlyOut
    ? 'Baja activa · seguimiento médico'
    : `${medicalProfile.daysSinceLastAbsence}d sin baja · ${
        medicalProfile.ownCount === 0
          ? 'Sin alertas activas'
          : `${medicalProfile.ownCount} reg. históricos`
      }`;

  const chipItems = [
    { label: 'Mano', value: profileData.biometrics.handLabel },
    { label: 'Revés', value: profileData.biometrics.backhandLabel },
    { label: 'Estatura', value: profileData.biometrics.heightLabel },
    { label: 'Edad', value: profileData.biometrics.ageLabel },
    { label: 'Sup. fuerte', value: profileData.biometrics.strongSurfaceLabel },
  ];

  return (
    <section
      data-testid="players-profile-view"
      className="w-full min-h-[calc(100vh-88px)] rounded-[16px] bg-[#050A14] border border-[#1E293B] p-3.5 font-['Inter',system-ui,sans-serif] text-[#F8FAFC] flex flex-col gap-3.5 shadow-[0_18px_42px_rgba(0,0,0,0.65)]"
    >
      {/* Top navigation & filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="profile-back-to-players"
            onClick={onBackToPlayers}
            className="h-[30px] px-3 rounded-[8px] bg-[#111B2E] border border-[#1E293B] hover:border-[#0EA5E9]/60 text-[12px] font-bold text-[#F8FAFC] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span>Retornar a Players</span>
          </button>

          <div className="flex items-center gap-1.5 text-[13px] text-[#94A3B8] min-w-0">
            <span className="hidden sm:inline">Players</span>
            <span aria-hidden="true" className="hidden sm:inline text-[#475569]">/</span>
            <span className="hidden md:inline">Perfil de Jugador</span>
            <span aria-hidden="true" className="hidden md:inline text-[#475569]">/</span>
            <span className="font-bold text-[#F8FAFC] truncate">
              {player.identity.officialName}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Window toggle: U10 | Temp | Hist */}
          <div
            className="inline-flex items-center h-[30px] rounded-[8px] bg-[#0B1220] border border-[#1E293B] p-[2px] gap-0.5"
            role="group"
            aria-label="Ventana de análisis del perfil"
          >
            {PROFILE_WINDOW_OPTIONS.map((opt) => {
              const active = windowKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-testid={`profile-window-${opt.key}`}
                  aria-pressed={active}
                  onClick={() => setWindowKey(opt.key)}
                  className={`h-full px-2.5 rounded-[6px] text-[12px] whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                    active
                      ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-[#F8FAFC] font-bold shadow-[0_0_10px_rgba(14,165,233,0.35)]'
                      : 'text-[#94A3B8] font-semibold hover:text-[#F8FAFC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Surface toggle: Todas | Dura | Arcilla | Césped */}
          <div
            className="inline-flex items-center h-[30px] rounded-[8px] bg-[#0B1220] border border-[#1E293B] p-[2px] gap-0.5"
            role="group"
            aria-label="Filtro de superficie del perfil"
          >
            {PROFILE_SURFACE_OPTIONS.map((opt) => {
              const active = surfaceLabel === opt.label;
              return (
                <button
                  key={opt.label}
                  type="button"
                  data-testid={`profile-surface-${opt.key}`}
                  aria-pressed={active}
                  onClick={() => setSurfaceLabel(opt.label)}
                  className={`h-full px-2.5 rounded-[6px] text-[12px] whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0EA5E9]/20 border border-[#0EA5E9]/60 text-[#38BDF8] font-bold'
                      : 'border border-transparent text-[#94A3B8] font-semibold hover:text-[#F8FAFC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split 30% / 70% */}
      <div className="grid grid-cols-1 xl:grid-cols-[30%_minmax(0,1fr)] gap-3.5 items-start">
        {/* LEFT COLUMN (30%): Identity Portrait, Biometrics & 3 Stacked Capsules (zero dead void) */}
        <article className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] flex flex-col shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent ${specularClass} to-transparent z-30`}
          />

          {/* Top Portrait over RACQUET diagonal ribbons */}
          <div className="relative h-[238px] w-full overflow-hidden bg-[#060C18] shrink-0">
            <svg
              viewBox="0 0 360 238"
              preserveAspectRatio="xMidYMid slice"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <rect width="360" height="238" fill="#060D1A" />
              <g opacity="0.94">
                <polygon points="-28,238 118,0 148,0 2,238" fill="#FF6800" />
                <polygon points="8,238 154,0 180,0 34,238" fill="#CBFF00" />
                <polygon points="44,238 190,0 218,0 72,238" fill="#00F5B8" />
                <polygon points="82,238 228,0 256,0 110,238" fill="#00C8FF" />
              </g>
              <g opacity="0.28">
                <polygon points="220,238 366,0 388,0 242,238" fill="#00F5B8" />
                <polygon points="254,238 400,0 418,0 272,238" fill="#00C8FF" />
              </g>
              <defs>
                <linearGradient id="profile-hero-fade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0B1220" stopOpacity="0.04" />
                  <stop offset="68%" stopColor="#0B1220" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#0B1220" stopOpacity="1" />
                </linearGradient>
              </defs>
              <rect width="360" height="238" fill="url(#profile-hero-fade)" />
            </svg>

            {portraitInfo && !portraitErrored ? (
              portraitInfo.isNewStudioPortrait ? (
                <div className="absolute inset-0 flex items-end justify-center overflow-hidden z-10">
                  <img
                    src={portraitInfo.url}
                    alt={player.identity.officialName}
                    onError={() => setPortraitErrored(true)}
                    className="h-[100%] w-auto max-w-[90%] object-contain object-bottom drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)]"
                    style={{
                      WebkitMaskImage:
                        'linear-gradient(90deg, transparent 0%, black 15%, black 85%, transparent 100%)',
                      maskImage:
                        'linear-gradient(90deg, transparent 0%, black 15%, black 85%, transparent 100%)',
                    }}
                  />
                </div>
              ) : (
                <div className="absolute inset-0 flex items-end justify-center overflow-hidden z-10">
                  <img
                    src={portraitInfo.url}
                    alt={player.identity.officialName}
                    referrerPolicy={portraitInfo.isLocalCutout ? undefined : 'no-referrer'}
                    onError={() => setPortraitErrored(true)}
                    className="h-[96%] w-auto max-w-full object-contain object-bottom drop-shadow-[0_10px_22px_rgba(0,0,0,0.75)]"
                  />
                </div>
              )
            ) : (
              <div className="absolute inset-0 flex items-end justify-center z-10">
                <div className="w-28 h-36 rounded-t-full bg-[#0B1220]/90 border-t-2 border-x border-white/15 flex flex-col items-center justify-center">
                  <span className="font-mono text-4xl font-black text-[#F8FAFC]">
                    {player.identity.initials}
                  </span>
                </div>
              </div>
            )}

            {/* Smooth bottom gradient into #0B1220 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/75 to-transparent z-20"
            />
          </div>

          {/* Identity Info + Biometrics + 3 Stacked Capsules packed cleanly */}
          <div className="px-3.5 pb-3.5 pt-1 flex flex-col gap-3">
            {/* Flag + Name + Tour #Rank */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CountryFlag
                    code={player.identity.nationality}
                    className="w-7 h-5 rounded-[3px] shrink-0 overflow-hidden inline-block shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
                  />
                  <h2 className="text-[21px] font-black text-[#F8FAFC] leading-tight tracking-[-0.02em] truncate">
                    {player.identity.officialName}
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded-[7px] bg-[#0EA5E9]/15 border border-[#0EA5E9]/55 text-[11px] font-extrabold text-[#38BDF8] tabular-nums whitespace-nowrap shrink-0">
                  {player.identity.tour} #{player.identity.latestRank}
                </span>
              </div>

              <p className="text-[12px] font-medium text-[#94A3B8] leading-snug">
                {profileData.archetype.primary} · {profileData.archetype.secondary}
              </p>
            </div>

            {/* Biometric Chips */}
            <div className="flex flex-wrap gap-1.5">
              {chipItems.map((chip) => (
                <div
                  key={chip.label}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#111B2E] border border-[#1E293B] text-[11px] whitespace-nowrap"
                >
                  <span className="text-[#94A3B8] font-medium">{chip.label}:</span>
                  <span className="text-[#F8FAFC] font-bold tabular-nums">{chip.value}</span>
                </div>
              ))}
            </div>

            {/* 3 Stacked Capsules tightly below chips */}
            <div className="flex flex-col gap-2.5">
              {/* 1. ICC v2 */}
              <div className="rounded-[12px] bg-gradient-to-b from-[#131E33] to-[#0D1526] border border-[#1E293B] px-3 py-2.5 flex items-center gap-3">
                <NeonTickRing
                  value={competitiveLoad.icc}
                  size={44}
                  color={iccColor}
                  primaryLabel={String(competitiveLoad.icc)}
                  ariaLabel={`ICC v2 ${competitiveLoad.icc}`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap text-[12.5px] leading-tight">
                    <span className="font-bold text-[#F8FAFC] whitespace-nowrap">
                      ICC v2: <span className="tabular-nums">{competitiveLoad.icc}</span>
                    </span>
                    <span className="text-[#475569]">·</span>
                    <span
                      className="font-extrabold uppercase whitespace-nowrap"
                      style={{ color: iccColor }}
                    >
                      {competitiveLoad.iccLevel}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate tabular-nums">
                    {competitiveLoad.icc <= 44
                      ? 'Carga controlada'
                      : competitiveLoad.icc <= 69
                      ? 'Carga moderada'
                      : 'Carga exigente'}{' '}
                    · {restLabel}
                  </p>
                </div>
              </div>

              {/* 2. Condición Médica */}
              <div className="rounded-[12px] bg-gradient-to-b from-[#131E33] to-[#0D1526] border border-[#1E293B] px-3 py-2.5 flex items-center gap-3">
                <span
                  className={`px-2 py-0.5 rounded-[6px] border text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 ${medicalBadgeStyles}`}
                >
                  {medicalProfile.clinicalStatus === 'ALTO RIESGO'
                    ? 'RIESGO'
                    : medicalProfile.clinicalStatus}
                </span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold text-[#F8FAFC] leading-tight whitespace-nowrap">
                    Condición Médica:{' '}
                    <span
                      className={
                        medicalProfile.clinicalStatus === 'ÓPTIMO'
                          ? 'text-[#34D399]'
                          : medicalProfile.clinicalStatus === 'PRECAUCIÓN'
                          ? 'text-[#FBBF24]'
                          : 'text-[#FB7185]'
                      }
                    >
                      {medicalProfile.clinicalStatus}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate tabular-nums">
                    {medicalSubline}
                  </p>
                </div>
              </div>

              {/* 3. Temperamento */}
              <div className="rounded-[12px] bg-gradient-to-b from-[#131E33] to-[#0D1526] border border-[#1E293B] px-3 py-2.5">
                <div className="text-[12.5px] font-bold text-[#F8FAFC] leading-tight">
                  <span>Temperamento: </span>
                  <span className="text-[#34D399] tabular-nums whitespace-nowrap">
                    {profileData.temperament.score}/100
                  </span>
                  <span className="text-[#64748B] mx-1.5">·</span>
                  <span className="text-[#CBD5E1] font-semibold">
                    {profileData.temperament.label}
                  </span>
                </div>
                <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate tabular-nums">
                  {profileData.temperament.detail}
                </p>
              </div>
            </div>
          </div>
        </article>

        {/* RIGHT COLUMN (70%): ADN Court Card + Matriz Index 3x2 */}
        <div className="flex flex-col gap-3.5 min-w-0">
          {/* UPPER CARD: ADN del Jugador */}
          <article className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] p-3.5 flex flex-col gap-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent ${specularClass} to-transparent`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-16 top-0 h-10 bg-gradient-to-b ${topAuraClass} to-transparent`}
            />

            <div className="relative flex flex-wrap items-start justify-between gap-2.5">
              <div>
                <h3 className="text-[15.5px] font-extrabold text-[#F8FAFC] leading-tight">
                  {isStrength
                    ? 'ADN del Jugador · Mapa de Dominio en Pista'
                    : 'ADN del Jugador · Mapa de Vulnerabilidades en Pista'}
                </h3>
                <p className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-[#64748B] mt-0.5">
                  ANÁLISIS TÁCTICO · ZONAS DE PREVALENCIA
                </p>
              </div>

              <ModeToggle
                mode={mode}
                onChange={setMode}
                testIdPrefix="profile-adn-toggle"
              />
            </div>

            {/* 2-Column Body: Vertical Perspective SVG Court (54%) + Balance & Scouting ONLY */}
            <div className="relative grid grid-cols-1 lg:grid-cols-[54%_minmax(0,1fr)] gap-4 items-center">
              <div className="w-full min-w-0 max-h-[214px] flex items-center">
                <ProfileCourtSvg mode={mode} zones={activeZones} />
              </div>

              <div className="flex flex-col gap-2.5 min-w-0">
                {/* Balance Row */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2 text-[13px] font-bold">
                    <div className="flex items-baseline gap-1.5 flex-wrap tabular-nums whitespace-nowrap">
                      <span className="text-[#F8FAFC]">{activeBalance.leftLabel}</span>
                      <span className={isStrength ? 'text-[#34D399]' : 'text-[#FB7185]'}>
                        {activeBalance.leftValue}
                      </span>
                      <span className="text-[#475569]">·</span>
                      <span className="text-[#F8FAFC]">{activeBalance.rightLabel}</span>
                      <span className={isStrength ? 'text-[#38BDF8]' : 'text-[#FBBF24]'}>
                        {activeBalance.rightValue}
                      </span>
                    </div>
                    <span
                      className={`text-[12.5px] font-extrabold tabular-nums whitespace-nowrap ${
                        isStrength ? 'text-[#38BDF8]' : 'text-[#FBBF24]'
                      }`}
                    >
                      {activeBalance.rightTopText}
                    </span>
                  </div>

                  {/* Luminous horizontal bicolor bar */}
                  <div className="h-[8px] w-full rounded-full bg-[#111B2E] border border-[#1E293B]/80 overflow-hidden flex">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${activeBalance.leftPct}%`,
                        background: isStrength
                          ? 'linear-gradient(90deg, #10B981 0%, #34D399 100%)'
                          : 'linear-gradient(90deg, #F43F5E 0%, #FB7185 100%)',
                        boxShadow: isStrength
                          ? '0 0 12px rgba(16,185,129,0.5)'
                          : '0 0 12px rgba(244,63,94,0.5)',
                      }}
                    />
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${activeBalance.rightPct}%`,
                        background: isStrength
                          ? 'linear-gradient(90deg, #0EA5E9 0%, #38BDF8 100%)'
                          : 'linear-gradient(90deg, #F59E0B 0%, #FBBF24 100%)',
                        boxShadow: isStrength
                          ? '0 0 12px rgba(14,165,233,0.5)'
                          : '0 0 12px rgba(245,158,11,0.5)',
                      }}
                    />
                  </div>
                </div>

                {/* Clean 2-3 line dynamic scouting paragraph (no extra gray pills) */}
                <p className="text-[12.5px] leading-relaxed text-[#CBD5E1]">
                  {activeScouting}
                </p>
              </div>
            </div>
          </article>

          {/* LOWER CARD: Matriz Index · Data Bet & Analytics (3x2 grid) */}
          <article className="relative overflow-hidden rounded-[16px] bg-[#0B1220] border border-[#1E293B] p-3.5 flex flex-col gap-3 shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent ${specularClass} to-transparent`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-16 top-0 h-10 bg-gradient-to-b ${topAuraClass} to-transparent`}
            />

            <div className="relative flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h3 className="text-[15.5px] font-extrabold text-[#F8FAFC] leading-tight">
                  Matriz Index · Data Bet &amp; Analytics
                </h3>
                <p className="text-[11px] font-medium text-[#94A3B8] mt-0.5">
                  Rendimiento Indexado vs Media {player.identity.tour}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ModeToggle
                  mode={mode}
                  onChange={setMode}
                  testIdPrefix="profile-matrix-toggle"
                />
                <span className="px-2.5 py-1 rounded-full bg-[#111B2E] border border-[#1E293B] text-[11px] font-bold text-[#94A3B8] tabular-nums whitespace-nowrap">
                  {profileData.windowLabel} · Prop Markets &amp; Telemetría
                </span>
              </div>
            </div>

            {/* Row 1: Data Bet */}
            <div className="flex flex-col gap-1.5">
              <div
                className={`text-[10.5px] font-extrabold uppercase tracking-[0.06em] ${
                  isStrength ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {isStrength
                  ? 'DATA BET · MEJORES MERCADOS (FORTALEZAS)'
                  : 'DATA BET · MERCADOS DE RIESGO (DEBILIDADES)'}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeBetRow.map((card) => {
                  const tone = MATRIX_TONE_STYLES[card.tone];
                  return (
                    <div
                      key={card.key}
                      className="relative overflow-hidden min-h-[84px] rounded-[12px] bg-gradient-to-b from-[#131E33] to-[#0D1526] border border-[#1E293B] px-3 pt-2.5 pb-4 flex flex-col justify-between gap-1 shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
                    >
                      <span className="text-[13px] font-bold text-[#F8FAFC] leading-snug truncate">
                        {card.label}
                      </span>
                      <span
                        className={`text-[20px] font-black leading-none tracking-[-0.02em] tabular-nums whitespace-nowrap ${tone.valueClass}`}
                      >
                        {card.valueText}
                      </span>
                      <span className="text-[11px] font-medium text-[#94A3B8] leading-snug truncate tabular-nums">
                        {card.subtitle}
                      </span>
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[3px] bg-[#1E293B]/70"
                      >
                        <div
                          className="h-full rounded-r-full transition-all duration-300"
                          style={{
                            width: `${card.fillPct}%`,
                            backgroundColor: tone.stripColor,
                            boxShadow: tone.stripGlow,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Data Analytics */}
            <div className="flex flex-col gap-1.5">
              <div
                className={`text-[10.5px] font-extrabold uppercase tracking-[0.06em] ${
                  isStrength ? 'text-[#38BDF8]' : 'text-[#FBBF24]'
                }`}
              >
                {isStrength
                  ? 'DATA ANALYTICS · MÁXIMA EFICIENCIA (FORTALEZAS)'
                  : 'DATA ANALYTICS · ÁREAS DE MEJORA (DEBILIDADES)'}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeAnalyticsRow.map((card) => {
                  const tone = MATRIX_TONE_STYLES[card.tone];
                  return (
                    <div
                      key={card.key}
                      className="relative overflow-hidden min-h-[84px] rounded-[12px] bg-gradient-to-b from-[#131E33] to-[#0D1526] border border-[#1E293B] px-3 pt-2.5 pb-4 flex flex-col justify-between gap-1 shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
                    >
                      <span className="text-[13px] font-bold text-[#F8FAFC] leading-snug truncate">
                        {card.label}
                      </span>
                      <span
                        className={`text-[20px] font-black leading-none tracking-[-0.02em] tabular-nums whitespace-nowrap ${tone.valueClass}`}
                      >
                        {card.valueText}
                      </span>
                      <span className="text-[11px] font-medium text-[#94A3B8] leading-snug truncate tabular-nums">
                        {card.subtitle}
                      </span>
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[3px] bg-[#1E293B]/70"
                      >
                        <div
                          className="h-full rounded-r-full transition-all duration-300"
                          style={{
                            width: `${card.fillPct}%`,
                            backgroundColor: tone.stripColor,
                            boxShadow: tone.stripGlow,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
