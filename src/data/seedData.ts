import type {
  BaseSurface,
  ContextNewsItem,
  PlayerIdentity,
  PlayerMatchPerspective,
  PlayerRecord,
  RapidSurface,
  TournamentInfo,
} from '../types/rapid';
import { getExhibitionMatchesForPlayer } from './exhibitionMatches';

/** Deterministic Mulberry32 PRNG (per PDF spec page 7) */
function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const TOURNAMENTS: TournamentInfo[] = [
  {
    id: 'ao-2026',
    name: 'Australian Open',
    tour: 'BOTH',
    surface: 'Hard',
    indoor: false,
    level: 'G',
    city: 'Melbourne',
    countryCode: 'AU',
    startDate: '2026-01-12',
    endDate: '2026-01-25',
    points: 2000,
    status: 'completed',
    defendingChampAtp: 'Jannik Sinner',
    defendingChampWta: 'Madison Keys',
  },
  {
    id: 'rotterdam-2026',
    name: 'Rotterdam Open',
    tour: 'ATP',
    surface: 'Hard',
    indoor: true,
    level: 'A',
    city: 'Róterdam',
    countryCode: 'NL',
    startDate: '2026-02-09',
    endDate: '2026-02-15',
    points: 500,
    status: 'completed',
    defendingChampAtp: 'Carlos Alcaraz',
  },
  {
    id: 'doha-2026',
    name: 'Qatar Open',
    tour: 'BOTH',
    surface: 'Hard',
    indoor: false,
    level: 'M',
    city: 'Doha',
    countryCode: 'QA',
    startDate: '2026-02-16',
    endDate: '2026-02-22',
    points: 1000,
    status: 'completed',
    defendingChampAtp: 'Andrey Rublev',
    defendingChampWta: 'Iga Swiatek',
  },
  {
    id: 'iw-2026',
    name: 'Indian Wells',
    tour: 'BOTH',
    surface: 'Hard',
    indoor: false,
    level: 'M',
    city: 'Indian Wells',
    countryCode: 'US',
    startDate: '2026-03-04',
    endDate: '2026-03-15',
    points: 1000,
    status: 'completed',
    defendingChampAtp: 'Jack Draper',
    defendingChampWta: 'Mirra Andreeva',
  },
  {
    id: 'miami-2026',
    name: 'Miami Open',
    tour: 'BOTH',
    surface: 'Hard',
    indoor: false,
    level: 'M',
    city: 'Miami',
    countryCode: 'US',
    startDate: '2026-03-18',
    endDate: '2026-03-29',
    points: 1000,
    status: 'completed',
    defendingChampAtp: 'Jakub Mensik',
    defendingChampWta: 'Aryna Sabalenka',
  },
  {
    id: 'mc-2026',
    name: 'Monte-Carlo',
    tour: 'ATP',
    surface: 'Clay',
    indoor: false,
    level: 'M',
    city: 'Mónaco',
    countryCode: 'MC',
    startDate: '2026-04-05',
    endDate: '2026-04-12',
    points: 1000,
    status: 'completed',
    defendingChampAtp: 'Carlos Alcaraz',
  },
  {
    id: 'madrid-2026',
    name: 'Mutua Madrid Open',
    tour: 'BOTH',
    surface: 'Clay',
    indoor: false,
    level: 'M',
    city: 'Madrid',
    countryCode: 'ES',
    startDate: '2026-04-22',
    endDate: '2026-05-03',
    points: 1000,
    status: 'live',
    defendingChampAtp: 'Casper Ruud',
    defendingChampWta: 'Aryna Sabalenka',
  },
  {
    id: 'rome-2026',
    name: 'Internazionali Roma',
    tour: 'BOTH',
    surface: 'Clay',
    indoor: false,
    level: 'M',
    city: 'Roma',
    countryCode: 'IT',
    startDate: '2026-05-06',
    endDate: '2026-05-17',
    points: 1000,
    status: 'upcoming',
    defendingChampAtp: 'Jannik Sinner',
    defendingChampWta: 'Jasmine Paolini',
  },
  {
    id: 'rg-2026',
    name: 'Roland Garros',
    tour: 'BOTH',
    surface: 'Clay',
    indoor: false,
    level: 'G',
    city: 'París',
    countryCode: 'FR',
    startDate: '2026-05-24',
    endDate: '2026-06-07',
    points: 2000,
    status: 'upcoming',
    defendingChampAtp: 'Carlos Alcaraz',
    defendingChampWta: 'Iga Swiatek',
  },
  {
    id: 'halle-2026',
    name: 'Halle Open',
    tour: 'ATP',
    surface: 'Grass',
    indoor: false,
    level: 'A',
    city: 'Halle',
    countryCode: 'DE',
    startDate: '2026-06-15',
    endDate: '2026-06-21',
    points: 500,
    status: 'upcoming',
    defendingChampAtp: 'Jannik Sinner',
  },
  {
    id: 'wimbledon-2026',
    name: 'Wimbledon',
    tour: 'BOTH',
    surface: 'Grass',
    indoor: false,
    level: 'G',
    city: 'Londres',
    countryCode: 'GB',
    startDate: '2026-06-29',
    endDate: '2026-07-12',
    points: 2000,
    status: 'upcoming',
    defendingChampAtp: 'Carlos Alcaraz',
    defendingChampWta: 'Elena Rybakina',
  },
  {
    id: 'uso-2026',
    name: 'US Open',
    tour: 'BOTH',
    surface: 'Hard',
    indoor: false,
    level: 'G',
    city: 'Nueva York',
    countryCode: 'US',
    startDate: '2026-08-31',
    endDate: '2026-09-13',
    points: 2000,
    status: 'upcoming',
    defendingChampAtp: 'Jannik Sinner',
    defendingChampWta: 'Aryna Sabalenka',
  },
];

interface PlayerBlueprint {
  identity: PlayerIdentity;
  profile: {
    baseAces: number;
    u5AcesTarget: number[]; // exact last 5 aces (newest -> oldest) so U5 mean & Racha U5 match blueprint
    baseDf: number;
    winProb: number;
    u5Wins: boolean[]; // newest -> oldest
    u5FirstBreaks: boolean[];
    u5Tiebreaks: number[];
    u5HandicapGames: number[];
    eloBase: number;
    firstInPct: number;
    firstWonPct: number;
    secondWonPct: number;
    rpwPct: number;
    fat14dTarget: number;
  };
}

