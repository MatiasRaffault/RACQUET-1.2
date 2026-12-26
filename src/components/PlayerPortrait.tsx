import React, { useEffect, useState } from 'react';
import type { PlayerIdentity } from '../types/rapid';

interface PlayerPortraitProps {
  player: PlayerIdentity;
  variant?: 'podium' | 'avatar';
  className?: string;
}

/**
 * Official ATP Tour headshot IDs mapped to dataset player IDs.
 * URL format: https://www.atptour.com/-/media/alias/player-headshot/{atpId}
 */
const ATP_HEADSHOT_IDS: Record<string, string> = {
  'ATP:MENS1': 'm0ni', // Jakub Mensik
  'ATP:BERR1': 'bk40', // Matteo Berrettini
  'ATP:HURK1': 'hb71', // Hubert Hurkacz
  'ATP:SINN1': 's0ag', // Jannik Sinner
  'ATP:PERR1': 'm0gz', // Giovanni Mpetshi Perricard
  'ATP:ALCA1': 'a0e2', // Carlos Alcaraz
  'ATP:SHEL1': 's0s1', // Ben Shelton
  'ATP:ZVER1': 'z355', // Alexander Zverev
  'ATP:FRIT1': 'fb98', // Taylor Fritz
  'ATP:DRAP1': 'd0co', // Jack Draper
  'ATP:TSIT1': 'te51', // Stefanos Tsitsipas
  'ATP:MEDV1': 'mm58', // Daniil Medvedev
  'ATP:DJOK1': 'd643', // Novak Djokovic
  'ATP:RUBL1': 're44', // Andrey Rublev
  'ATP:RUUD1': 'rh16', // Casper Ruud
  'ATP:DEMI1': 'dh58', // Alex de Minaur
};

/**
 * Verified official 2026 WTA player torso/headshot PNG assets (HTTP 200 verified).
 * Used directly with referrerPolicy="no-referrer"; circular initials remain strictly as onError fallback.
 */
const WTA_HEADSHOT_URLS: Record<string, string> = {
  'WTA:RYBA1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/4df9f8fa-4f03-4d05-a09a-e80eff23dbd9/Rybakina-Torso_324166.png?width=520', // Elena Rybakina (324166)
  'WTA:SABA1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/090f76a3-1b82-42b0-8725-dc1eacd2f8c1/Sabalenka-Torso_320760.png?width=520', // Aryna Sabalenka (320760)
  'WTA:ZHEN1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/88bb2dbc-1661-4c57-a2ab-081e31568f69/Zheng-Torso_328120.png?width=520', // Qinwen Zheng (328120)
  'WTA:SWIA1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/08e03c88-cb36-4209-9182-5c06eaa6338b/Swiatek-Torso_326408.png?width=520', // Iga Swiatek (326408)
  'WTA:KEYS1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/d29bd7cf-1c1d-4d38-950c-276e5fdc5a09/Keys-Torso_316959.png?width=520', // Madison Keys (316959)
  'WTA:GAUF1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/cce252e9-aa87-4c93-9d4b-d5acd4c68dcc/Gauff-Torso_328560.png?width=520', // Coco Gauff (328560)
  'WTA:PEGU1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/14/c4ae3b9a-829b-44db-ac76-992aaabf0594/Pegula-Torso_316956.png?width=520', // Jessica Pegula (316956)
  'WTA:ANDR1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/4b5df872-ea25-4406-81e3-7dea90c07d9a/Andreeva-M-Torso_331809.png?width=520', // Mirra Andreeva (331809)
  'WTA:PAOL1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/553638b0-5f80-4694-899e-a86dfae1d37b/Paolini-Torso_319280.png?width=520', // Jasmine Paolini (319280)
  'WTA:OSAK1':
    'https://photoresources.wtatennis.com/photo-resources/2026/04/08/8bbf347c-157b-46ad-8aae-9e3a60eb0be2/Osaka-Torso_319998.png?width=520', // Naomi Osaka (319998)
};

function getPlayerHeadshotUrl(player: PlayerIdentity): string | null {
  const atpId = ATP_HEADSHOT_IDS[player.playerId];
  if (atpId) {
    return `https://www.atptour.com/-/media/alias/player-headshot/${atpId}`;
  }
  const wtaUrl = WTA_HEADSHOT_URLS[player.playerId];
  if (wtaUrl) {
    return wtaUrl;
  }
  return null;
}

/**
 * Renders official real player headshots (no SVG cartoons).
 * Applies a clean high-contrast typographic fallback only if the network request fails (e.g., Cloudflare 403)
 * or no tour headshot ID is mapped.
 */
export const PlayerPortrait: React.FC<PlayerPortraitProps> = ({
  player,
  variant = 'podium',
  className = '',
}) => {
  const headshotUrl = getPlayerHeadshotUrl(player);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [player.playerId, headshotUrl]);

  const showImage = Boolean(headshotUrl) && !hasError;

  if (variant === 'avatar') {
    const hasCustomSize = /\bw-\S+/.test(className) || /\bh-\S+/.test(className);
    return (
      <div
        className={`relative ${hasCustomSize ? '' : 'w-8 h-8'} rounded-full overflow-hidden shrink-0 border border-white/15 bg-[#16223A] flex items-center justify-center ${className}`}
        aria-label={`Foto de ${player.officialName}`}
      >
        {showImage ? (
          <img
            src={headshotUrl!}
            alt={player.officialName}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={() => setHasError(true)}
            className="w-full h-full object-cover object-top scale-[1.36] origin-top"
          />
        ) : (
          <span
            className="w-full h-full flex items-center justify-center font-mono text-[10px] font-bold tracking-tight text-white bg-gradient-to-br from-[#1E2E4A] to-[#0B1220]"
            title={player.officialName}
          >
            {player.initials}
          </span>
        )}
      </div>
    );
  }

  // Podium variant: anchored bottom-0 left-0 h-[90%] w-[46%] over the sharp 4-band diagonal ribbon
  if (showImage) {
    return (
      <img
        src={headshotUrl!}
        alt={player.officialName}
        referrerPolicy="no-referrer"
        decoding="async"
        onError={() => setHasError(true)}
        className={`absolute bottom-0 left-0 h-[90%] w-[46%] object-contain object-bottom z-10 pointer-events-none select-none drop-shadow-[0_8px_18px_rgba(6,9,18,0.65)] transition-transform duration-300 group-hover:scale-[1.03] ${className}`}
      />
    );
  }

  // Strong editorial monogram pedestal fallback (fills bottom-left height cleanly without encroaching on right data cluster)
  return (
    <div
      className={`absolute bottom-0 left-3 h-[82%] w-[39%] z-10 flex flex-col items-center justify-end pointer-events-none select-none ${className}`}
      aria-label={player.officialName}
    >
      <div className="relative w-full max-w-[116px] h-[144px] rounded-t-full bg-gradient-to-b from-[#0B1120]/90 via-[#080D1A]/95 to-[#060912] border-t-2 border-x border-white/15 flex flex-col items-center justify-center shadow-[0_-4px_24px_rgba(6,9,18,0.6)]">
        <span
          className="font-mono text-4xl font-extrabold tracking-tight text-white leading-none"
          style={{ textShadow: '0 2px 12px rgba(6,9,18,0.9)' }}
        >
          {player.initials}
        </span>
        <span className="mt-1.5 text-[9.5px] font-mono font-semibold uppercase tracking-widest text-slate-400">
          {player.nationality} #{player.latestRank}
        </span>
      </div>
    </div>
  );
};
