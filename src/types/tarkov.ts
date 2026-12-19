export type FleaCategory = 'Barter' | 'Meds' | 'Key' | 'Gear'

export interface FleaItem {
  id: string
  name: string
  nameRu: string
  shortName: string
  shortNameRu: string
  iconLink: string
  avg24hPrice: number
  weight: number
  width: number
  height: number
  category: FleaCategory
  categoryRu: string
  types: string[]
  bestTrader: string | null
  bestTraderRu: string | null
  isQuestItem: boolean
  isFirQuestItem: boolean
  isHideoutCraft: boolean
  isBarterItem: boolean
}

export interface Weapon {
  id: string
  name: string
  nameRu: string
  shortName: string
  shortNameRu: string
  iconLink: string
  caliber: string
  fireRate: number
  ergonomics: number
  weight: number
  width: number
  height: number
  category: string
  categoryRu: string
  bestTrader: string | null
  bestTraderRu: string | null
}

export interface Ammo {
  id: string
  name: string
  nameRu: string
  shortName: string
  shortNameRu: string
  iconLink: string
  caliber: string
  categoryRu: string
  damage: number
  penetrationPower: number
  armorDamage: number
  tracer: boolean
}