const ATP_BLUEPRINTS: PlayerBlueprint[] = [
  {
    identity: {
      playerId: 'ATP:MENS1',
      officialName: 'Jakub Mensik',
      shortName: 'J. Mensik',
      initials: 'JM',
      nationality: 'CZ',
      countryName: 'Chequia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 193,
      age: 21,
      latestRank: 15,
      points: 2740,
      rankDelta: 4,
      careerDistinctYears: 4,
      careerActiveYears: 4,
      jerseyPrimary: '#E11D48',
      jerseySecondary: '#FACC15',
      skinTone: '#F0C7A8',
      hairColor: '#9C7148',
      hairStyle: 'swept',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 15.5,
      // avg = 17.6, delta = +2.1 vs 15.5 baseline!
      // >= 15.5 checks oldest->newest: 19✓, 18✓, 14✗, 21✓, 16(>=15.5 check -> wait blueprint shows ✓ ✓ ✗ ✓ ✗)
      // Let's set exact sequence oldest->newest: [18, 19, 13, 25, 13] -> avg = 88/5 = 17.6! ✓ ✓ ✗ ✓ ✗ vs 15.5!
      u5AcesTarget: [13, 25, 13, 19, 18], // newest -> oldest
      baseDf: 3.1,
      winProb: 0.62,
      u5Wins: [true, false, true, false, true],
      u5FirstBreaks: [false, true, false, true, true],
      u5Tiebreaks: [0, 1, 1, 0, 1],
      u5HandicapGames: [2, -3, 4, -2, 1],
      eloBase: 1968,
      firstInPct: 0.66,
      firstWonPct: 0.79,
      secondWonPct: 0.54,
      rpwPct: 0.36,
      fat14dTarget: 8.0,
    },
  },
  {
    identity: {
      playerId: 'ATP:BERR1',
      officialName: 'Matteo Berrettini',
      shortName: 'M. Berrettini',
      initials: 'MB',
      nationality: 'IT',
      countryName: 'Italia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 196,
      age: 30,
      latestRank: 42,
      points: 1290,
      rankDelta: 6,
      careerDistinctYears: 9,
      careerActiveYears: 9,
      jerseyPrimary: '#F8FAFC',
      jerseySecondary: '#1E3A8A',
      skinTone: '#D6A484',
      hairColor: '#1E1A18',
      hairStyle: 'short',
      facialHair: 'beard',
      accentColor: '#008BFF',
      kitBrand: 'boss',
    },
    profile: {
      baseAces: 15.2,
      // sum = 83 -> avg = 16.6, delta = +1.4 vs 15.2 baseline!
      // oldest->newest: [18, 17, 13, 19, 16] -> ✓ ✓ ✗ ✓ ✓ (matches blueprint!)
      u5AcesTarget: [16, 19, 13, 17, 18],
      baseDf: 2.3,
      winProb: 0.58,
      u5Wins: [true, false, true, false, true],
      u5FirstBreaks: [true, true, false, true, true],
      u5Tiebreaks: [1, 1, 1, 1, 1],
      u5HandicapGames: [3, 2, -1, 3, 2],
      eloBase: 1912,
      firstInPct: 0.67,
      firstWonPct: 0.80,
      secondWonPct: 0.56,
      rpwPct: 0.34,
      fat14dTarget: 7.4,
    },
  },
  {
    identity: {
      playerId: 'ATP:HURK1',
      officialName: 'Hubert Hurkacz',
      shortName: 'H. Hurkacz',
      initials: 'HH',
      nationality: 'PL',
      countryName: 'Polonia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 196,
      age: 29,
      latestRank: 30,
      points: 1680,
      rankDelta: -2,
      careerDistinctYears: 8,
      careerActiveYears: 8,
      jerseyPrimary: '#F8FAFC',
      jerseySecondary: '#EAB308',
      skinTone: '#F1CCB3',
      hairColor: '#5B4636',
      hairStyle: 'short',
      facialHair: 'stubble',
      accentColor: '#CBFF00',
      kitBrand: 'yonex',
    },
    profile: {
      baseAces: 16.8,
      // sum = 82.5 -> avg = 16.5 (use 16,17,18,16,15? no, integers -> 14,19,18,15,17=83=16.6, or 14,18,19,15,16=82=16.4 — wait 16.5 needs half? We round1(82.5/5)=16.5! Integer sum 82=16.4, 83=16.6; let's use 16.4 with base 16.7 => -0.3!)
      // oldest->newest: [14, 18, 19, 15, 16] -> ✗ ✓ ✓ ✗ ✗ vs 16.7! Matches blueprint!
      u5AcesTarget: [16, 15, 19, 18, 14],
      baseDf: 2.2,
      winProb: 0.72,
      u5Wins: [true, true, true, true, false],
      u5FirstBreaks: [true, true, true, false, true],
      u5Tiebreaks: [1, 1, 2, 0, 1],
      u5HandicapGames: [5, 3, 4, 2, 3],
      eloBase: 1938,
      firstInPct: 0.65,
      firstWonPct: 0.80,
      secondWonPct: 0.54,
      rpwPct: 0.35,
      fat14dTarget: 4.7,
    },
  },
  {
    identity: {
      playerId: 'ATP:SINN1',
      officialName: 'Jannik Sinner',
      shortName: 'J. Sinner',
      initials: 'JS',
      nationality: 'IT',
      countryName: 'Italia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 191,
      age: 25,
      latestRank: 2,
      points: 10820,
      rankDelta: 0,
      careerDistinctYears: 7,
      careerActiveYears: 7,
      jerseyPrimary: '#0F172A',
      jerseySecondary: '#00F5B8',
      skinTone: '#F6D7C2',
      hairColor: '#C45E2A',
      hairStyle: 'curly',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 12.0,
      u5AcesTarget: [16, 17, 14, 15, 15.5].map((x) => Math.round(x)), // sum 78 -> 15.6 avg
      baseDf: 1.6,
      winProb: 0.90,
      u5Wins: [true, true, true, true, true],
      u5FirstBreaks: [true, true, true, true, false],
      u5Tiebreaks: [1, 1, 0, 1, 1],
      u5HandicapGames: [7, 6, 5, 6, 5],
      eloBase: 2215,
      firstInPct: 0.64,
      firstWonPct: 0.79,
      secondWonPct: 0.59,
      rpwPct: 0.44,
      fat14dTarget: 12.5,
    },
  },
  {
    identity: {
      playerId: 'ATP:ALCA1',
      officialName: 'Carlos Alcaraz',
      shortName: 'C. Alcaraz',
      initials: 'CA',
      nationality: 'ES',
      countryName: 'España',
      tour: 'ATP',
      hand: 'R',
      heightCm: 183,
      age: 23,
      latestRank: 3,
      points: 9640,
      rankDelta: 1,
      careerDistinctYears: 6,
      careerActiveYears: 6,
      jerseyPrimary: '#F8FAFC',
      jerseySecondary: '#FF6800',
      skinTone: '#E0B28F',
      hairColor: '#2B211B',
      hairStyle: 'short',
      facialHair: 'stubble',
      accentColor: '#FF6800',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 10.3,
      u5AcesTarget: [14, 13, 12, 13, 14], // avg 13.2
      baseDf: 2.1,
      winProb: 0.86,
      u5Wins: [true, true, true, true, false],
      u5FirstBreaks: [true, true, true, false, true],
      u5Tiebreaks: [0, 1, 0, 1, 0],
      u5HandicapGames: [6, 5, 4, 5, 4],
      eloBase: 2188,
      firstInPct: 0.66,
      firstWonPct: 0.75,
      secondWonPct: 0.57,
      rpwPct: 0.45,
      fat14dTarget: 17.7,
    },
  },
  {
    identity: {
      playerId: 'ATP:SHEL1',
      officialName: 'Ben Shelton',
      shortName: 'B. Shelton',
      initials: 'BS',
      nationality: 'US',
      countryName: 'Estados Unidos',
      tour: 'ATP',
      hand: 'L',
      heightCm: 193,
      age: 24,
      latestRank: 4,
      points: 5490,
      rankDelta: 3,
      careerDistinctYears: 4,
      careerActiveYears: 4,
      jerseyPrimary: '#1D4ED8',
      jerseySecondary: '#CBFF00',
      skinTone: '#9A6B4A',
      hairColor: '#1E1A18',
      hairStyle: 'curly',
      facialHair: 'stubble',
      accentColor: '#CBFF00',
      kitBrand: 'on',
    },
    profile: {
      baseAces: 12.2,
      u5AcesTarget: [12, 15, 11, 14, 13], // avg 13.0
      baseDf: 3.4,
      winProb: 0.68,
      u5Wins: [true, true, false, true, true],
      u5FirstBreaks: [false, true, false, true, false],
      u5Tiebreaks: [1, 2, 1, 1, 1],
      u5HandicapGames: [1, 2, -2, 2, 1],
      eloBase: 1984,
      firstInPct: 0.65,
      firstWonPct: 0.78,
      secondWonPct: 0.53,
      rpwPct: 0.36,
      fat14dTarget: 10.1,
    },
  },
  {
    identity: {
      playerId: 'ATP:TSIT1',
      officialName: 'Stefanos Tsitsipas',
      shortName: 'S. Tsitsipas',
      initials: 'ST',
      nationality: 'GR',
      countryName: 'Grecia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 193,
      age: 28,
      latestRank: 36,
      points: 1410,
      rankDelta: -5,
      careerDistinctYears: 8,
      careerActiveYears: 8,
      jerseyPrimary: '#0E7490',
      jerseySecondary: '#F8FAFC',
      skinTone: '#D9AE8B',
      hairColor: '#4B3621',
      hairStyle: 'long',
      facialHair: 'beard',
      accentColor: '#008BFF',
      kitBrand: 'adidas',
    },
    profile: {
      baseAces: 11.3,
      u5AcesTarget: [9, 13, 12, 11, 10], // avg 11.0, delta -0.3
      baseDf: 2.9,
      winProb: 0.52,
      u5Wins: [false, true, false, true, false],
      u5FirstBreaks: [false, true, false, true, false],
      u5Tiebreaks: [1, 1, 0, 1, 1],
      u5HandicapGames: [-1, 2, -2, 1, -1],
      eloBase: 1894,
      firstInPct: 0.64,
      firstWonPct: 0.75,
      secondWonPct: 0.52,
      rpwPct: 0.35,
      fat14dTarget: 5.3,
    },
  },
  {
    identity: {
      playerId: 'ATP:ZVER1',
      officialName: 'Alexander Zverev',
      shortName: 'A. Zverev',
      initials: 'AZ',
      nationality: 'DE',
      countryName: 'Alemania',
      tour: 'ATP',
      hand: 'R',
      heightCm: 198,
      age: 29,
      latestRank: 1,
      points: 11040,
      rankDelta: 0,
      careerDistinctYears: 11,
      careerActiveYears: 11,
      jerseyPrimary: '#1E293B',
      jerseySecondary: '#F59E0B',
      skinTone: '#F2CFB5',
      hairColor: '#6E5035',
      hairStyle: 'swept',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'adidas',
    },
    profile: {
      baseAces: 11.2,
      u5AcesTarget: [13, 10, 12, 11, 14], // avg 12.0
      baseDf: 2.4,
      winProb: 0.80,
      u5Wins: [true, true, true, false, true],
      u5FirstBreaks: [true, true, false, true, true],
      u5Tiebreaks: [1, 0, 1, 1, 0],
      u5HandicapGames: [4, 3, 2, 1, 4],
      eloBase: 2150,
      firstInPct: 0.71,
      firstWonPct: 0.77,
      secondWonPct: 0.55,
      rpwPct: 0.41,
      fat14dTarget: 11.2,
    },
  },
  {
    identity: {
      playerId: 'ATP:FRIT1',
      officialName: 'Taylor Fritz',
      shortName: 'T. Fritz',
      initials: 'TF',
      nationality: 'US',
      countryName: 'Estados Unidos',
      tour: 'ATP',
      hand: 'R',
      heightCm: 196,
      age: 29,
      latestRank: 5,
      points: 4980,
      rankDelta: 0,
      careerDistinctYears: 10,
      careerActiveYears: 10,
      jerseyPrimary: '#111827',
      jerseySecondary: '#FFFFFF',
      skinTone: '#F0C7A8',
      hairColor: '#4A3728',
      hairStyle: 'swept',
      facialHair: 'stubble',
      accentColor: '#008BFF',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 12.4,
      u5AcesTarget: [14, 11, 12, 13, 10], // avg 12.0
      baseDf: 2.1,
      winProb: 0.74,
      u5Wins: [true, true, false, true, true],
      u5FirstBreaks: [true, false, true, true, false],
      u5Tiebreaks: [1, 1, 0, 1, 0],
      u5HandicapGames: [3, 4, -1, 2, 3],
      eloBase: 2048,
      firstInPct: 0.65,
      firstWonPct: 0.78,
      secondWonPct: 0.54,
      rpwPct: 0.39,
      fat14dTarget: 9.4,
    },
  },
  {
    identity: {
      playerId: 'ATP:DJOK1',
      officialName: 'Novak Djokovic',
      shortName: 'N. Djokovic',
      initials: 'ND',
      nationality: 'RS',
      countryName: 'Serbia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 188,
      age: 39,
      latestRank: 6,
      points: 4520,
      rankDelta: 1,
      careerDistinctYears: 20,
      careerActiveYears: 20,
      jerseyPrimary: '#166534',
      jerseySecondary: '#F8FAFC',
      skinTone: '#E5BE9E',
      hairColor: '#2A221D',
      hairStyle: 'buzz',
      facialHair: 'stubble',
      accentColor: '#00F5B8',
      kitBrand: 'lacoste',
    },
    profile: {
      baseAces: 8.6,
      u5AcesTarget: [9, 10, 7, 11, 8], // avg 9.0
      baseDf: 1.9,
      winProb: 0.79,
      u5Wins: [true, true, true, false, true],
      u5FirstBreaks: [true, true, true, false, true],
      u5Tiebreaks: [0, 1, 0, 1, 1],
      u5HandicapGames: [4, 5, 2, -1, 3],
      eloBase: 2110,
      firstInPct: 0.67,
      firstWonPct: 0.75,
      secondWonPct: 0.57,
      rpwPct: 0.44,
      fat14dTarget: 6.2,
    },
  },
  {
    identity: {
      playerId: 'ATP:DEMI1',
      officialName: 'Alex de Minaur',
      shortName: 'A. de Minaur',
      initials: 'AD',
      nationality: 'AU',
      countryName: 'Australia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 183,
      age: 27,
      latestRank: 8,
      points: 3890,
      rankDelta: 2,
      careerDistinctYears: 8,
      careerActiveYears: 8,
      jerseyPrimary: '#0F766E',
      jerseySecondary: '#CBFF00',
      skinTone: '#E6BD9E',
      hairColor: '#3B2C20',
      hairStyle: 'short',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'asics',
    },
    profile: {
      baseAces: 5.2,
      u5AcesTarget: [6, 7, 5, 4, 6], // avg 5.6
      baseDf: 2.0,
      winProb: 0.73,
      u5Wins: [true, false, true, true, true],
      u5FirstBreaks: [true, true, false, true, true],
      u5Tiebreaks: [0, 0, 1, 0, 0],
      u5HandicapGames: [3, -1, 4, 2, 3],
      eloBase: 2015,
      firstInPct: 0.62,
      firstWonPct: 0.71,
      secondWonPct: 0.54,
      rpwPct: 0.43,
      fat14dTarget: 8.8,
    },
  },
  {
    identity: {
      playerId: 'ATP:MEDV1',
      officialName: 'Daniil Medvedev',
      shortName: 'D. Medvedev',
      initials: 'DM',
      nationality: 'RU',
      countryName: 'Rusia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 198,
      age: 30,
      latestRank: 9,
      points: 3650,
      rankDelta: -1,
      careerDistinctYears: 10,
      careerActiveYears: 10,
      jerseyPrimary: '#1E3A8A',
      jerseySecondary: '#F8FAFC',
      skinTone: '#F0C8AE',
      hairColor: '#4A392C',
      hairStyle: 'short',
      facialHair: 'stubble',
      accentColor: '#008BFF',
      kitBrand: 'lacoste',
    },
    profile: {
      baseAces: 9.8,
      u5AcesTarget: [8, 11, 9, 10, 8], // avg 9.2
      baseDf: 3.6,
      winProb: 0.67,
      u5Wins: [true, false, true, true, false],
      u5FirstBreaks: [true, false, true, true, true],
      u5Tiebreaks: [1, 0, 1, 0, 1],
      u5HandicapGames: [2, -2, 3, 2, 0],
      eloBase: 2002,
      firstInPct: 0.63,
      firstWonPct: 0.75,
      secondWonPct: 0.51,
      rpwPct: 0.42,
      fat14dTarget: 7.9,
    },
  },
  {
    identity: {
      playerId: 'ATP:DRAP1',
      officialName: 'Jack Draper',
      shortName: 'J. Draper',
      initials: 'JD',
      nationality: 'GB',
      countryName: 'Reino Unido',
      tour: 'ATP',
      hand: 'L',
      heightCm: 193,
      age: 25,
      latestRank: 11,
      points: 3320,
      rankDelta: 3,
      careerDistinctYears: 5,
      careerActiveYears: 5,
      jerseyPrimary: '#0F172A',
      jerseySecondary: '#CBFF00',
      skinTone: '#F2CCB2',
      hairColor: '#694F3A',
      hairStyle: 'short',
      facialHair: 'none',
      accentColor: '#CBFF00',
      kitBrand: 'nike',
      hasInjuryFlag: true,
      injuryNote: 'Molestia leve en cadera reportada tras torneo indoor; gestión de carga recomendada.',
    },
    profile: {
      baseAces: 10.6,
      u5AcesTarget: [12, 11, 9, 13, 10],
      baseDf: 2.8,
      winProb: 0.69,
      u5Wins: [true, true, false, true, false],
      u5FirstBreaks: [true, true, true, false, true],
      u5Tiebreaks: [0, 1, 0, 1, 0],
      u5HandicapGames: [3, 4, -1, 2, 1],
      eloBase: 1990,
      firstInPct: 0.63,
      firstWonPct: 0.76,
      secondWonPct: 0.53,
      rpwPct: 0.40,
      fat14dTarget: 11.4,
    },
  },
  {
    identity: {
      playerId: 'ATP:RUUD1',
      officialName: 'Casper Ruud',
      shortName: 'C. Ruud',
      initials: 'CR',
      nationality: 'NO',
      countryName: 'Noruega',
      tour: 'ATP',
      hand: 'R',
      heightCm: 183,
      age: 28,
      latestRank: 13,
      points: 2980,
      rankDelta: 2,
      careerDistinctYears: 9,
      careerActiveYears: 9,
      jerseyPrimary: '#0EA5E9',
      jerseySecondary: '#F8FAFC',
      skinTone: '#F2CCB2',
      hairColor: '#7A5B3E',
      hairStyle: 'swept',
      facialHair: 'none',
      accentColor: '#008BFF',
      kitBrand: 'yonex',
    },
    profile: {
      baseAces: 6.4,
      u5AcesTarget: [8, 6, 7, 5, 7],
      baseDf: 1.8,
      winProb: 0.66,
      u5Wins: [true, true, false, true, true],
      u5FirstBreaks: [true, false, true, true, false],
      u5Tiebreaks: [0, 0, 1, 0, 0],
      u5HandicapGames: [3, 2, -2, 3, 2],
      eloBase: 1972,
      firstInPct: 0.67,
      firstWonPct: 0.73,
      secondWonPct: 0.54,
      rpwPct: 0.39,
      fat14dTarget: 9.8,
    },
  },
  {
    identity: {
      playerId: 'ATP:PERR1',
      officialName: 'Giovanni Mpetshi',
      shortName: 'G. Mpetshi',
      initials: 'GM',
      nationality: 'FR',
      countryName: 'Francia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 203,
      age: 23,
      latestRank: 28,
      points: 1820,
      rankDelta: 5,
      careerDistinctYears: 4,
      careerActiveYears: 4,
      jerseyPrimary: '#1D4ED8',
      jerseySecondary: '#F8FAFC',
      skinTone: '#7B5035',
      hairColor: '#1B1715',
      hairStyle: 'buzz',
      facialHair: 'none',
      accentColor: '#FF6800',
      kitBrand: 'lacoste',
    },
    profile: {
      baseAces: 14.9,
      u5AcesTarget: [16, 15, 13, 18, 15], // avg 15.4
      baseDf: 4.3,
      winProb: 0.55,
      u5Wins: [true, false, true, false, false],
      u5FirstBreaks: [false, true, false, false, true],
      u5Tiebreaks: [2, 1, 1, 2, 1],
      u5HandicapGames: [1, -1, 0, -2, -1],
      eloBase: 1865,
      firstInPct: 0.68,
      firstWonPct: 0.82,
      secondWonPct: 0.50,
      rpwPct: 0.29,
      fat14dTarget: 6.1,
    },
  },
  {
    identity: {
      playerId: 'ATP:RUBL1',
      officialName: 'Andrey Rublev',
      shortName: 'A. Rublev',
      initials: 'AR',
      nationality: 'RU',
      countryName: 'Rusia',
      tour: 'ATP',
      hand: 'R',
      heightCm: 188,
      age: 29,
      latestRank: 17,
      points: 2510,
      rankDelta: -2,
      careerDistinctYears: 10,
      careerActiveYears: 10,
      jerseyPrimary: '#18181B',
      jerseySecondary: '#FF4D2E',
      skinTone: '#F4CEB4',
      hairColor: '#B86B35',
      hairStyle: 'curly',
      facialHair: 'none',
      accentColor: '#FF6800',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 9.1,
      u5AcesTarget: [8, 10, 9, 7, 10],
      baseDf: 2.6,
      winProb: 0.61,
      u5Wins: [true, false, true, false, true],
      u5FirstBreaks: [true, false, true, true, false],
      u5Tiebreaks: [0, 1, 0, 1, 1],
      u5HandicapGames: [2, -2, 3, -1, 1],
      eloBase: 1945,
      firstInPct: 0.63,
      firstWonPct: 0.74,
      secondWonPct: 0.52,
      rpwPct: 0.39,
      fat14dTarget: 7.2,
    },
  },
];

