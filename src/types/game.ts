export type GameMode = 'flea' | 'weapon' | 'ammo' | 'zoomed' | 'tetris' | 'connections'

export type PlayMode = 'daily' | 'endless'

export type GameStatus = 'playing' | 'won' | 'lost'

export interface ModeMeta {
  id: GameMode
  label: string
  tabLabel?: string
  shortLabel: string
  tag: string
  description: string
  poolUnit: string
}

export const GAME_MODES: readonly ModeMeta[] = [
  {
    id: 'flea',
    label: 'Flea Price',
    shortLabel: 'Flea',
    tag: 'MODE 01',
    description: 'Estimate the 24-hour average flea market price in rubles within the target margin.',
    poolUnit: 'ITEMS',
  },
  {
    id: 'weapon',
    label: 'Weapon',
    shortLabel: 'Weapon',
    tag: 'MODE 02',
    description: 'Deduce the firearm from caliber, fire rate, ergonomics, weight, and grid size.',
    poolUnit: 'WEAPONS',
  },
  {
    id: 'ammo',
    label: 'Ammo',
    shortLabel: 'Ammo',
    tag: 'MODE 03',
    description: 'Identify the cartridge using caliber, damage, penetration, armor damage, and tracer.',
    poolUnit: 'ROUNDS',
  },
  {
    id: 'zoomed',
    label: 'Zoomed Icon',
    shortLabel: 'Zoomed',
    tag: 'MODE 04',
    description: 'Recognize the magnified EFT item icon as each guess progressively zooms out.',
    poolUnit: 'ICONS',
  },
  {
    id: 'tetris',
    label: 'Loot Bag',
    shortLabel: 'Loot Bag',
    tag: 'MODE 05',
    description: 'Pack a 5×4 backpack from a dead PMC loot pile to maximize rouble value before extracting.',
    poolUnit: 'BAGS',
  },
  {
    id: 'connections',
    label: 'Intel Grid',
    tabLabel: 'Connections',
    shortLabel: 'Connect',
    tag: 'MODE 06',
    description: 'Group 16 Tarkov weapons, rounds, and loot items into 4 hidden categories with at most 4 mistakes.',
    poolUnit: 'GRIDS',
  },
] as const

export const GAME_MODE_IDS: readonly GameMode[] = [
  'flea',
  'weapon',
  'ammo',
  'zoomed',
  'tetris',
  'connections',
]

export interface ModeDailyState {
  guesses: string[]
  status: GameStatus
  lastCompletedDate: string | null
  lastWonDate: string | null
}

export interface ModeStats {
  currentStreak: number
  maxStreak: number
  totalWins: number
}

export interface GameStoreState {
  version: number
  date: string
  playMode: PlayMode
  daily: Record<GameMode, ModeDailyState>
  stats: Record<GameMode, ModeStats>
}

export interface EndlessRoundState {
  targetId: string | null
  guesses: string[]
  status: GameStatus
  round: number
}
