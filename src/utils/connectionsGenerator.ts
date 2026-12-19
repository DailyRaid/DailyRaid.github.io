import type { Ammo, FleaItem, Weapon } from '../types/tarkov'
import { createSeededRng, hashString, mulberry32 } from './dailySeed'
import { getShareUrl } from './share'

export const MAX_CONNECTIONS_MISTAKES = 4
export const CONNECTIONS_GROUP_SIZE = 4
export const CONNECTIONS_BOARD_SIZE = 16

export type ConnectionTier = 1 | 2 | 3 | 4

export interface ConnectionTierMeta {
  tier: ConnectionTier
  name: string
  emoji: string
  bgHex: string
  textHex: string
}

export const CONNECTION_TIER_META: Record<ConnectionTier, ConnectionTierMeta> = {
  1: {
    tier: 1,
    name: 'Yellow',
    emoji: '🟨',
    bgHex: '#eab308',
    textHex: '#111213',
  },
  2: {
    tier: 2,
    name: 'Green',
    emoji: '🟩',
    bgHex: '#22c55e',
    textHex: '#0b140d',
  },
  3: {
    tier: 3,
    name: 'Blue',
    emoji: '🟦',
    bgHex: '#3b82f6',
    textHex: '#07111f',
  },
  4: {
    tier: 4,
    name: 'Purple',
    emoji: '🟪',
    bgHex: '#a855f7',
    textHex: '#12081b',
  },
}

export type ConnectionSource = 'weapon' | 'ammo' | 'flea'
export type VisualCue = 'weapon' | 'ammo' | 'meds' | 'key' | 'gear' | 'barter'

export interface ConnectionCard {
  id: string
  name: string
  nameRu: string
  shortName: string
  shortNameRu: string
  iconLink: string
  source: ConnectionSource
  visualCue: VisualCue
  weapon?: Weapon
  ammo?: Ammo
  flea?: FleaItem
}

export interface ConnectionGroup {
  id: string
  tier: ConnectionTier
  title: string
  titleRu: string
  explanation: string
  explanationRu: string
  cards: ConnectionCard[]
}

export interface ConnectionsPuzzle {
  seedKey: string
  groups: ConnectionGroup[]
  cards: ConnectionCard[]
  tierByCardId: Record<string, ConnectionTier>
  redHerringCount: number
}

export interface ConnectionsGuessRecord {
  ids: string[]
  key: string
  emojis: string
  isCorrect: boolean
  isOneAway: boolean
  matchedTier: ConnectionTier | null
}

export interface ConnectionsStateSummary {
  solvedGroups: ConnectionGroup[]
  unsolvedGroups: ConnectionGroup[]
  remainingCards: ConnectionCard[]
  guesses: ConnectionsGuessRecord[]
  submittedKeys: Set<string>
  mistakesUsed: number
  mistakesLeft: number
  status: 'playing' | 'won' | 'lost'
  emojiGrid: string
}

interface CategoryRule {
  id: string
  tier: ConnectionTier
  title: string
  titleRu: string
  explanation: string
  explanationRu: string
  families: readonly string[]
  matches: (card: ConnectionCard) => boolean
  requireMixedWeaponClasses?: boolean
  preferMixedVisualCues?: boolean
}

function getVisualCue(source: ConnectionSource, fleaCategory?: FleaItem['category']): VisualCue {
  if (source === 'weapon') return 'weapon'
  if (source === 'ammo') return 'ammo'
  if (fleaCategory === 'Meds') return 'meds'
  if (fleaCategory === 'Key') return 'key'
  if (fleaCategory === 'Gear') return 'gear'
  return 'barter'
}

export function buildUnifiedCards(
  weapons: readonly Weapon[],
  ammo: readonly Ammo[],
  fleaItems: readonly FleaItem[]
): ConnectionCard[] {
  const cards: ConnectionCard[] = []
  const seenIds = new Set<string>()

  const pushUnique = (card: ConnectionCard) => {
    if (seenIds.has(card.id)) return
    seenIds.add(card.id)
    cards.push(card)
  }

  for (const w of weapons) {
    pushUnique({
      id: w.id,
      name: w.name,
      nameRu: w.nameRu,
      shortName: w.shortName,
      shortNameRu: w.shortNameRu,
      iconLink: w.iconLink,
      source: 'weapon',
      visualCue: getVisualCue('weapon'),
      weapon: w,
    })
  }
  for (const a of ammo) {
    pushUnique({
      id: a.id,
      name: a.name,
      nameRu: a.nameRu,
      shortName: a.shortName,
      shortNameRu: a.shortNameRu,
      iconLink: a.iconLink,
      source: 'ammo',
      visualCue: getVisualCue('ammo'),
      ammo: a,
    })
  }
  for (const f of fleaItems) {
    pushUnique({
      id: f.id,
      name: f.name,
      nameRu: f.nameRu,
      shortName: f.shortName,
      shortNameRu: f.shortNameRu,
      iconLink: f.iconLink,
      source: 'flea',
      visualCue: getVisualCue('flea', f.category),
      flea: f,
    })
  }
  return cards
}