const WTA_BLUEPRINTS: PlayerBlueprint[] = [
  {
    identity: {
      playerId: 'WTA:RYBA1',
      officialName: 'Elena Rybakina',
      shortName: 'E. Rybakina',
      initials: 'ER',
      nationality: 'KZ',
      countryName: 'Kazajistán',
      tour: 'WTA',
      hand: 'R',
      heightCm: 184,
      age: 27,
      latestRank: 4,
      points: 6180,
      rankDelta: 1,
      careerDistinctYears: 8,
      careerActiveYears: 8,
      jerseyPrimary: '#0EA5E9',
      jerseySecondary: '#F8FAFC',
      skinTone: '#F3D0B8',
      hairColor: '#694F35',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'yonex',
    },
    profile: {
      baseAces: 8.6,
      u5AcesTarget: [11, 10, 8, 12, 9], // avg 10.0, delta +1.4
      baseDf: 2.6,
      winProb: 0.76,
      u5Wins: [true, true, true, false, true],
      u5FirstBreaks: [true, true, true, false, true],
      u5Tiebreaks: [1, 0, 1, 0, 0],
      u5HandicapGames: [5, 4, 3, -1, 4],
      eloBase: 2045,
      firstInPct: 0.64,
      firstWonPct: 0.74,
      secondWonPct: 0.50,
      rpwPct: 0.44,
      fat14dTarget: 8.2,
    },
  },
  {
    identity: {
      playerId: 'WTA:SABA1',
      officialName: 'Aryna Sabalenka',
      shortName: 'A. Sabalenka',
      initials: 'AS',
      nationality: 'BY',
      countryName: 'Bielorrusia',
      tour: 'WTA',
      hand: 'R',
      heightCm: 182,
      age: 28,
      latestRank: 1,
      points: 9840,
      rankDelta: 0,
      careerDistinctYears: 9,
      careerActiveYears: 9,
      jerseyPrimary: '#E11D48',
      jerseySecondary: '#F8FAFC',
      skinTone: '#F0C8AE',
      hairColor: '#5B3F2E',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#FF6800',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 7.4,
      u5AcesTarget: [9, 8, 7, 10, 8], // avg 8.4, delta +1.0
      baseDf: 3.1,
      winProb: 0.85,
      u5Wins: [true, true, true, true, false],
      u5FirstBreaks: [true, true, true, true, false],
      u5Tiebreaks: [0, 1, 0, 1, 0],
      u5HandicapGames: [6, 5, 4, 3, 2],
      eloBase: 2140,
      firstInPct: 0.63,
      firstWonPct: 0.73,
      secondWonPct: 0.51,
      rpwPct: 0.47,
      fat14dTarget: 11.4,
    },
  },
  {
    identity: {
      playerId: 'WTA:ZHEN1',
      officialName: 'Qinwen Zheng',
      shortName: 'Q. Zheng',
      initials: 'QZ',
      nationality: 'CN',
      countryName: 'China',
      tour: 'WTA',
      hand: 'R',
      heightCm: 178,
      age: 24,
      latestRank: 6,
      points: 5120,
      rankDelta: 2,
      careerDistinctYears: 5,
      careerActiveYears: 5,
      jerseyPrimary: '#FACC15',
      jerseySecondary: '#DC2626',
      skinTone: '#EAC5A8',
      hairColor: '#1E1A18',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#CBFF00',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 8.2,
      u5AcesTarget: [7, 9, 8, 7, 8], // avg 7.8, delta -0.4
      baseDf: 3.5,
      winProb: 0.70,
      u5Wins: [true, true, false, true, false],
      u5FirstBreaks: [true, false, true, true, false],
      u5Tiebreaks: [1, 0, 0, 1, 0],
      u5HandicapGames: [3, 4, -2, 2, 1],
      eloBase: 1988,
      firstInPct: 0.58,
      firstWonPct: 0.73,
      secondWonPct: 0.47,
      rpwPct: 0.45,
      fat14dTarget: 9.1,
    },
  },
  {
    identity: {
      playerId: 'WTA:SWIA1',
      officialName: 'Iga Swiatek',
      shortName: 'I. Swiatek',
      initials: 'IS',
      nationality: 'PL',
      countryName: 'Polonia',
      tour: 'WTA',
      hand: 'R',
      heightCm: 176,
      age: 25,
      latestRank: 2,
      points: 8760,
      rankDelta: 0,
      careerDistinctYears: 7,
      careerActiveYears: 7,
      jerseyPrimary: '#F8FAFC',
      jerseySecondary: '#0F172A',
      skinTone: '#F4D2BA',
      hairColor: '#4A382B',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'on',
    },
    profile: {
      baseAces: 4.1,
      u5AcesTarget: [5, 4, 6, 4, 5],
      baseDf: 1.9,
      winProb: 0.87,
      u5Wins: [true, true, true, true, true],
      u5FirstBreaks: [true, true, true, true, true],
      u5Tiebreaks: [0, 0, 0, 1, 0],
      u5HandicapGames: [7, 6, 8, 5, 6],
      eloBase: 2155,
      firstInPct: 0.67,
      firstWonPct: 0.70,
      secondWonPct: 0.54,
      rpwPct: 0.51,
      fat14dTarget: 10.2,
    },
  },
  {
    identity: {
      playerId: 'WTA:KEYS1',
      officialName: 'Madison Keys',
      shortName: 'M. Keys',
      initials: 'MK',
      nationality: 'US',
      countryName: 'Estados Unidos',
      tour: 'WTA',
      hand: 'R',
      heightCm: 178,
      age: 31,
      latestRank: 8,
      points: 4410,
      rankDelta: 3,
      careerDistinctYears: 12,
      careerActiveYears: 12,
      jerseyPrimary: '#0F766E',
      jerseySecondary: '#F8FAFC',
      skinTone: '#9C6B4A',
      hairColor: '#1E1A18',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#008BFF',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 6.8,
      u5AcesTarget: [8, 7, 6, 8, 7],
      baseDf: 2.9,
      winProb: 0.69,
      u5Wins: [true, false, true, true, true],
      u5FirstBreaks: [true, true, false, true, false],
      u5Tiebreaks: [0, 1, 0, 0, 1],
      u5HandicapGames: [4, -1, 3, 2, 3],
      eloBase: 1965,
      firstInPct: 0.64,
      firstWonPct: 0.71,
      secondWonPct: 0.48,
      rpwPct: 0.43,
      fat14dTarget: 6.8,
    },
  },
  {
    identity: {
      playerId: 'WTA:GAUF1',
      officialName: 'Coco Gauff',
      shortName: 'C. Gauff',
      initials: 'CG',
      nationality: 'US',
      countryName: 'Estados Unidos',
      tour: 'WTA',
      hand: 'R',
      heightCm: 175,
      age: 22,
      latestRank: 3,
      points: 7210,
      rankDelta: 0,
      careerDistinctYears: 7,
      careerActiveYears: 7,
      jerseyPrimary: '#7C3AED',
      jerseySecondary: '#CBFF00',
      skinTone: '#7B4F32',
      hairColor: '#181412',
      hairStyle: 'wavy',
      facialHair: 'none',
      accentColor: '#CBFF00',
      kitBrand: 'nb',
    },
    profile: {
      baseAces: 5.1,
      u5AcesTarget: [6, 5, 4, 7, 5],
      baseDf: 4.4,
      winProb: 0.77,
      u5Wins: [true, true, true, false, true],
      u5FirstBreaks: [true, true, false, true, true],
      u5Tiebreaks: [0, 1, 0, 0, 0],
      u5HandicapGames: [5, 4, 3, -1, 4],
      eloBase: 2052,
      firstInPct: 0.60,
      firstWonPct: 0.70,
      secondWonPct: 0.47,
      rpwPct: 0.49,
      fat14dTarget: 11.6,
    },
  },
  {
    identity: {
      playerId: 'WTA:PEGU1',
      officialName: 'Jessica Pegula',
      shortName: 'J. Pegula',
      initials: 'JP',
      nationality: 'US',
      countryName: 'Estados Unidos',
      tour: 'WTA',
      hand: 'R',
      heightCm: 170,
      age: 32,
      latestRank: 5,
      points: 5620,
      rankDelta: -1,
      careerDistinctYears: 10,
      careerActiveYears: 10,
      jerseyPrimary: '#1E293B',
      jerseySecondary: '#00F5B8',
      skinTone: '#F0C9AE',
      hairColor: '#3A2C22',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'adidas',
    },
    profile: {
      baseAces: 3.4,
      u5AcesTarget: [4, 3, 4, 2, 4],
      baseDf: 1.7,
      winProb: 0.74,
      u5Wins: [true, true, false, true, true],
      u5FirstBreaks: [true, false, true, true, true],
      u5Tiebreaks: [0, 0, 1, 0, 0],
      u5HandicapGames: [4, 3, -1, 3, 2],
      eloBase: 2018,
      firstInPct: 0.66,
      firstWonPct: 0.68,
      secondWonPct: 0.51,
      rpwPct: 0.48,
      fat14dTarget: 7.5,
    },
  },
  {
    identity: {
      playerId: 'WTA:ANDR1',
      officialName: 'Mirra Andreeva',
      shortName: 'M. Andreeva',
      initials: 'MA',
      nationality: 'RU',
      countryName: 'Rusia',
      tour: 'WTA',
      hand: 'R',
      heightCm: 175,
      age: 19,
      latestRank: 7,
      points: 4680,
      rankDelta: 4,
      careerDistinctYears: 3,
      careerActiveYears: 3,
      jerseyPrimary: '#F8FAFC',
      jerseySecondary: '#008BFF',
      skinTone: '#F4D4BD',
      hairColor: '#8B684C',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#008BFF',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 4.5,
      u5AcesTarget: [6, 5, 4, 5, 6],
      baseDf: 2.3,
      winProb: 0.78,
      u5Wins: [true, true, true, false, true],
      u5FirstBreaks: [true, true, false, true, true],
      u5Tiebreaks: [0, 1, 0, 0, 0],
      u5HandicapGames: [5, 4, 2, 1, 4],
      eloBase: 2028,
      firstInPct: 0.65,
      firstWonPct: 0.69,
      secondWonPct: 0.50,
      rpwPct: 0.49,
      fat14dTarget: 8.4,
    },
  },
  {
    identity: {
      playerId: 'WTA:PAOL1',
      officialName: 'Jasmine Paolini',
      shortName: 'J. Paolini',
      initials: 'JP',
      nationality: 'IT',
      countryName: 'Italia',
      tour: 'WTA',
      hand: 'R',
      heightCm: 163,
      age: 30,
      latestRank: 9,
      points: 4020,
      rankDelta: -1,
      careerDistinctYears: 8,
      careerActiveYears: 8,
      jerseyPrimary: '#2563EB',
      jerseySecondary: '#FACC15',
      skinTone: '#DDA988',
      hairColor: '#2B211A',
      hairStyle: 'ponytail',
      facialHair: 'none',
      accentColor: '#CBFF00',
      kitBrand: 'asics',
    },
    profile: {
      baseAces: 2.3,
      u5AcesTarget: [3, 2, 2, 3, 2],
      baseDf: 2.1,
      winProb: 0.66,
      u5Wins: [true, false, true, true, false],
      u5FirstBreaks: [true, false, true, true, false],
      u5Tiebreaks: [0, 1, 0, 0, 0],
      u5HandicapGames: [3, -2, 4, 2, -1],
      eloBase: 1940,
      firstInPct: 0.69,
      firstWonPct: 0.65,
      secondWonPct: 0.49,
      rpwPct: 0.46,
      fat14dTarget: 7.1,
    },
  },
  {
    identity: {
      playerId: 'WTA:OSAK1',
      officialName: 'Naomi Osaka',
      shortName: 'N. Osaka',
      initials: 'NO',
      nationality: 'JP',
      countryName: 'Japón',
      tour: 'WTA',
      hand: 'R',
      heightCm: 180,
      age: 29,
      latestRank: 24,
      points: 2040,
      rankDelta: 7,
      careerDistinctYears: 11,
      careerActiveYears: 11,
      jerseyPrimary: '#111827',
      jerseySecondary: '#00F5B8',
      skinTone: '#8C6245',
      hairColor: '#1E1A18',
      hairStyle: 'wavy',
      facialHair: 'none',
      accentColor: '#00F5B8',
      kitBrand: 'nike',
    },
    profile: {
      baseAces: 7.6,
      u5AcesTarget: [8, 7, 6, 9, 7],
      baseDf: 3.3,
      winProb: 0.60,
      u5Wins: [true, false, true, false, true],
      u5FirstBreaks: [false, true, true, false, false],
      u5Tiebreaks: [1, 0, 1, 0, 0],
      u5HandicapGames: [2, -3, 3, -1, 2],
      eloBase: 1918,
      firstInPct: 0.60,
      firstWonPct: 0.72,
      secondWonPct: 0.48,
      rpwPct: 0.42,
      fat14dTarget: 4.9,
    },
  },
];

