import React, { useEffect, useState } from 'react';
import type { PlayerIdentity } from '../types/rapid';

interface PlayerPortraitProps {
  player: PlayerIdentity;
  variant?: 'podium' | 'avatar';
  className?: string;
}

/**
 * Local transparent studio PNG portraits (640×640 RGBA) attached for ATP Top 100 (#001–#100).
 * Prioritized ahead of remote ATP Tour / WTA Tour headshot URLs.
 */
const LOCAL_ATP_PORTRAITS: Record<string, string> = {
  'ATP:ZVER1': '/assets/aistudio/001_Zverev_fb383ccb.png', // #1 Alexander Zverev
  'ATP:SINN1': '/assets/aistudio/002_Sinner_4f28d31b.png', // #2 Jannik Sinner
  'ATP:ALCA1': '/assets/aistudio/003_Alcaraz_b296957b.png', // #3 Carlos Alcaraz
  'ATP:SHEL1': '/assets/aistudio/004_Shelton_7c9bfe6a.png', // #4 Ben Shelton
  'ATP:MEDV1': '/assets/aistudio/005_Medvedev_f439fbee.png', // #5 Daniil Medvedev
  'ATP:FRIT1': '/assets/aistudio/009_Fritz_26babea1.png', // #9 Taylor Fritz
  'ATP:DEMI1': '/assets/aistudio/011_de_Minaur_cd664e73.png', // #11 Alex de Minaur
  'ATP:DJOK1': '/assets/aistudio/012_Djokovic_e37d8009.png', // #12 Novak Djokovic
  'ATP:MENS1': '/assets/aistudio/015_Mensik_1e3f72eb.png', // #15 Jakub Mensik
  'ATP:RUUD1': '/assets/aistudio/018_Ruud_9cf1865c.png', // #18 Casper Ruud
  'ATP:RUBL1': '/assets/aistudio/023_Rublev_ac6e272a.png', // #23 Andrey Rublev
  'ATP:HURK1': '/assets/aistudio/030_Hurkacz_df3baef6.png', // #30 Hubert Hurkacz
  'ATP:TSIT1': '/assets/aistudio/036_Tsitsipas_d9e4baee.png', // #36 Stefanos Tsitsipas
  'ATP:BERR1': '/assets/aistudio/042_Berrettini_02bfbf13.png', // #42 Matteo Berrettini
};

/**
 * Full catalog of all 100 attached ATP Top 100 portraits (#001–#100) ready to wire
 * as additional player records are added to the dataset.
 */
