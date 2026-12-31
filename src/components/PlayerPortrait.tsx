import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
 * Local transparent studio PNG portraits (640×640 RGBA) attached for WTA Top 54 (#001–#054).
 * Prioritized ahead of remote WTA Tour headshot URLs.
 */
const LOCAL_WTA_PORTRAITS: Record<string, string> = {
  'WTA:RYBA1': '/assets/aistudio/001_Elena_Rybakina_5ab7eccb.png', // #1 Elena Rybakina
  'WTA:ANDR1': '/assets/aistudio/002_Mirra_Andreeva_02a86c92.png', // #2 Mirra Andreeva
  'WTA:SABA1': '/assets/aistudio/003_Aryna_Sabalenka_7a9f58b0.png', // #3 Aryna Sabalenka
  'WTA:GAUF1': '/assets/aistudio/004_Coco_Gauff_c8e8facb.png', // #4 Coco Gauff
  'WTA:PEGU1': '/assets/aistudio/005_Jessica_Pegula_fce66b47.png', // #5 Jessica Pegula
  'WTA:SWIA1': '/assets/aistudio/009_Iga_Swiatek_f4303978.png', // #9 Iga Swiatek
  'WTA:OSAK1': '/assets/aistudio/017_Naomi_Osaka_ae7919cd.png', // #17 Naomi Osaka
  'WTA:KEYS1': '/assets/aistudio/019_Madison_Keys_ca8e9a0b.png', // #19 Madison Keys
  'WTA:ZHEN1': '/assets/aistudio/022_Qinwen_Zheng_32efa789.png', // #22 Qinwen Zheng
  'WTA:PAOL1': '/assets/aistudio/035_Jasmine_Paolini_a2d70265.png', // #35 Jasmine Paolini
};

/**
 * Full catalog of attached WTA Top 100 portraits (#001–#100; 93/100 local cutouts).
 * Ranks missing a local PNG attachment: #60, #66, #72, #78, #84, #90, #96.
 */
export const LOCAL_WTA_PORTRAIT_CATALOG: Record<number, string> = {
  1: '/assets/aistudio/001_Elena_Rybakina_5ab7eccb.png',
  2: '/assets/aistudio/002_Mirra_Andreeva_02a86c92.png',
  3: '/assets/aistudio/003_Aryna_Sabalenka_7a9f58b0.png',
  4: '/assets/aistudio/004_Coco_Gauff_c8e8facb.png',
  5: '/assets/aistudio/005_Jessica_Pegula_fce66b47.png',
  6: '/assets/aistudio/006_Elina_Svitolina_d5b7673e.png',
  7: '/assets/aistudio/007_Linda_Noskova_28256860.png',
  8: '/assets/aistudio/008_Karolina_Muchova_a28fcb97.png',
  9: '/assets/aistudio/009_Iga_Swiatek_f4303978.png',
  10: '/assets/aistudio/010_Marta_Kostyuk_cd61b5c4.png',
  11: '/assets/aistudio/011_Diana_Shnaider_5a419b5b.png',
  12: '/assets/aistudio/012_Maja_Chwalinska_b597ad34.png',
  13: '/assets/aistudio/013_Iva_Jovic_a593c8ea.png',
  14: '/assets/aistudio/014_Elise_Mertens_4f86c3ad.png',
  15: '/assets/aistudio/015_Alexandra_Eala_229bd1b9.png',
  16: '/assets/aistudio/016_Sorana_Cirstea_22e83d93.png',
  17: '/assets/aistudio/017_Naomi_Osaka_ae7919cd.png',
  18: '/assets/aistudio/018_Leylah_Fernandez_3476c876.png',
  19: '/assets/aistudio/019_Madison_Keys_ca8e9a0b.png',
  20: '/assets/aistudio/020_Belinda_Bencic_93af9624.png',
  21: '/assets/aistudio/021_Victoria_Mboko_cd31a6a4.png',
  22: '/assets/aistudio/022_Qinwen_Zheng_32efa789.png',
  23: '/assets/aistudio/023_Amanda_Anisimova_a54772f4.png',
  24: '/assets/aistudio/024_Marie_Bouzkova_32a80090.png',
  25: '/assets/aistudio/025_Jelena_Ostapenko_9bb49495.png',
  26: '/assets/aistudio/026_Anna_Kalinskaya_a5c701a5.png',
  27: '/assets/aistudio/027_Emma_Navarro_b84f2348.png',
  28: '/assets/aistudio/028_Anastasia_Potapova_93c05f77.png',
  29: '/assets/aistudio/029_Maria_Sakkari_0d225712.png',
  30: '/assets/aistudio/030_Nikola_Bartunkova_3e013e19.png',
  31: '/assets/aistudio/031_Ekaterina_Alexandrova_f156530f.png',
  32: '/assets/aistudio/032_Ann_Li_902c4a47.png',
  33: '/assets/aistudio/033_Sara_Bejlek_cb0eabbe.png',
  34: '/assets/aistudio/034_Diane_Parry_6eefffe3.png',
  35: '/assets/aistudio/035_Jasmine_Paolini_a2d70265.png',
  36: '/assets/aistudio/036_Peyton_Stearns_7cb2e674.png',
  37: '/assets/aistudio/037_Talia_Gibson_f1dbae00.png',
  38: '/assets/aistudio/038_Xinyu_Wang_9c1a8574.png',
  39: '/assets/aistudio/039_Donna_Vekic_a115342c.png',
  40: '/assets/aistudio/040_Liudmila_Samsonova_cb4305cb.png',
  41: '/assets/aistudio/041_Ashlyn_Krueger_b5cea1e8.png',
  42: '/assets/aistudio/042_Daria_Snigur_613b65e7.png',
  43: '/assets/aistudio/043_Magda_Linette_9d64b786.png',
  44: '/assets/aistudio/044_Hailey_Baptiste_5cf33d22.png',
  45: '/assets/aistudio/045_Katerina_Siniakova_c25bf761.png',
  46: '/assets/aistudio/046_Kimberly_Birrell_4d3cdbbd.png',
  47: '/assets/aistudio/047_Cristina_Bucsa_fb12e983.png',
  48: '/assets/aistudio/048_Barbora_Krejcikova_bcec9e67.png',
  49: '/assets/aistudio/049_Katie_Boulter_89989c72.png',
  50: '/assets/aistudio/050_Magdalena_Frech_0fac74be.png',
  51: '/assets/aistudio/051_Sonay_Kartal_c497328b.png',
  52: '/assets/aistudio/052_Karolina_Pliskova_0a472c91.png',
  53: '/assets/aistudio/053_Lilli_Tagger_c61a97f4.png',
  54: '/assets/aistudio/054_Yuliia_Starodubtseva_d9665697.png',
  55: '/assets/aistudio/055_Paula_Badosa_52d98274.png',
  56: '/assets/aistudio/056_Clara_Tauson_890f0362.png',
  57: '/assets/aistudio/057_Alycia_Parks_25342f07.png',
  58: '/assets/aistudio/058_Kamilla_Rakhimova_15d5471e.png',
  59: '/assets/aistudio/059_Janice_Tjen_2e84d1d7.png',
  61: '/assets/aistudio/061_Yulia_Putintseva_0ba8c3de.png',
  62: '/assets/aistudio/062_Lanlana_Tararudee_fd2886d0.png',
  63: '/assets/aistudio/063_Caty_Mcnally_e115020f.png',
  64: '/assets/aistudio/064_Tatjana_Maria_b151b496.png',
  65: '/assets/aistudio/065_Anhelina_Kalinina_9b5a92e3.png',
  67: '/assets/aistudio/067_Elena-Gabriela_Ruse_b7394e5e.png',
  68: '/assets/aistudio/068_Camila_Osorio_6a50c892.png',
  69: '/assets/aistudio/069_Maria_Timofeeva_2e2c36d7.png',
  70: '/assets/aistudio/070_Kaitlin_Quevedo_a89ae224.png',
  71: '/assets/aistudio/071_Elisabetta_Cocciaretto_54bc3e10.png',
  73: '/assets/aistudio/073_Daria_Kasatkina_9b56e4a0.png',
  74: '/assets/aistudio/074_Anna_Bondar_c425713e.png',
  75: '/assets/aistudio/075_Mayar_Sherif_6aa703ea.png',
  76: '/assets/aistudio/076_Bianca_Andreescu_7f4319ca.png',
  77: '/assets/aistudio/077_Alina_Korneeva_db1e4bf9.png',
  79: '/assets/aistudio/079_Mananchaya_Sawangkaew_65e1a17b.png',
  80: '/assets/aistudio/080_Katie_Volynets_f2da9836.png',
  81: '/assets/aistudio/081_Jaqueline_Cristian_20d306e6.png',
  82: '/assets/aistudio/082_Xiyu_Wang_49b0c1a4.png',
  83: '/assets/aistudio/083_Alina_Charaeva_37ad3a53.png',
  85: '/assets/aistudio/085_Tereza_Valentova_819a3c0b.png',
  86: '/assets/aistudio/086_Harriet_Dart_53c4c706.png',
  87: '/assets/aistudio/087_Polina_Kudermetova_74f1f758.png',
  88: '/assets/aistudio/088_Aliaksandra_Sasnovich_d719b877.png',
  89: '/assets/aistudio/089_Maya_Joint_f754e812.png',
  91: '/assets/aistudio/091_Viktorija_Golubic_6fc5798f.png',
  92: '/assets/aistudio/092_Shuai_Zhang_02016c8d.png',
  93: '/assets/aistudio/093_Sinja_Kraus_d2202433.png',
  94: '/assets/aistudio/094_Darja_Vidmanova_ac83a78d.png',
  95: '/assets/aistudio/095_Taylah_Preston_5e8fb387.png',
  97: '/assets/aistudio/097_Anna_Blinkova_78f8703f.png',
  98: '/assets/aistudio/098_Anastasia_Zakharova_367fc530.png',
  99: '/assets/aistudio/099_Dayana_Yastremska_4cd6fa54.png',
  100: '/assets/aistudio/100_Jessica_Bouzas_Maneiro_046893db.png',
};

/**
 * Verified official 2026 WTA player torso/headshot PNG assets (fallback for players outside local #001–#054 batch).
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

function normalizePortraitToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildNameCatalog(catalog: Record<number, string>): Array<{ key: string; tokens: string[]; url: string }> {
  return Object.values(catalog).map((url) => {
    const file = url.split('/').pop() ?? '';
    const stripped = file
      .replace(/^\d+_/, '')
      .replace(/_[a-f0-9]{8}\.png$/i, '')
      .replace(/_/g, ' ');
    const key = normalizePortraitToken(stripped);
    return { key, tokens: key.split(' ').filter(Boolean), url };
  });
}

const ATP_PORTRAIT_BY_NAME = buildNameCatalog(LOCAL_ATP_PORTRAIT_CATALOG);
const WTA_PORTRAIT_BY_NAME = buildNameCatalog(LOCAL_WTA_PORTRAIT_CATALOG);

function findLocalPortraitByName(player: PlayerIdentity): string | null {
  const catalog = player.tour === 'WTA' ? WTA_PORTRAIT_BY_NAME : ATP_PORTRAIT_BY_NAME;
  const full = normalizePortraitToken(player.officialName);
  const fullTokens = full.split(' ').filter(Boolean);
  if (fullTokens.length === 0) return null;

  // 1. Exact full name match
  const exact = catalog.find((entry) => entry.key === full);
  if (exact) return exact.url;

  // 2. Match last name (+ first name initial/token if catalog has multiple words)
  const last = fullTokens[fullTokens.length - 1];
  const first = fullTokens[0];
  const matchingLast = catalog.filter((entry) => entry.tokens[entry.tokens.length - 1] === last);
  if (matchingLast.length === 1) {
    const only = matchingLast[0];
    if (only.tokens.length === 1 || only.tokens[0] === first) return only.url;
  }
  const fullContains = matchingLast.find((entry) =>
    entry.tokens.every((t) => fullTokens.includes(t))
  );
  if (fullContains) return fullContains.url;
  return null;
}

function getPlayerHeadshotInfo(player: PlayerIdentity): { url: string; isLocalCutout: boolean } | null {
  const localUrl = LOCAL_ATP_PORTRAITS[player.playerId] ?? LOCAL_WTA_PORTRAITS[player.playerId];
  if (localUrl) {
    return { url: localUrl, isLocalCutout: true };
  }
  const byName = findLocalPortraitByName(player);
  if (byName) {
    return { url: byName, isLocalCutout: true };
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

interface PortraitSnapshot {
  key: string;
  player: PlayerIdentity;
  url: string | null;
  isLocalCutout: boolean;
}

const GLITCH_DURATION_MS = 560;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function renderPedestalContent(player: PlayerIdentity) {
  return (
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
  );
}

function renderPodiumLayer(
  snapshot: PortraitSnapshot,
  mode: 'idle' | 'glitch-out' | 'glitch-in',
  options?: {
    hasError?: boolean;
    isReady?: boolean;
    imgRef?: React.RefObject<HTMLImageElement | null>;
    onLoad?: () => void;
    onError?: () => void;
    customClassName?: string;
  }
) {
  const showImg = Boolean(snapshot.url) && !options?.hasError;
  const isGlitching = mode === 'glitch-out' || mode === 'glitch-in';
  const baseAnimClass =
    mode === 'glitch-out'
      ? 'podium-glitch-out-base'
      : mode === 'glitch-in'
      ? 'podium-glitch-in-base'
      : '';
  const sliceAClass =
    mode === 'glitch-out' ? 'podium-glitch-out-slice-a' : 'podium-glitch-in-slice-a';
  const sliceBClass =
    mode === 'glitch-out' ? 'podium-glitch-out-slice-b' : 'podium-glitch-in-slice-b';
  const customClassName = options?.customClassName?.trim() ?? '';

  if (showImg) {
    const positionClass = customClassName
      ? customClassName
      : snapshot.isLocalCutout
      ? '-left-2 h-[93%] w-[53%]'
      : '-left-1 h-[93%] w-[49%]';
    const readyOpacityClass = options?.isReady === false ? 'opacity-0' : '';
    const baseImgLayout = customClassName
      ? 'relative block h-full w-auto max-w-full'
      : 'absolute inset-0 w-full h-full';

    return (
      <div
        key={`${snapshot.key}-${mode}`}
        className={`absolute bottom-0 ${positionClass} z-10 pointer-events-none select-none transition-transform duration-300 group-hover:scale-[1.03] ${readyOpacityClass}`}
      >
        <img
          ref={options?.imgRef}
          src={snapshot.url!}
          alt={mode === 'glitch-out' ? '' : snapshot.player.officialName}
          aria-hidden={mode === 'glitch-out' ? true : undefined}
          referrerPolicy={snapshot.isLocalCutout ? undefined : 'no-referrer'}
          decoding="async"
          onLoad={options?.onLoad}
          onError={options?.onError}
          className={`${baseImgLayout} object-contain object-bottom drop-shadow-[0_8px_18px_rgba(6,9,18,0.65)] will-change-[opacity,transform,clip-path] ${baseAnimClass}`}
        />
        {isGlitching && (
          <>
            <img
              src={snapshot.url!}
              alt=""
              aria-hidden="true"
              referrerPolicy={snapshot.isLocalCutout ? undefined : 'no-referrer'}
              decoding="async"
              className={`absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none will-change-[opacity,transform,clip-path] ${sliceAClass}`}
            />
            <img
              src={snapshot.url!}
              alt=""
              aria-hidden="true"
              referrerPolicy={snapshot.isLocalCutout ? undefined : 'no-referrer'}
              decoding="async"
              className={`absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none will-change-[opacity,transform,clip-path] ${sliceBClass}`}
            />
          </>
        )}
      </div>
    );
  }

  // Strong editorial monogram pedestal fallback (fills bottom-left height cleanly without encroaching on right data cluster)
  const fallbackPositionClass = customClassName ? customClassName : 'left-3 h-[82%] w-[39%]';
  return (
    <div
      key={`${snapshot.key}-${mode}`}
      className={`absolute bottom-0 ${fallbackPositionClass} z-10 flex flex-col items-center justify-end pointer-events-none select-none`}
      aria-label={mode === 'glitch-out' ? undefined : snapshot.player.officialName}
      aria-hidden={mode === 'glitch-out' ? true : undefined}
    >
      <div className={`relative w-full max-w-[116px] flex justify-center ${baseAnimClass}`}>
        {renderPedestalContent(snapshot.player)}
        {isGlitching && (
          <>
            <div className={`absolute inset-0 flex justify-center pointer-events-none ${sliceAClass}`}>
              {renderPedestalContent(snapshot.player)}
            </div>
            <div className={`absolute inset-0 flex justify-center pointer-events-none ${sliceBClass}`}>
              {renderPedestalContent(snapshot.player)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Subtle razor-thin cyan/coral/white horizontal signal-tear bars displayed strictly
 * over the portrait zone during a glitch swap burst.
 */
function renderGlitchScanLines(burstKey: string, customClassName?: string) {
  const widthClass = customClassName ? 'w-full h-full' : 'h-[93%] w-[52%]';
  return (
    <div
      key={`scan-${burstKey}`}
      aria-hidden="true"
      className={`absolute bottom-0 left-0 ${widthClass} z-[15] pointer-events-none overflow-hidden`}
    >
      <div className="podium-glitch-scan-wrap relative w-full h-full">
        <div
          className="absolute left-0 right-[8%] top-[24%] h-[2px] bg-[#00F5B8] shadow-[0_0_8px_rgba(0,245,184,0.9)]"
        />
        <div
          className="absolute left-[10%] right-0 top-[46%] h-[1.5px] bg-white/95 shadow-[0_0_6px_rgba(255,255,255,0.85)]"
        />
        <div
          className="absolute left-[4%] right-[14%] top-[62%] h-[2px] bg-[#FF4D2E] shadow-[0_0_8px_rgba(255,77,46,0.9)]"
        />
      </div>
    </div>
  );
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

  // Pro broadcast glitch-swap state for the podium variant
  const revisionRef = useRef(0);
  const exitTimerRef = useRef<number | null>(null);
  const activeImgRef = useRef<HTMLImageElement | null>(null);
  const [activeSnapshot, setActiveSnapshot] = useState<PortraitSnapshot>(() => ({
    key: `${player.playerId}-0`,
    player,
    url: headshotUrl,
    isLocalCutout,
  }));
  const [prevSnapshot, setPrevSnapshot] = useState<PortraitSnapshot | null>(null);
  const [prevHadError, setPrevHadError] = useState(false);
  const [isImageReady, setIsImageReady] = useState<boolean>(() => !headshotUrl);
  const [isGlitching, setIsGlitching] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [player.playerId, headshotUrl]);

  useEffect(() => {
    if (variant !== 'podium') return;
    if (
      activeSnapshot.player.playerId === player.playerId &&
      activeSnapshot.url === headshotUrl
    ) {
      return;
    }

    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }

    const nextKey = `${player.playerId}-${++revisionRef.current}`;

    if (prefersReducedMotion()) {
      setPrevSnapshot(null);
      setIsGlitching(false);
      setActiveSnapshot({
        key: nextKey,
        player,
        url: headshotUrl,
        isLocalCutout,
      });
      setHasError(false);
      setIsImageReady(!headshotUrl);
      return;
    }

    setPrevSnapshot(activeSnapshot);
    setPrevHadError(hasError);
    setActiveSnapshot({
      key: nextKey,
      player,
      url: headshotUrl,
      isLocalCutout,
    });
    setHasError(false);
    setIsImageReady(!headshotUrl);
    setIsGlitching(true);
  }, [variant, player, headshotUrl, isLocalCutout, activeSnapshot, hasError]);

  // Run glitch finish countdown only once the incoming image is ready (or has no image/errored)
  useEffect(() => {
    if (variant !== 'podium' || !isGlitching) return;
    const readyToBurst = isImageReady || !activeSnapshot.url || hasError;
    if (!readyToBurst) return;

    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
    }
    exitTimerRef.current = window.setTimeout(() => {
      setPrevSnapshot(null);
      setIsGlitching(false);
      exitTimerRef.current = null;
    }, GLITCH_DURATION_MS);

    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [variant, isGlitching, isImageReady, activeSnapshot.key, activeSnapshot.url, hasError]);

  useLayoutEffect(() => {
    if (variant !== 'podium' || !activeSnapshot.url || hasError) {
      return;
    }
    const imgEl = activeImgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      setIsImageReady(true);
    }
  }, [variant, activeSnapshot.key, activeSnapshot.url, hasError]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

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

  const incomingReady = isImageReady || !activeSnapshot.url || hasError;
  const activeBurst = isGlitching && incomingReady;

  // Podium variant: broadcast-grade RGB slice glitch swap over the sharp 4-band diagonal ribbon
  return (
    <>
      {prevSnapshot &&
        prevSnapshot.key !== activeSnapshot.key &&
        renderPodiumLayer(prevSnapshot, activeBurst ? 'glitch-out' : 'idle', {
          hasError: prevHadError,
          isReady: true,
          customClassName: className,
        })}
      {renderPodiumLayer(activeSnapshot, activeBurst ? 'glitch-in' : 'idle', {
        hasError,
        isReady: incomingReady,
        imgRef: activeImgRef,
        onLoad: () => setIsImageReady(true),
        onError: () => {
          setHasError(true);
          setIsImageReady(true);
        },
        customClassName: className,
      })}
      {activeBurst && renderGlitchScanLines(activeSnapshot.key, className)}
    </>
  );
};