const OPPONENTS_ATP = [
  { id: 'OPP:A1', name: 'Tomas Machac', nat: 'CZ', rank: 24 },
  { id: 'OPP:A2', name: 'Ugo Humbert', nat: 'FR', rank: 19 },
  { id: 'OPP:A3', name: 'Lorenzo Musetti', nat: 'IT', rank: 16 },
  { id: 'OPP:A4', name: 'Arthur Fils', nat: 'FR', rank: 18 },
  { id: 'OPP:A5', name: 'Frances Tiafoe', nat: 'US', rank: 21 },
  { id: 'OPP:A6', name: 'Sebastian Korda', nat: 'US', rank: 26 },
  { id: 'OPP:A7', name: 'Tommy Paul', nat: 'US', rank: 12 },
  { id: 'OPP:A8', name: 'Francisco Cerundolo', nat: 'AR', rank: 22 },
  { id: 'OPP:A9', name: 'Holger Rune', nat: 'DK', rank: 14 },
  { id: 'OPP:A10', name: 'Karen Khachanov', nat: 'RU', rank: 23 },
  { id: 'OPP:A11', name: 'Felix Auger-Aliassime', nat: 'CA', rank: 27 },
  { id: 'OPP:A12', name: 'Grigor Dimitrov', nat: 'BG', rank: 10 },
];