function isSameNormalizedLabel(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

function buildCategoryRules(
  weapons: readonly Weapon[]
): CategoryRule[] {
  const rules: CategoryRule[] = []

  // Tier 1 (Yellow - Tricky Visual / Mechanical)
  rules.push(
    {
      id: 't1-2x2-slots',
      tier: 1,
      title: '2×2 Slot Items',
      titleRu: 'Предметы 2×2 слота',
      explanation: 'All 4 take up exactly 2×2 inventory slots',
      explanationRu: 'Все 4 занимают ровно 2×2 слота в схроне',
      families: ['slot-2x2', 'slot-size'],
      matches: (card) => {
        if (card.source === 'flea') return card.flea?.width === 2 && card.flea?.height === 2
        if (card.source === 'weapon') return card.weapon?.width === 2 && card.weapon?.height === 2
        return false
      },
    },
    {
      id: 't1-tracer-rounds',
      tier: 1,
      title: 'Tracer Rounds',
      titleRu: 'Трассирующие патроны',
      explanation: 'All 4 cartridges leave a visible tracer trail',
      explanationRu: 'Все 4 патрона являются трассерами',
      families: ['ammo-tracer'],
      matches: (card) => card.source === 'ammo' && Boolean(card.ammo?.tracer),
    },
    {
      id: 't1-rpm-800',
      tier: 1,
      title: 'Weapons with 800+ RPM',
      titleRu: 'Оружие со скорострельностью 800+',
      explanation: 'All 4 firearms have a fire rate of 800 RPM or higher',
      explanationRu: 'Все 4 ствола имеют темп стрельбы 800 выстр/мин или выше',
      families: ['weapon-rpm'],
      matches: (card) => card.source === 'weapon' && (card.weapon?.fireRate ?? 0) >= 800,
    },
    {
      id: 't1-under-01kg',
      tier: 1,
      title: 'Items Weighing Under 0.1 kg',
      titleRu: 'Предметы легче 0.1 кг',
      explanation: 'All 4 loot items weigh strictly less than 0.10 kg',
      explanationRu: 'Все 4 предмета весят строго меньше 0.10 кг',
      families: ['flea-weight'],
      matches: (card) => card.source === 'flea' && (card.flea?.weight ?? Infinity) < 0.1,
    },
    {
      id: 't1-long-3-slot',
      tier: 1,
      title: '3-Slot Long Items (1×3 or 3×1)',
      titleRu: 'Узкие предметы на 3 слота (1×3 / 3×1)',
      explanation: 'All 4 occupy a straight 1×3 or 3×1 strip in your stash',
      explanationRu: 'Все 4 занимают полосу 1×3 или 3×1 в схроне',
      families: ['slot-3long', 'slot-size'],
      matches: (card) => {
        const w = card.source === 'flea' ? card.flea?.width : card.weapon?.width
        const h = card.source === 'flea' ? card.flea?.height : card.weapon?.height
        return (w === 1 && h === 3) || (w === 3 && h === 1)
      },
    }
  )

  // Tier 2 (Green - Economy & Traders)
  const getBestTrader = (card: ConnectionCard): string | null => {
    if (card.source === 'flea') return card.flea?.bestTrader ?? null
    if (card.source === 'weapon') return card.weapon?.bestTrader ?? null
    return null
  }

  rules.push(
    {
      id: 't2-trader-therapist',
      tier: 2,
      title: 'Best Sold to Therapist',
      titleRu: 'Выгоднее продать Терапевту',
      explanation: 'All 4 fetch the highest trader payout from Therapist',
      explanationRu: 'За все 4 максимальную цену платит Терапевт',
      families: ['best-trader'],
      matches: (card) => getBestTrader(card) === 'Therapist',
    },
    {
      id: 't2-trader-mechanic',
      tier: 2,
      title: 'Best Sold to Mechanic',
      titleRu: 'Выгоднее продать Механику',
      explanation: 'All 4 fetch the highest trader payout from Mechanic',
      explanationRu: 'За все 4 максимальную цену платит Механик',
      families: ['best-trader'],
      matches: (card) => getBestTrader(card) === 'Mechanic',
    },
    {
      id: 't2-trader-jaeger',
      tier: 2,
      title: 'Best Sold to Jaeger',
      titleRu: 'Выгоднее продать Егерю',
      explanation: 'All 4 fetch the highest trader payout from Jaeger',
      explanationRu: 'За все 4 максимальную цену платит Егерь',
      families: ['best-trader'],
      matches: (card) => getBestTrader(card) === 'Jaeger',
    },
    {
      id: 't2-trader-ragman',
      tier: 2,
      title: 'Best Sold to Ragman',
      titleRu: 'Выгоднее продать Барахольщику',
      explanation: 'All 4 fetch the highest trader payout from Ragman',
      explanationRu: 'За все 4 максимальную цену платит Барахольщик',
      families: ['best-trader'],
      matches: (card) => getBestTrader(card) === 'Ragman',
    },
    {
      id: 't2-price-over-150k',
      tier: 2,
      title: 'Flea Price Over 150,000 ₽',
      titleRu: 'Цена на Барахолке выше 150,000 ₽',
      explanation: 'All 4 average more than 150,000 ₽ on the flea market',
      explanationRu: 'Средняя цена всех 4 на Барахолке выше 150,000 ₽',
      families: ['flea-price'],
      matches: (card) => card.source === 'flea' && (card.flea?.avg24hPrice ?? 0) > 150_000,
    },
    {
      id: 't2-1slot-40k',
      tier: 2,
      title: '1-Slot Items Worth 40k+ ₽',
      titleRu: '1-слотовые предметы от 40к ₽',
      explanation: 'All 4 are single-slot items averaging 40,000 ₽ or more',
      explanationRu: 'Все 4 занимают 1 слот и стоят от 40,000 ₽',
      families: ['flea-price', 'slot-size'],
      matches: (card) =>
        card.source === 'flea' &&
        card.flea?.width === 1 &&
        card.flea?.height === 1 &&
        (card.flea?.avg24hPrice ?? 0) >= 40_000,
    }
  )

  // Tier 3 (Blue - Meta & Ballistics)
  rules.push(
    {
      id: 't3-pen-45',
      tier: 3,
      title: 'Ammo with 45+ Penetration',
      titleRu: 'Патроны с пробитием 45+',
      explanation: 'All 4 rounds have 45 or higher penetration power',
      explanationRu: 'У всех 4 патронов пробитие 45 или выше',
      families: ['ammo-pen'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.penetrationPower ?? 0) >= 45,
    },
    {
      id: 't3-dmg-80',
      tier: 3,
      title: 'Ammo with 80+ Flesh Damage',
      titleRu: 'Патроны с уроном 80+',
      explanation: 'All 4 rounds deal 80 or more flesh damage per hit',
      explanationRu: 'Все 4 патрона наносят от 80 урона по плоти',
      families: ['ammo-dmg'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.damage ?? 0) >= 80,
    },
    {
      id: 't3-smg-under-25kg',
      tier: 3,
      title: 'Submachine Guns Under 2.5 kg',
      titleRu: 'Пистолеты-пулеметы легче 2.5 кг',
      explanation: 'All 4 are SMGs weighing strictly less than 2.50 kg',
      explanationRu: 'Все 4 являются ПП весом меньше 2.50 кг',
      families: ['weapon-weight'],
      matches: (card) =>
        card.source === 'weapon' &&
        card.weapon?.category === 'SMG' &&
        (card.weapon?.weight ?? Infinity) < 2.5,
    },
    {
      id: 't3-fir-quests',
      tier: 3,
      title: 'Required for Found-in-Raid Quests',
      titleRu: 'Нужны с галочкой (в рейде) для квестов',
      explanation: 'All 4 are specifically required Found-in-Raid for tasks',
      explanationRu: 'Все 4 требуются с меткой "Найдено в рейде" по квестам',
      families: ['flea-quest'],
      matches: (card) => card.source === 'flea' && Boolean(card.flea?.isFirQuestItem),
    },
    {
      id: 't3-hideout-crafts',
      tier: 3,
      title: 'Used in Hideout Crafts',
      titleRu: 'Используются в крафтах Убежища',
      explanation: 'All 4 are ingredients in at least one Hideout craft',
      explanationRu: 'Все 4 нужны для крафтов в Убежище',
      families: ['flea-craft'],
      matches: (card) => card.source === 'flea' && Boolean(card.flea?.isHideoutCraft),
    },
    {
      id: 't3-trader-barters',
      tier: 3,
      title: 'Used in Trader Barters',
      titleRu: 'Используются в бартерах у торговцев',
      explanation: 'All 4 are required ingredients in trader barter trades',
      explanationRu: 'Все 4 нужны для обменов у торговцев',
      families: ['flea-barter-use'],
      matches: (card) => card.source === 'flea' && Boolean(card.flea?.isBarterItem),
    }
  )

  // Tier 4 (Purple - Language-agnostic mechanical/ballistic/economy + bilingual-safe wordplay)
  rules.push(
    {
      id: 't4-shortname-number',
      tier: 4,
      title: 'ShortNames Containing a Number',
      titleRu: 'Короткие названия с цифрой',
      explanation: 'All 4 shortNames include a digit (0-9)',
      explanationRu: 'Во всех 4 коротких названиях есть цифра (0-9)',
      families: ['wordplay-number'],
      preferMixedVisualCues: true,
      matches: (card) => /\d/.test(card.shortName) && /\d/.test(card.shortNameRu),
    },
    {
      id: 't4-shortname-3chars',
      tier: 4,
      title: 'Exact 3-Character ShortNames',
      titleRu: 'Короткие названия ровно из 3 символов',
      explanation: 'All 4 shortNames are strictly 3 characters long',
      explanationRu: 'Все 4 коротких названия состоят ровно из 3 символов',
      families: ['wordplay-len'],
      preferMixedVisualCues: true,
      matches: (card) =>
        card.shortName.trim().length === 3 && card.shortNameRu.trim().length === 3,
    },
    {
      id: 't4-bulky-traps',
      tier: 4,
      title: 'Bulky Traps (4+ Slots, <10k ₽/Slot)',
      titleRu: 'Дешевый крупногабарит (4+ слота, <10к ₽/слот)',
      explanation: 'All 4 take 4+ slots while averaging under 10,000 ₽ per slot',
      explanationRu: 'Все 4 занимают 4+ слота при цене ниже 10,000 ₽ за слот',
      families: ['flea-price', 'slot-size'],
      matches: (card) => {
        if (card.source !== 'flea' || !card.flea) return false
        const area = card.flea.width * card.flea.height
        return area >= 4 && card.flea.avg24hPrice / area < 10_000
      },
    },
    {
      id: 't4-heavy-weapons',
      tier: 4,
      title: 'Heavy Firearms (4.0+ kg)',
      titleRu: 'Тяжелое оружие (от 4.0 кг)',
      explanation: 'All 4 stock weapons weigh 4.00 kg or more',
      explanationRu: 'Все 4 ствола в стоке весят 4.00 кг или больше',
      families: ['weapon-weight'],
      requireMixedWeaponClasses: true,
      matches: (card) => card.source === 'weapon' && (card.weapon?.weight ?? 0) >= 4,
    },
    {
      id: 't4-low-pen-ammo',
      tier: 4,
      title: 'Low-Pen Flesh Ammo (<=15 Pen)',
      titleRu: 'Патроны по мясу (пробитие <=15)',
      explanation: 'All 4 rounds have penetration power of 15 or less',
      explanationRu: 'У всех 4 патронов пробитие 15 или ниже',
      families: ['ammo-pen'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.penetrationPower ?? 999) <= 15,
    }
  )

  // Dynamic Purple: Weapons sharing exact ergonomics across mixed weapon classes.
  const byErgo = new Map<number, Weapon[]>()
  for (const w of weapons) {
    const list = byErgo.get(w.ergonomics)
    if (list) list.push(w)
    else byErgo.set(w.ergonomics, [w])
  }
  for (const [ergo, list] of [...byErgo.entries()].sort((a, b) => a[0] - b[0])) {
    const categories = new Set(list.map((w) => w.category))
    if (list.length >= CONNECTIONS_GROUP_SIZE && categories.size >= 2) {
      rules.push({
        id: `t4-weapon-ergo-${ergo}`,
        tier: 4,
        title: `Exact ${ergo} Ergonomics (Mixed Classes)`,
        titleRu: `Ровно ${ergo} эргономики (разные классы)`,
        explanation: `All 4 firearms share a base factory ergonomics of ${ergo}`,
        explanationRu: `Базовая эргономика всех 4 стволов равна ${ergo}`,
        families: ['weapon-ergo'],
        requireMixedWeaponClasses: true,
        matches: (card) => card.source === 'weapon' && card.weapon?.ergonomics === ergo,
      })
    }
  }

  // Dynamic Purple: Weapons sharing exact caliber across mixed weapon classes.
  const byCaliber = new Map<string, Weapon[]>()
  for (const w of weapons) {
    const list = byCaliber.get(w.caliber)
    if (list) list.push(w)
    else byCaliber.set(w.caliber, [w])
  }
  for (const [caliber, list] of [...byCaliber.entries()].sort()) {
    const categories = new Set(list.map((w) => w.category))
    if (list.length >= CONNECTIONS_GROUP_SIZE && categories.size >= 2) {
      rules.push({
        id: `t4-weapon-cal-${caliber.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        tier: 4,
        title: `${caliber} Firearms (Mixed Classes)`,
        titleRu: `Оружие под ${caliber} (разные классы)`,
        explanation: `All 4 weapons chamber ${caliber} across different weapon classes`,
        explanationRu: `Все 4 ствола используют ${caliber} в разных классах`,
        families: ['weapon-caliber'],
        requireMixedWeaponClasses: true,
        matches: (card) => card.source === 'weapon' && card.weapon?.caliber === caliber,
      })
    }
  }

  return rules
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function rulesShareFamily(chosen: readonly CategoryRule[], candidate: CategoryRule): boolean {
  for (const existing of chosen) {
    for (const fam of candidate.families) {
      if (existing.families.includes(fam)) return true
    }
  }
  return false
}

/**
 * Selects 4 cards from `exclusive`, actively biasing toward cards whose visual cue overlaps
 * with `targetCues` (intentional NYT-style red herrings) while enforcing mixed weapon classes
 * or mixed visual cues where required.
 */
function pickGroupCardsWithRedHerrings(
  rule: CategoryRule,
  exclusive: readonly ConnectionCard[],
  targetCues: ReadonlySet<VisualCue>,
  usedIds: Set<string>,
  usedLabels: Set<string>,
  rng: () => number
): { picked: ConnectionCard[]; herringHits: number } | null {
  const available = shuffleWithRng(
    exclusive.filter(
      (c) => !usedIds.has(c.id) && !usedLabels.has(c.shortName.trim().toLowerCase())
    ),
    rng
  )
  if (available.length < CONNECTIONS_GROUP_SIZE) return null

  // Prioritize cards that visually masquerade as Yellow/Green categories (up to 2 per group for subtlety).
  const sorted =
    targetCues.size > 0
      ? [...available].sort((a, b) => {
          const aHit = targetCues.has(a.visualCue) ? 1 : 0
          const bHit = targetCues.has(b.visualCue) ? 1 : 0
          return bHit - aHit
        })
      : available

  const picked: ConnectionCard[] = []
  const localLabels = new Set<string>()
  const pickedWeaponClasses = new Set<string>()
  const pickedCues = new Set<VisualCue>()
  let herringHits = 0

  // Pass 1: take up to 2 red-herring visual matches first, then satisfy diversity constraints.
  const remaining = sorted.slice()
  const tryTake = (card: ConnectionCard) => {
    const labelKey = card.shortName.trim().toLowerCase()
    if (localLabels.has(labelKey)) return false
    picked.push(card)
    localLabels.add(labelKey)
    if (card.weapon) pickedWeaponClasses.add(card.weapon.category)
    pickedCues.add(card.visualCue)
    if (targetCues.has(card.visualCue)) herringHits += 1
    return true
  }

  for (let i = 0; i < remaining.length && picked.length < CONNECTIONS_GROUP_SIZE; i += 1) {
    const card = remaining[i]
    const isHerring = targetCues.has(card.visualCue)
    if (isHerring && herringHits >= 2 && remaining.length - i > CONNECTIONS_GROUP_SIZE - picked.length) {
      continue
    }
    // Enforce at least 2 weapon classes when required.
    if (
      rule.requireMixedWeaponClasses &&
      picked.length === CONNECTIONS_GROUP_SIZE - 1 &&
      pickedWeaponClasses.size === 1 &&
      card.weapon &&
      pickedWeaponClasses.has(card.weapon.category)
    ) {
      continue
    }
    // Prefer at least 2 visual cues on wordplay categories so icons don't give away the theme.
    if (
      rule.preferMixedVisualCues &&
      picked.length === CONNECTIONS_GROUP_SIZE - 1 &&
      pickedCues.size === 1 &&
      pickedCues.has(card.visualCue)
    ) {
      continue
    }
    tryTake(card)
  }

  // Fallback fill if strict diversity skip left us short.
  if (picked.length < CONNECTIONS_GROUP_SIZE) {
    for (const card of sorted) {
      if (picked.length >= CONNECTIONS_GROUP_SIZE) break
      if (picked.some((p) => p.id === card.id)) continue
      tryTake(card)
    }
  }

  if (picked.length < CONNECTIONS_GROUP_SIZE) return null
  if (rule.requireMixedWeaponClasses && pickedWeaponClasses.size < 2) return null

  return { picked, herringHits }
}

/**
 * Generates a deterministic, hard, unambiguous 4x4 Connections puzzle with intentional
 * visual red herrings injected into Blue/Purple to trap players relying on icons alone.
 *
 * Strictly validates that EVERY card on the 16-card board matches EXACTLY ONE chosen rule
 * and that no two cards share a shortName.
 */
function generatePuzzleWithRng(
  weapons: readonly Weapon[],
  ammo: readonly Ammo[],
  fleaItems: readonly FleaItem[],
  seedKey: string,
  rng: () => number
): ConnectionsPuzzle {
  const allCards = buildUnifiedCards(weapons, ammo, fleaItems)
  const allRules = buildCategoryRules(weapons)

  const matchingByRuleId = new Map<string, ConnectionCard[]>()
  for (const rule of allRules) {
    matchingByRuleId.set(
      rule.id,
      allCards.filter((card) => rule.matches(card))
    )
  }

  const eligibleByTier: Record<ConnectionTier, CategoryRule[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
  }
  for (const rule of allRules) {
    const list = matchingByRuleId.get(rule.id) ?? []
    if (list.length >= CONNECTIONS_GROUP_SIZE) {
      eligibleByTier[rule.tier].push(rule)
    }
  }

  let bestCandidate: ConnectionsPuzzle | null = null
  const MAX_ATTEMPTS = 240
  const MIN_DESIRED_HERRINGS = 2

  const pickTierRule = (
    tier: ConnectionTier,
    chosenRules: readonly CategoryRule[]
  ): CategoryRule | null => {
    const candidates = eligibleByTier[tier].filter((r) => !rulesShareFamily(chosenRules, r))
    if (candidates.length === 0) return null
    if (tier !== 4) {
      return candidates[Math.floor(rng() * candidates.length)]
    }
    // Balance Tier 4 across archetypes so 20+ dynamic letter rules don't drown out number/3-char/bulky-trap rules.
    const byArchetype = new Map<string, CategoryRule[]>()
    for (const rule of candidates) {
      const arch = rule.families[0] ?? rule.id
      const list = byArchetype.get(arch)
      if (list) list.push(rule)
      else byArchetype.set(arch, [rule])
    }
    const archetypes = [...byArchetype.values()]
    const bucket = archetypes[Math.floor(rng() * archetypes.length)]
    return bucket[Math.floor(rng() * bucket.length)]
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const tierOrder: ConnectionTier[] = [1, 2, 3, 4]
    const chosenRules: CategoryRule[] = []
    let failed = false

    for (const tier of tierOrder) {
      const picked = pickTierRule(tier, chosenRules)
      if (!picked) {
        failed = true
        break
      }
      chosenRules.push(picked)
    }
    if (failed) continue

    const usedIds = new Set<string>()
    const usedLabels = new Set<string>()
    const groups: ConnectionGroup[] = []
    const yellowGreenCues = new Set<VisualCue>()
    let totalHerrings = 0

    for (let ti = 0; ti < chosenRules.length; ti += 1) {
      const rule = chosenRules[ti]
      // Exclude every card matching any other chosen rule on this board so the partition is strictly unique.
      const exclusive = (matchingByRuleId.get(rule.id) ?? []).filter((card) => {
        if (usedIds.has(card.id)) return false
        if (usedLabels.has(card.shortName.trim().toLowerCase())) return false
        return chosenRules.every((other) => other.id === rule.id || !other.matches(card))
      })

      const targetCues = rule.tier >= 3 ? yellowGreenCues : new Set<VisualCue>()
      const result = pickGroupCardsWithRedHerrings(
        rule,
        exclusive,
        targetCues,
        usedIds,
        usedLabels,
        rng
      )
      if (!result) {
        failed = true
        break
      }

      for (const card of result.picked) {
        usedIds.add(card.id)
        usedLabels.add(card.shortName.trim().toLowerCase())
        if (rule.tier <= 2) {
          yellowGreenCues.add(card.visualCue)
        }
      }

      totalHerrings += result.herringHits
      groups.push({
        id: rule.id,
        tier: rule.tier,
        title: rule.title,
        titleRu: rule.titleRu,
        explanation: rule.explanation,
        explanationRu: rule.explanationRu,
        cards: result.picked,
      })
    }

    if (failed || groups.length !== 4) continue

    // Strict uniqueness & label validation: every single card must match EXACTLY 1 chosen rule.
    const boardCards = groups.flatMap((g) => g.cards)
    const isUniquePartition = boardCards.every(
      (card) => chosenRules.filter((r) => r.matches(card)).length === 1
    )
    if (!isUniquePartition) continue

    let hasDupLabel = false
    for (let i = 0; i < boardCards.length && !hasDupLabel; i += 1) {
      for (let j = i + 1; j < boardCards.length; j += 1) {
        if (isSameNormalizedLabel(boardCards[i].shortName, boardCards[j].shortName)) {
          hasDupLabel = true
          break
        }
      }
    }
    if (hasDupLabel) continue

    const tierByCardId: Record<string, ConnectionTier> = {}
    for (const group of groups) {
      for (const card of group.cards) {
        tierByCardId[card.id] = group.tier
      }
    }

    const puzzle: ConnectionsPuzzle = {
      seedKey,
      groups,
      cards: shuffleWithRng(boardCards, rng),
      tierByCardId,
      redHerringCount: totalHerrings,
    }

    if (!bestCandidate || puzzle.redHerringCount > bestCandidate.redHerringCount) {
      bestCandidate = puzzle
    }

    // Stop early once we have a valid board with strong visual red herrings.
    if (puzzle.redHerringCount >= MIN_DESIRED_HERRINGS && attempt >= 16) {
      return puzzle
    }
  }

  if (bestCandidate) return bestCandidate

  // Deterministic guaranteed-disjoint hard fallback if RNG somehow never converged.
  const fallbackRules: CategoryRule[] = [
    eligibleByTier[1].find((r) => r.id === 't1-tracer-rounds') ?? eligibleByTier[1][0],
    eligibleByTier[2].find((r) => r.id === 't2-trader-mechanic') ?? eligibleByTier[2][0],
    eligibleByTier[3].find((r) => r.id === 't3-fir-quests') ?? eligibleByTier[3][0],
    eligibleByTier[4].find((r) => r.id === 't4-bulky-traps') ?? eligibleByTier[4][0],
  ]

  const fallbackGroups: ConnectionGroup[] = []
  const usedIds = new Set<string>()
  const usedLabels = new Set<string>()
  const tierByCardId: Record<string, ConnectionTier> = {}

  for (const rule of fallbackRules) {
    const exclusive = (matchingByRuleId.get(rule.id) ?? []).filter(
      (card) =>
        !usedIds.has(card.id) &&
        !usedLabels.has(card.shortName.trim().toLowerCase()) &&
        fallbackRules.every((other) => other.id === rule.id || !other.matches(card))
    )
    const picked = shuffleWithRng(exclusive, rng).slice(0, CONNECTIONS_GROUP_SIZE)
    for (const card of picked) {
      usedIds.add(card.id)
      usedLabels.add(card.shortName.trim().toLowerCase())
      tierByCardId[card.id] = rule.tier
    }
    fallbackGroups.push({
      id: rule.id,
      tier: rule.tier,
      title: rule.title,
      titleRu: rule.titleRu,
      explanation: rule.explanation,
      explanationRu: rule.explanationRu,
      cards: picked,
    })
  }

  return {
    seedKey,
    groups: fallbackGroups,
    cards: shuffleWithRng(
      fallbackGroups.flatMap((g) => g.cards),
      rng
    ),
    tierByCardId,
    redHerringCount: 0,
  }
}

export function generateDailyConnectionsPuzzle(
  weapons: readonly Weapon[],
  ammo: readonly Ammo[],
  fleaItems: readonly FleaItem[],
  utcDate: string
): ConnectionsPuzzle {
  const rng = createSeededRng(utcDate, 'connections')
  return generatePuzzleWithRng(weapons, ammo, fleaItems, `daily:${utcDate}`, rng)
}

export function generateSeededConnectionsPuzzle(
  weapons: readonly Weapon[],
  ammo: readonly Ammo[],
  fleaItems: readonly FleaItem[],
  seedKey: string
): ConnectionsPuzzle {
  const rng = mulberry32(hashString(`connections-seed:${seedKey}`))
  return generatePuzzleWithRng(weapons, ammo, fleaItems, seedKey, rng)
}

export function encodeConnectionsGuess(cardIds: readonly string[]): string {
  return [...cardIds].sort().join('|')
}

export function decodeConnectionsGuess(raw: string): string[] {
  if (!raw) return []
  return raw
    .split('|')
    .map((id) => id.trim())
    .filter(Boolean)
}

export function evaluateConnectionsState(
  puzzle: ConnectionsPuzzle,
  rawGuesses: readonly string[]
): ConnectionsStateSummary {
  const groupByTier = new Map<ConnectionTier, ConnectionGroup>()
  for (const g of puzzle.groups) groupByTier.set(g.tier, g)

  const solvedTierOrder: ConnectionTier[] = []
  const solvedTierSet = new Set<ConnectionTier>()
  const submittedKeys = new Set<string>()
  const guesses: ConnectionsGuessRecord[] = []
  let mistakesUsed = 0

  for (const raw of rawGuesses) {
    const ids = decodeConnectionsGuess(raw)
    if (ids.length !== CONNECTIONS_GROUP_SIZE) continue
    if (ids.some((id) => !(id in puzzle.tierByCardId))) continue

    const key = encodeConnectionsGuess(ids)
    if (submittedKeys.has(key)) continue
    submittedKeys.add(key)

    const counts = new Map<ConnectionTier, number>()
    let emojis = ''
    for (const id of ids) {
      const tier = puzzle.tierByCardId[id]
      counts.set(tier, (counts.get(tier) ?? 0) + 1)
      emojis += CONNECTION_TIER_META[tier].emoji
    }

    let matchedTier: ConnectionTier | null = null
    let maxInOneGroup = 0
    for (const [tier, count] of counts.entries()) {
      if (count > maxInOneGroup) maxInOneGroup = count
      if (count === CONNECTIONS_GROUP_SIZE) matchedTier = tier
    }

    const isCorrect = matchedTier !== null
    const isOneAway = !isCorrect && maxInOneGroup === CONNECTIONS_GROUP_SIZE - 1

    if (isCorrect && matchedTier !== null) {
      if (!solvedTierSet.has(matchedTier)) {
        solvedTierSet.add(matchedTier)
        solvedTierOrder.push(matchedTier)
      }
    } else {
      mistakesUsed += 1
    }

    guesses.push({
      ids,
      key,
      emojis,
      isCorrect,
      isOneAway,
      matchedTier,
    })
  }

  const solvedGroups = solvedTierOrder
    .map((tier) => groupByTier.get(tier))
    .filter((g): g is ConnectionGroup => Boolean(g))
  const unsolvedGroups = puzzle.groups.filter((g) => !solvedTierSet.has(g.tier))
  const solvedCardIds = new Set(solvedGroups.flatMap((g) => g.cards.map((c) => c.id)))
  const remainingCards = puzzle.cards.filter((card) => !solvedCardIds.has(card.id))
  const mistakesLeft = Math.max(0, MAX_CONNECTIONS_MISTAKES - mistakesUsed)

  const status: 'playing' | 'won' | 'lost' =
    solvedGroups.length === 4
      ? 'won'
      : mistakesLeft === 0
        ? 'lost'
        : 'playing'

  return {
    solvedGroups,
    unsolvedGroups,
    remainingCards,
    guesses,
    submittedKeys,
    mistakesUsed,
    mistakesLeft,
    status,
    emojiGrid: guesses.map((g) => g.emojis).join('\n'),
  }
}

export function buildConnectionsShareText(options: {
  dayNumber: number
  utcDate: string
  isEndless: boolean
  currentStreak?: number
  emojiGrid: string
  modeLabel?: string
  endlessLabel?: string
  streakLabel?: string
  url?: string
}): string {
  const modeName = options.modeLabel ?? 'Intel Grid'
  const endlessTag = options.endlessLabel ?? 'Endless'
  const header = options.isEndless
    ? `DAILYRAID · ${modeName} (${endlessTag})`
    : `DAILYRAID #${options.dayNumber} · ${modeName} (${options.utcDate})`
  const lines = [header]
  if (!options.isEndless && typeof options.currentStreak === 'number') {
    const safeStreak = Number.isFinite(options.currentStreak)
      ? Math.max(0, Math.floor(options.currentStreak))
      : 0
    lines.push(options.streakLabel ?? `Streak: ${safeStreak}`)
  }
  if (options.emojiGrid.trim()) {
    lines.push('', options.emojiGrid.trim())
  }
  lines.push('', options.url ?? getShareUrl())
  return lines.join('\n')
}
