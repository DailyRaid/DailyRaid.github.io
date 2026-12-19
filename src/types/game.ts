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
    tag: '01',
    description: 'Guess the 24h average Flea price (RUB) in 6 tries.',
    poolUnit: 'ITEMS',
  },
  {
    id: 'weapon',
    label: 'Weapon',
    shortLabel: 'Weapon',
    tag: '02',
    description: 'Guess the weapon from category, caliber, RPM, ergo, weight, and slot size.',
    poolUnit: 'WEAPONS',
  },
  {
    id: 'ammo',
    label: 'Ammo',
    shortLabel: 'Ammo',
    tag: '03',
    description: 'Guess the round from caliber, damage, pen, armor damage, and tracer.',
    poolUnit: 'ROUNDS',
  },
  {
    id: 'zoomed',
    label: 'Zoomed Icon',
    shortLabel: 'Zoomed',
    tag: '04',
    description: 'Guess the item from a zoomed icon. Pulls back after each miss.',
    poolUnit: 'ICONS',
  },
  {
    id: 'tetris',
    label: 'Loot Bag',
    shortLabel: 'Loot Bag',
    tag: '05',
    description: 'Pack a 5x4 bag for max rouble value. Prices reveal on extract.',
    poolUnit: 'BAGS',
  },
  {
    id: 'connections',
    label: 'Intel Grid',
    tabLabel: 'Connections',
    shortLabel: 'Connect',
    tag: '06',
    description: 'Sort 16 items into 4 groups of 4. Four mistakes allowed.',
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
