export type FleaCategory = 'Barter' | 'Meds' | 'Key' | 'Gear'

export interface FleaItem {
  id: string
  name: string
  shortName: string
  iconLink: string
  avg24hPrice: number
  weight: number
  width: number
  height: number
  category: FleaCategory
  types: string[]
  bestTrader: string | null
  isQuestItem: boolean
  isFirQuestItem: boolean
  isHideoutCraft: boolean
  isBarterItem: boolean
}

export interface Weapon {
  id: string
  name: string
  shortName: string
  iconLink: string
  caliber: string
  fireRate: number
  ergonomics: number
  weight: number
  width: number
  height: number
  category: string
  bestTrader: string | null
}

export interface Ammo {
  id: string
  name: string
  shortName: string
  iconLink: string
  caliber: string
  damage: number
  penetrationPower: number
  armorDamage: number
  tracer: boolean
}