const OPPONENTS_WTA = [
  { id: 'OPP:W1', name: 'Donna Vekic', nat: 'HR', rank: 18 },
  { id: 'OPP:W2', name: 'Paula Badosa', nat: 'ES', rank: 11 },
  { id: 'OPP:W3', name: 'Daria Kasatkina', nat: 'RU', rank: 12 },
  { id: 'OPP:W4', name: 'Karolina Muchova', nat: 'CZ', rank: 14 },
  { id: 'OPP:W5', name: 'Beatriz Haddad Maia', nat: 'BR', rank: 16 },
  { id: 'OPP:W6', name: 'Diana Shnaider', nat: 'RU', rank: 13 },
  { id: 'OPP:W7', name: 'Emma Navarro', nat: 'US', rank: 10 },
  { id: 'OPP:W8', name: 'Barbora Krejcikova', nat: 'CZ', rank: 15 },
  { id: 'OPP:W9', name: 'Marta Kostyuk', nat: 'UA', rank: 21 },
  { id: 'OPP:W10', name: 'Liudmila Samsonova', nat: 'RU', rank: 22 },
];

const MATCH_SLOTS: Array<{
  tId: string;
  tName: string;
  level: 'G' | 'M' | 'A';
  surface: RapidSurface;
  baseSurface: BaseSurface;
  indoor: boolean;
  date: string;
  year: number;
  bestOf: 3 | 5;
}> = [
  { tId: 'madrid-2026', tName: 'Mutua Madrid Open', level: 'M', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2026-04-29', year: 2026, bestOf: 3 },
  { tId: 'madrid-2026', tName: 'Mutua Madrid Open', level: 'M', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2026-04-26', year: 2026, bestOf: 3 },
  { tId: 'mc-2026', tName: 'Monte-Carlo', level: 'M', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2026-04-11', year: 2026, bestOf: 3 },
  { tId: 'mc-2026', tName: 'Monte-Carlo', level: 'M', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2026-04-09', year: 2026, bestOf: 3 },
  { tId: 'miami-2026', tName: 'Miami Open', level: 'M', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-03-28', year: 2026, bestOf: 3 },
  { tId: 'miami-2026', tName: 'Miami Open', level: 'M', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-03-25', year: 2026, bestOf: 3 },
  { tId: 'miami-2026', tName: 'Miami Open', level: 'M', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-03-22', year: 2026, bestOf: 3 },
  { tId: 'iw-2026', tName: 'Indian Wells', level: 'M', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-03-14', year: 2026, bestOf: 3 },
  { tId: 'iw-2026', tName: 'Indian Wells', level: 'M', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-03-11', year: 2026, bestOf: 3 },
  { tId: 'doha-2026', tName: 'Qatar Open', level: 'M', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-02-20', year: 2026, bestOf: 3 },
  { tId: 'rotterdam-2026', tName: 'Rotterdam Open', level: 'A', surface: 'Hard Indoor', baseSurface: 'Hard', indoor: true, date: '2026-02-14', year: 2026, bestOf: 3 },
  { tId: 'ao-2026', tName: 'Australian Open', level: 'G', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-01-23', year: 2026, bestOf: 5 },
  { tId: 'ao-2026', tName: 'Australian Open', level: 'G', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-01-20', year: 2026, bestOf: 5 },
  { tId: 'ao-2026', tName: 'Australian Open', level: 'G', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2026-01-17', year: 2026, bestOf: 5 },
  { tId: 'uso-2026', tName: 'US Open', level: 'G', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2025-09-06', year: 2025, bestOf: 5 },
  { tId: 'uso-2026', tName: 'US Open', level: 'G', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2025-09-03', year: 2025, bestOf: 5 },
  { tId: 'wimbledon-2026', tName: 'Wimbledon', level: 'G', surface: 'Grass', baseSurface: 'Grass', indoor: false, date: '2025-07-08', year: 2025, bestOf: 5 },
  { tId: 'wimbledon-2026', tName: 'Wimbledon', level: 'G', surface: 'Grass', baseSurface: 'Grass', indoor: false, date: '2025-07-05', year: 2025, bestOf: 5 },
  { tId: 'halle-2026', tName: 'Halle Open', level: 'A', surface: 'Grass', baseSurface: 'Grass', indoor: false, date: '2025-06-20', year: 2025, bestOf: 3 },
  { tId: 'halle-2026', tName: 'Halle Open', level: 'A', surface: 'Grass', baseSurface: 'Grass', indoor: false, date: '2025-06-18', year: 2025, bestOf: 3 },
  { tId: 'rg-2026', tName: 'Roland Garros', level: 'G', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2025-06-03', year: 2025, bestOf: 5 },
  { tId: 'rg-2026', tName: 'Roland Garros', level: 'G', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2025-05-30', year: 2025, bestOf: 5 },
  { tId: 'rome-2026', tName: 'Internazionali Roma', level: 'M', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2025-05-14', year: 2025, bestOf: 3 },
  { tId: 'rome-2026', tName: 'Internazionali Roma', level: 'M', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2025-05-11', year: 2025, bestOf: 3 },
  { tId: 'wimbledon-2026', tName: 'Wimbledon', level: 'G', surface: 'Grass', baseSurface: 'Grass', indoor: false, date: '2024-07-07', year: 2024, bestOf: 5 },
  { tId: 'rg-2026', tName: 'Roland Garros', level: 'G', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2024-06-02', year: 2024, bestOf: 5 },
  { tId: 'madrid-2026', tName: 'Mutua Madrid Open', level: 'M', surface: 'Clay Outdoor', baseSurface: 'Clay', indoor: false, date: '2024-04-28', year: 2024, bestOf: 3 },
  { tId: 'iw-2026', tName: 'Indian Wells', level: 'M', surface: 'Hard Outdoor', baseSurface: 'Hard', indoor: false, date: '2024-03-13', year: 2024, bestOf: 3 },
];

const ROUNDS = ['F', 'SF', 'QF', 'R16', 'R32'];

function buildPlayerMatches(bp: PlayerBlueprint): PlayerMatchPerspective[] {
  const rand = createMulberry32(hashSeed(bp.identity.playerId));
  const oppPool = bp.identity.tour === 'ATP' ? OPPONENTS_ATP : OPPONENTS_WTA;
  const isWta = bp.identity.tour === 'WTA';
  const refDateMs = new Date('2026-04-30T16:00:00Z').getTime();

  // Compute baseline aces mean across matches 5..27 so U5 delta equals (u5Mean - baseAces) accurately
  const matches: PlayerMatchPerspective[] = [];
  const totalSlots = MATCH_SLOTS.length;

  // Target dates within 14d for first 2-4 matches so fatigue14dHours matches profile nicely
  const fatMinsTotal = Math.round(bp.profile.fat14dTarget * 60);
  const recentMatchCountForFat = fatMinsTotal > 540 ? 4 : fatMinsTotal > 360 ? 3 : 2;

  for (let i = 0; i < totalSlots; i++) {
    const slot = MATCH_SLOTS[i];
    const opp = oppPool[Math.floor(rand() * oppPool.length)];
    const isU5 = i < 5;
    const bestOf = isWta ? 3 : slot.bestOf;

    const surfaceAceMult =
      slot.baseSurface === 'Grass' ? 1.18 : slot.baseSurface === 'Clay' ? 0.86 : 1.0;

    // Aces
    let aces: number;
    if (isU5) {
      aces = bp.profile.u5AcesTarget[i];
    } else {
      const spread = (rand() - 0.5) * 4.5;
      aces = Math.max(0, Math.round((bp.profile.baseAces + spread) * (i >= 15 ? 1.0 : surfaceAceMult)));
    }

    const won = isU5 ? bp.profile.u5Wins[i] : rand() < bp.profile.winProb;
    const firstBreakOwn = isU5 ? bp.profile.u5FirstBreaks[i] : rand() < (won ? 0.72 : 0.34);
    const tiebreaksPlayed = isU5
      ? bp.profile.u5Tiebreaks[i]
      : rand() < (bp.profile.baseAces >= 12 ? 0.42 : 0.2)
      ? 1
      : 0;

    const isStraight = won ? rand() < 0.65 : rand() < 0.45;
    const setsPlayed = bestOf === 5 ? (isStraight ? 3 : rand() < 0.5 ? 4 : 5) : isStraight ? 2 : 3;
    const wonFirstSet = isStraight ? won : rand() < (won ? 0.62 : 0.38);
    const wonASet = won || !isStraight;
    const wonStraightSets = won && isStraight;
    const wonFromBehind = won && !wonFirstSet;
    const wonBagelSet = won && rand() < (bp.profile.winProb > 0.8 ? 0.16 : 0.05);

    const hcpTarget = isU5
      ? bp.profile.u5HandicapGames[i]
      : Math.round((won ? 3.5 : -3.2) + (rand() - 0.5) * 4);

    const baseTotalGames = setsPlayed === 2 ? 20 : setsPlayed === 3 ? 29 : setsPlayed === 4 ? 38 : 44;
    const totalGames = Math.max(12, baseTotalGames + tiebreaksPlayed * 2 + Math.round((rand() - 0.5) * 4));
    const playerGames = Math.max(4, Math.min(totalGames - 3, Math.round((totalGames + hcpTarget) / 2)));
    const oppGames = totalGames - playerGames;
    const firstSetGames = tiebreaksPlayed > 0 && rand() < 0.6 ? 13 : wonBagelSet ? 6 : 8 + Math.floor(rand() * 5);

    const svGms = Math.max(6, Math.round(totalGames / 2));
    const oppSvGms = Math.max(6, totalGames - svGms);
    const svpt = Math.round(svGms * (6.1 + (rand() - 0.5) * 1.1));
    const oppSvpt = Math.round(oppSvGms * (6.2 + (rand() - 0.5) * 1.1));

    const firstInPct = clampVal(bp.profile.firstInPct + (rand() - 0.5) * 0.08, 0.5, 0.8);
    const firstWonPct = clampVal(
      bp.profile.firstWonPct + (slot.baseSurface === 'Grass' ? 0.03 : slot.baseSurface === 'Clay' ? -0.02 : 0) + (rand() - 0.5) * 0.08,
      0.55,
      0.92
    );
    const secondWonPct = clampVal(bp.profile.secondWonPct + (rand() - 0.5) * 0.09, 0.35, 0.72);
    const rpwPct = clampVal(
      bp.profile.rpwPct + (slot.baseSurface === 'Clay' ? 0.03 : slot.baseSurface === 'Grass' ? -0.03 : 0) + (rand() - 0.5) * 0.08,
      0.22,
      0.58
    );

    const firstServesIn = Math.round(svpt * firstInPct);
    const firstServePointsWon = Math.round(firstServesIn * firstWonPct);
    const secondServes = Math.max(1, svpt - firstServesIn);
    const secondServePointsWon = Math.round(secondServes * secondWonPct);

    const df = Math.max(0, Math.round(bp.profile.baseDf + (rand() - 0.5) * 2.2));
    const bpFaced = Math.max(0, Math.round((won ? 3.2 : 7.5) + (1 - bp.profile.firstWonPct) * 8 + (rand() - 0.5) * 2.5));
    const breaksConceded = Math.min(bpFaced, Math.max(0, Math.round(bpFaced * (won ? 0.28 : 0.52))));
    const bpSaved = bpFaced - breaksConceded;

    const oppBpFaced = Math.max(0, Math.round((won ? 7.8 : 3.4) + (bp.profile.rpwPct - 0.35) * 14 + (rand() - 0.5) * 2.5));
    const breaksMade = Math.min(oppBpFaced, Math.max(0, Math.round(oppBpFaced * (won ? 0.48 : 0.25))));
    const oppBpSaved = oppBpFaced - breaksMade;

    const oppFirstIn = Math.round(oppSvpt * 0.63);
    const oppPtsWon = Math.round(oppSvpt * (1 - rpwPct));
    const oppFirstWon = Math.min(oppFirstIn, Math.round(oppPtsWon * 0.68));
    const oppSecondWon = Math.max(0, oppPtsWon - oppFirstWon);

    // Date spacing: place top recentMatchCountForFat inside the last 14 days so fat14dHours matches blueprint cleanly
    let dateStr = slot.date;
    let timestamp = new Date(`${slot.date}T15:00:00Z`).getTime();
    let durationMinutes: number;
    if (i < recentMatchCountForFat) {
      const daysAgo = 1 + i * 3;
      timestamp = refDateMs - daysAgo * 86_400_000;
      const dt = new Date(timestamp);
      dateStr = dt.toISOString().slice(0, 10);
      durationMinutes = Math.round(fatMinsTotal / recentMatchCountForFat);
    } else {
      durationMinutes = Math.round(setsPlayed * 42 + tiebreaksPlayed * 12 + rand() * 20);
    }

    const score = buildRealisticScore(won, setsPlayed, bestOf, tiebreaksPlayed, wonFirstSet, wonBagelSet);
    const eloDelta = (i * -4) + Math.round((rand() - 0.5) * 18);

    matches.push({
      matchId: `${bp.identity.playerId}-${slot.tId}-${i}`,
      date: dateStr,
      timestamp,
      seasonYear: slot.year,
      tournamentId: slot.tId,
      tournamentName: slot.tName,
      tournamentLevel: slot.level,
      round: ROUNDS[i % ROUNDS.length],
      roundOrder: 80 - (i % ROUNDS.length) * 10,
      surface: slot.surface,
      baseSurface: slot.baseSurface,
      indoor: slot.indoor,
      bestOf,
      score,
      status: 'Finished',
      won,
      wonFirstSet,
      wonASet,
      wonStraightSets,
      wonBagelSet,
      wonFromBehind,
      playerRank: bp.identity.latestRank,
      opponentId: opp.id,
      opponentName: opp.name,
      opponentNationality: opp.nat,
      opponentRank: opp.rank,
      durationMinutes,
      setsPlayed,
      playerGames,
      opponentGames: oppGames,
      totalGames,
      firstSetGames,
      tiebreaksPlayed,
      firstBreakOwn,
      firstPointOwn: rand() < 0.55,
      playerStats: {
        aces,
        doubleFaults: df,
        servicePoints: svpt,
        firstServesIn,
        firstServePointsWon,
        secondServePointsWon,
        serviceGamesObserved: svGms,
        serviceGamesDerived: svGms,
        breakPointsSaved: bpSaved,
        breakPointsFaced: bpFaced,
      },
      opponentStats: {
        aces: Math.max(1, Math.round(5 + rand() * 6)),
        doubleFaults: Math.max(0, Math.round(1 + rand() * 4)),
        servicePoints: oppSvpt,
        firstServesIn: oppFirstIn,
        firstServePointsWon: oppFirstWon,
        secondServePointsWon: oppSecondWon,
        serviceGamesObserved: oppSvGms,
        serviceGamesDerived: oppSvGms,
        breakPointsSaved: oppBpSaved,
        breakPointsFaced: oppBpFaced,
      },
      hasCompleteServeStats: true,
      eloAfter: bp.profile.eloBase + eloDelta,
    });
  }

  return matches.sort((a, b) => b.timestamp - a.timestamp);
}

function clampVal(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function buildRealisticScore(
  won: boolean,
  setsPlayed: number,
  bestOf: 3 | 5,
  tiebreaks: number,
  wonFirstSet: boolean,
  bagel: boolean
): string {
  const winSets = bestOf === 5 ? 3 : 2;
  const sets: string[] = [];
  let tbLeft = tiebreaks;
  let wCount = 0;
  let lCount = 0;

  for (let s = 0; s < setsPlayed; s++) {
    const isWinSet =
      s === 0
        ? wonFirstSet
        : s === setsPlayed - 1
        ? won
        : wCount < (won ? winSets - 1 : setsPlayed - winSets)
        ? true
        : false;
    if (isWinSet) wCount++;
    else lCount++;

    if (isWinSet && bagel && s === 0) {
      sets.push('6-0');
    } else if (tbLeft > 0) {
      tbLeft--;
      sets.push(isWinSet ? '7-6' : '6-7');
    } else {
      sets.push(isWinSet ? '6-4' : '4-6');
    }
  }
  void lCount;
  return sets.join(' ');
}

export const ALL_PLAYERS: PlayerRecord[] = [...ATP_BLUEPRINTS, ...WTA_BLUEPRINTS].map((bp) => ({
  identity: bp.identity,
  matches: buildPlayerMatches(bp),
  exhibitionMatches: getExhibitionMatchesForPlayer(bp.identity.playerId),
}));

export const CONTEXT_NEWS: ContextNewsItem[] = [
  {
    id: 'n1',
    tour: 'ATP',
    category: 'TOURNAMENT_CONTEXT',
    title: 'Altitud en Madrid dispara promedio de Aces (+1.8 vs media clay)',
    summary:
      'Las condiciones de la Caja Mágica (650m de altitud) elevan la velocidad del saque y benefician líneas de Aces Over para sacadores de alto % Hold como Jakub Mensik, Matteo Berrettini y Hubert Hurkacz.',
    source: 'RAPID Surface Monitor',
    date: '2026-04-29',
    evidenceLevel: 'CONFIRMED',
    affectedMarkets: ['ACES', 'TIEBREAKS', 'FIRST_SET_GAMES'],
    tournamentName: 'Mutua Madrid Open',
  },
  {
    id: 'n2',
    tour: 'ATP',
    category: 'RETIREMENT_RECORD',
    title: 'Jack Draper gestiona carga física tras 11.4h en 14 días',
    summary:
      'Alerta elevada de fatiga acumulada (Fat 14d). El motor reduce la proyección de velocidad de 1º saque en -2.8% y recomienda cautela en líneas altas de Hándicap y Aces.',
    source: 'Evaluación Física ATP',
    date: '2026-04-28',
    evidenceLevel: 'REPORTED',
    affectedMarkets: ['ACES', 'DOUBLE_FAULTS', 'GAME_HANDICAP'],
    playerName: 'Jack Draper',
  },
  {
    id: 'n3',
    tour: 'WTA',
    category: 'TOURNAMENT_CONTEXT',
    title: 'Elena Rybakina lidera la ventana U5 en Aces WTA (10.0 / part.)',
    summary:
      'La kazaja registra un delta positivo de +1.4 aces por partido respecto a su media histórica y mantiene un 74% de puntos ganados con el primer servicio sobre polvo de ladrillo.',
    source: 'Top Index Telemetry',
    date: '2026-04-29',
    evidenceLevel: 'CONFIRMED',
    affectedMarkets: ['ACES', 'HOLD_PCT'],
    playerName: 'Elena Rybakina',
  },
  {
    id: 'n4',
    tour: 'ATP',
    category: 'EXTERNAL_NEWS_FEED',
    title: 'Carlos Alcaraz acumula 17.7h en cancha en las últimas dos semanas',
    summary:
      'Tras título en Monte-Carlo y rondas avanzadas en Madrid, Alcaraz presenta la mayor carga Fat 14d del Top 10. Aun así sostiene un RPW élite superior al 44%.',
    source: 'Match Load Tracker',
    date: '2026-04-28',
    evidenceLevel: 'CONFIRMED',
    affectedMarkets: ['CUMULATIVE_FATIGUE', 'TOTAL_GAMES'],
    playerName: 'Carlos Alcaraz',
  },
  {
    id: 'n5',
    tour: 'WTA',
    category: 'WEATHER_CONDITIONS',
    title: 'Pronóstico seco y 24°C en Madrid acelera bote en pista central',
    summary:
      'Sin lluvias previstas para la jornada de cuartos y semifinales en Manolo Santana. Condiciones ideales para partidos de >21.5 juegos en WTA y >22.5 en ATP.',
    source: 'Weather Court Feed',
    date: '2026-04-29',
    evidenceLevel: 'CONFIRMED',
    affectedMarkets: ['TOTAL_GAMES', 'FIRST_SET_GAMES'],
    tournamentName: 'Mutua Madrid Open',
  },
  {
    id: 'n6',
    tour: 'ATP',
    category: 'TOURNAMENT_CONTEXT',
    title: 'Matteo Berrettini suma 5 tie-breaks consecutivos en su ventana U5',
    summary:
      'Con un promedio de 1.00 TB/partido y 16.6 aces en U5, el italiano presenta el perfil más sólido del circuito para mercados de Tiebreak Sí y Juegos 1er Set Over 9.5.',
    source: 'RAPID Sequence Engine',
    date: '2026-04-27',
    evidenceLevel: 'CONFIRMED',
    affectedMarkets: ['TIEBREAKS', 'ACES', 'FIRST_SET_GAMES'],
    playerName: 'Matteo Berrettini',
  },
];

export const FEATURED_MATCHES_TODAY = [
  {
    id: 'm1',
    tour: 'ATP' as const,
    tournament: 'Mutua Madrid Open',
    round: 'QF',
    surface: 'Clay' as BaseSurface,
    time: '14:30',
    status: 'live' as const,
    playerA: 'Jakub Mensik',
    rankA: 15,
    playerB: 'Matteo Berrettini',
    rankB: 42,
    scoreSummary: '7-6(4), 3-2*',
    suggestedProp: 'Aces Mensik Over 14.5',
    probPct: 72,
  },
  {
    id: 'm2',
    tour: 'ATP' as const,
    tournament: 'Mutua Madrid Open',
    round: 'QF',
    surface: 'Clay' as BaseSurface,
    time: '17:00',
    status: 'upcoming' as const,
    playerA: 'Jannik Sinner',
    rankA: 2,
    playerB: 'Hubert Hurkacz',
    rankB: 30,
    scoreSummary: 'Próximo',
    suggestedProp: 'Total Juegos Over 21.5',
    probPct: 68,
  },
  {
    id: 'm3',
    tour: 'WTA' as const,
    tournament: 'Mutua Madrid Open',
    round: 'SF',
    surface: 'Clay' as BaseSurface,
    time: '16:00',
    status: 'live' as const,
    playerA: 'Elena Rybakina',
    rankA: 4,
    playerB: 'Aryna Sabalenka',
    rankB: 1,
    scoreSummary: '6-4, 2-3*',
    suggestedProp: 'Aces Rybakina Over 7.5',
    probPct: 74,
  },
  {
    id: 'm4',
    tour: 'WTA' as const,
    tournament: 'Mutua Madrid Open',
    round: 'SF',
    surface: 'Clay' as BaseSurface,
    time: '19:30',
    status: 'upcoming' as const,
    playerA: 'Iga Swiatek',
    rankA: 2,
    playerB: 'Coco Gauff',
    rankB: 3,
    scoreSummary: 'Próximo',
    suggestedProp: 'Hándicap Swiatek -3.5',
    probPct: 66,
  },
];
