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

function getPlayerHeadshotUrl(player: PlayerIdentity): string | null {
  const atpId = ATP_HEADSHOT_IDS[player.playerId];
  if (atpId) {
    return `https://www.atptour.com/-/media/alias/player-headshot/${atpId}`;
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
            className="w-full h-full object-cover object-top"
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

  // Podium variant: anchored bottom-0 left-2 h-[90%] over the sharp diagonal ribbon
  if (showImage) {
    return (
      <img
        src={headshotUrl!}
        alt={player.officialName}
        referrerPolicy="no-referrer"
        decoding="async"
        onError={() => setHasError(true)}
        className={`absolute bottom-0 left-2 h-[90%] w-auto max-w-[48%] object-contain object-bottom z-10 pointer-events-none select-none drop-shadow-[0_8px_18px_rgba(6,9,18,0.65)] transition-transform duration-300 group-hover:scale-[1.03] ${className}`}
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