export const LOCAL_ATP_PORTRAIT_CATALOG: Record<number, string> = {
  1: '/assets/aistudio/001_Zverev_fb383ccb.png',
  2: '/assets/aistudio/002_Sinner_4f28d31b.png',
  3: '/assets/aistudio/003_Alcaraz_b296957b.png',
  4: '/assets/aistudio/004_Shelton_7c9bfe6a.png',
  5: '/assets/aistudio/005_Medvedev_f439fbee.png',
  6: '/assets/aistudio/006_Fils_8f01b20b.png',
  7: '/assets/aistudio/007_Cobolli_64d93b11.png',
  8: '/assets/aistudio/008_Tiafoe_9fdbce6d.png',
  9: '/assets/aistudio/009_Fritz_26babea1.png',
  10: '/assets/aistudio/010_Jodar_7a688f98.png',
  11: '/assets/aistudio/011_de_Minaur_cd664e73.png',
  12: '/assets/aistudio/012_Djokovic_e37d8009.png',
  13: '/assets/aistudio/013_Paul_80762069.png',
  14: '/assets/aistudio/014_Lehecka_aed6f7bb.png',
  15: '/assets/aistudio/015_Mensik_1e3f72eb.png',
  16: '/assets/aistudio/016_Davidovich_Fokina_521ac1a7.png',
  17: '/assets/aistudio/017_Auger-Aliassime_7408ae3a.png',
  18: '/assets/aistudio/018_Ruud_9cf1865c.png',
  19: '/assets/aistudio/019_Nakashima_1be10ad0.png',
  20: '/assets/aistudio/020_Cerundolo_2669852c.png',
  21: '/assets/aistudio/021_Darderi_28a354eb.png',
  22: '/assets/aistudio/022_Tien_63586f3c.png',
  23: '/assets/aistudio/023_Rublev_ac6e272a.png',
  24: '/assets/aistudio/024_Khachanov_1ba9a6fa.png',
  25: '/assets/aistudio/025_Bublik_3e92a50b.png',
  26: '/assets/aistudio/026_Vacherot_8be2813d.png',
  27: '/assets/aistudio/027_Musetti_7efc26a3.png',
  28: '/assets/aistudio/028_Blockx_9f2e7af9.png',
  29: '/assets/aistudio/029_Etcheverry_29bd5fc7.png',
  30: '/assets/aistudio/030_Hurkacz_df3baef6.png',
  31: '/assets/aistudio/031_Tabilo_4d7a4ee8.png',
  32: '/assets/aistudio/032_Buse_a70f59f1.png',
  33: '/assets/aistudio/033_Van_Assche_f5421d01.png',
  34: '/assets/aistudio/034_Fery_66c53133.png',
  35: '/assets/aistudio/035_Michelsen_597a82ea.png',
  36: '/assets/aistudio/036_Tsitsipas_d9e4baee.png',
  37: '/assets/aistudio/037_Arnaldi_1ee5b09f.png',
  38: '/assets/aistudio/038_Humbert_f03404a8.png',
  39: '/assets/aistudio/039_Struff_138ae0e3.png',
  40: '/assets/aistudio/040_van_de_Zandschulp_e7d029ab.png',
  41: '/assets/aistudio/041_Borges_c462bf01.png',
  42: '/assets/aistudio/042_Berrettini_02bfbf13.png',
  43: '/assets/aistudio/043_Merida_Aguilar_f5eeaab5.png',
  44: '/assets/aistudio/044_Bergs_d609d0c5.png',
  45: '/assets/aistudio/045_Halys_18ddc7c7.png',
  46: '/assets/aistudio/046_Fonseca_e010e53f.png',
  47: '/assets/aistudio/047_Tirante_59dd22a8.png',
  48: '/assets/aistudio/048_Gea_f3b46799.png',
  49: '/assets/aistudio/049_Navone_c9889cb6.png',
  50: '/assets/aistudio/050_Griekspoor_c3a65796.png',
  51: '/assets/aistudio/051_Shapovalov_5a1ee86f.png',
  52: '/assets/aistudio/052_Norrie_b55da85f.png',
  53: '/assets/aistudio/053_Baez_053d8e88.png',
  54: '/assets/aistudio/054_Cerundolo_022156d7.png',
  55: '/assets/aistudio/055_Collignon_62fb5d6e.png',
  56: '/assets/aistudio/056_Faria_44058cf3.png',
  57: '/assets/aistudio/057_Rinderknech_2fdaf639.png',
  58: '/assets/aistudio/058_Machac_e1028b28.png',
  59: '/assets/aistudio/059_Mannarino_a031b6da.png',
  60: '/assets/aistudio/060_Vallejo_1781ef04.png',
  61: '/assets/aistudio/061_Bellucci_c425324a.png',
  62: '/assets/aistudio/062_Marozsan_0eae90a1.png',
  63: '/assets/aistudio/063_Kecmanovic_96a77907.png',
  64: '/assets/aistudio/064_Hijikata_1470ac32.png',
  65: '/assets/aistudio/065_Ugo_Carabelli_7624439b.png',
  66: '/assets/aistudio/066_Hanfmann_775bd4ca.png',
  67: '/assets/aistudio/067_Quinn_3a840d5d.png',
  68: '/assets/aistudio/068_Kopriva_0556aa73.png',
  69: '/assets/aistudio/069_Diaz_Acosta_6d027e1b.png',
  70: '/assets/aistudio/070_Munar_901057f0.png',
  71: '/assets/aistudio/071_Landaluce_fb66b921.png',
  72: '/assets/aistudio/072_Altmaier_37efbe3c.png',
  73: '/assets/aistudio/073_Molcan_18951e30.png',
  74: '/assets/aistudio/074_Safiullin_7364bde6.png',
  75: '/assets/aistudio/075_Atmane_2c918310.png',
  76: '/assets/aistudio/076_Carreno_Busta_5db2ce15.png',
  77: '/assets/aistudio/077_Svajda_8071333d.png',
  78: '/assets/aistudio/078_Mededovic_fba0cf5b.png',
  79: '/assets/aistudio/079_Burruchaga_afdef017.png',
  80: '/assets/aistudio/080_Droguet_4ec20620.png',
  81: '/assets/aistudio/081_Majchrzak_3c9d8f83.png',
  82: '/assets/aistudio/082_Basilashvili_582cf035.png',
  83: '/assets/aistudio/083_Duckworth_a6a1e137.png',
  84: '/assets/aistudio/084_Kovacevic_4319b61f.png',
  85: '/assets/aistudio/085_Wong_3e340001.png',
  86: '/assets/aistudio/086_Jacquet_c4924e21.png',
  87: '/assets/aistudio/087_Seyboth_Wild_9d16f0eb.png',
  88: '/assets/aistudio/088_Prizmic_38c62c1d.png',
  89: '/assets/aistudio/089_Samuel_cd0794a7.png',
  90: '/assets/aistudio/090_Fearnley_0d98808d.png',
  91: '/assets/aistudio/091_Dzumhur_8164746b.png',
  92: '/assets/aistudio/092_Trungelliti_a8ec49a8.png',
  93: '/assets/aistudio/093_Bonzi_06373e14.png',
  94: '/assets/aistudio/094_Bu_d1cf05de.png',
  95: '/assets/aistudio/095_Brooksby_99105ce8.png',
  96: '/assets/aistudio/096_Giron_1c84957b.png',
  97: '/assets/aistudio/097_Virtanen_2ed75c95.png',
  98: '/assets/aistudio/098_Piros_5ef42bdf.png',
  99: '/assets/aistudio/099_Walton_1d8bb6c1.png',
  100: '/assets/aistudio/100_Zheng_65292204.png',
};

/**
 * Official ATP Tour headshot IDs mapped to dataset player IDs (fallback for players outside local #001–#100 batch).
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

function getPlayerHeadshotInfo(player: PlayerIdentity): { url: string; isLocalCutout: boolean } | null {
  const localUrl = LOCAL_ATP_PORTRAITS[player.playerId];
  if (localUrl) {
    return { url: localUrl, isLocalCutout: true };
  }
  const atpId = ATP_HEADSHOT_IDS[player.playerId];
  if (atpId) {
    return {
      url: `https://www.atptour.com/-/media/alias/player-headshot/${atpId}`,
      isLocalCutout: false,
    };
  }
  const wtaUrl = WTA_HEADSHOT_URLS[player.playerId];
  if (wtaUrl) {
    return { url: wtaUrl, isLocalCutout: false };
  }
  return null;
}

/**
 * Renders real player headshots (no SVG cartoons), prioritizing local studio cutouts.
 * Applies a clean high-contrast typographic fallback only if the image fails to load
 * or no portrait is mapped.
 */
export const PlayerPortrait: React.FC<PlayerPortraitProps> = ({
  player,
  variant = 'podium',
  className = '',
}) => {
  const headshot = getPlayerHeadshotInfo(player);
  const headshotUrl = headshot?.url ?? null;
  const isLocalCutout = headshot?.isLocalCutout ?? false;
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
            referrerPolicy={isLocalCutout ? undefined : 'no-referrer'}
            loading="lazy"
            decoding="async"
            onError={() => setHasError(true)}
            className={
              isLocalCutout
                ? 'w-full h-full object-cover object-top scale-[1.14] origin-top'
                : 'w-full h-full object-cover object-top scale-[1.36] origin-top'
            }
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

  // Podium variant: anchored bottom-0 left-0 over the sharp 4-band diagonal ribbon
  if (showImage) {
    return (
      <img
        src={headshotUrl!}
        alt={player.officialName}
        referrerPolicy={isLocalCutout ? undefined : 'no-referrer'}
        decoding="async"
        onError={() => setHasError(true)}
        className={`absolute bottom-0 ${
          isLocalCutout ? '-left-2 h-[93%] w-[53%]' : '-left-1 h-[93%] w-[49%]'
        } object-contain object-bottom z-10 pointer-events-none select-none drop-shadow-[0_8px_18px_rgba(6,9,18,0.65)] transition-transform duration-300 group-hover:scale-[1.03] ${className}`}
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
