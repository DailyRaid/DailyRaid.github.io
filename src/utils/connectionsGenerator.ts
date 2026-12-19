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

export interface ConnectionCard {
  id: string
  name: string
  shortName: string
  iconLink: string
  source: ConnectionSource
  weapon?: Weapon
  ammo?: Ammo
  flea?: FleaItem
}

export interface ConnectionGroup {
  id: string
  tier: ConnectionTier
  title: string
  cards: ConnectionCard[]
}

export interface ConnectionsPuzzle {
  seedKey: string
  groups: ConnectionGroup[]
  cards: ConnectionCard[]
  tierByCardId: Record<string, ConnectionTier>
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
  families: readonly string[]
  matches: (card: ConnectionCard) => boolean
}

const ELECTRONICS_REGEX =
  /battery|wires|drill|motor|flash drive|gyrotachometer|powerbank|\bram\b|\bsas\b|\bssd\b|magnetic tape|rfid|pcb|capacitor|circuit|relay|lcd|\bcpu\b|\bgpu\b|tetriz|virtex/i

const WEAPON_CATEGORY_TITLES: ReadonlyArray<{ category: string; title: string; family: string }> = [
  { category: 'Assault Rifle', title: 'Assault Rifles', family: 'wcat-ar' },
  { category: 'SMG', title: 'SMGs', family: 'wcat-smg' },
  { category: 'Shotgun', title: 'Shotguns', family: 'wcat-shotgun' },
  { category: 'Marksman Rifle', title: 'Marksman Rifles', family: 'wcat-dmr' },
  { category: 'Sniper Rifle', title: 'Sniper Rifles', family: 'wcat-sniper' },
  { category: 'Pistol', title: 'Pistols', family: 'wcat-pistol' },
  { category: 'Assault Carbine', title: 'Assault Carbines', family: 'wcat-carbine' },
  { category: 'Machine Gun', title: 'Machine Guns', family: 'wcat-mg' },
]

function pluralizeCaliberTitle(caliber: string): string {
  if (caliber.endsWith('ga')) return `${caliber} Shells`
  return `${caliber} Rounds`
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
      shortName: w.shortName,
      iconLink: w.iconLink,
      source: 'weapon',
      weapon: w,
    })
  }
  for (const a of ammo) {
    pushUnique({
      id: a.id,
      name: a.name,
      shortName: a.shortName,
      iconLink: a.iconLink,
      source: 'ammo',
      ammo: a,
    })
  }
  for (const f of fleaItems) {
    pushUnique({
      id: f.id,
      name: f.name,
      shortName: f.shortName,
      iconLink: f.iconLink,
      source: 'flea',
      flea: f,
    })
  }
  return cards
}

function buildCategoryRules(ammo: readonly Ammo[]): CategoryRule[] {
  const rules: CategoryRule[] = []

  // Tier 1 (Yellow - Easy): Same weapon category or exact ammo caliber.
  for (const entry of WEAPON_CATEGORY_TITLES) {
    rules.push({
      id: `t1-wcat-${entry.category.toLowerCase().replace(/\s+/g, '-')}`,
      tier: 1,
      title: entry.title,
      families: [entry.family, 'weapon-category'],
      matches: (card) => card.source === 'weapon' && card.weapon?.category === entry.category,
    })
  }

  const calibers = [...new Set(ammo.map((a) => a.caliber))].sort()
  for (const caliber of calibers) {
    rules.push({
      id: `t1-cal-${caliber.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      tier: 1,
      title: pluralizeCaliberTitle(caliber),
      families: ['ammo-caliber'],
      matches: (card) => card.source === 'ammo' && card.ammo?.caliber === caliber,
    })
  }

  // Tier 2 (Green - Medium): Flea categories/subcategories or Tracer rounds.
  rules.push(
    {
      id: 't2-meds',
      tier: 2,
      title: 'Medical Supplies',
      families: ['flea-meds'],
      matches: (card) => card.source === 'flea' && card.flea?.category === 'Meds',
    },
    {
      id: 't2-stims',
      tier: 2,
      title: 'Stimulant Injectors',
      families: ['flea-meds'],
      matches: (card) =>
        card.source === 'flea' &&
        card.flea?.category === 'Meds' &&
        /injector|stimulant/i.test(card.name),
    },
    {
      id: 't2-barter-elec',
      tier: 2,
      title: 'Barter - Electronics',
      families: ['flea-barter'],
      matches: (card) =>
        card.source === 'flea' &&
        card.flea?.category === 'Barter' &&
        ELECTRONICS_REGEX.test(card.name),
    },
    {
      id: 't2-barter',
      tier: 2,
      title: 'Barter Items',
      families: ['flea-barter'],
      matches: (card) => card.source === 'flea' && card.flea?.category === 'Barter',
    },
    {
      id: 't2-keys',
      tier: 2,
      title: 'Room & Door Keys',
      families: ['flea-key'],
      matches: (card) =>
        card.source === 'flea' &&
        card.flea?.category === 'Key' &&
        !/keycard/i.test(card.name),
    },
    {
      id: 't2-keycards',
      tier: 2,
      title: 'Access Keycards',
      families: ['flea-key'],
      matches: (card) =>
        card.source === 'flea' &&
        card.flea?.category === 'Key' &&
        /keycard/i.test(card.name),
    },
    {
      id: 't2-gear',
      tier: 2,
      title: 'Tactical Gear',
      families: ['flea-gear'],
      matches: (card) => card.source === 'flea' && card.flea?.category === 'Gear',
    },
    {
      id: 't2-tracer',
      tier: 2,
      title: 'Tracer Ammo Rounds',
      families: ['ammo-tracer'],
      matches: (card) => card.source === 'ammo' && Boolean(card.ammo?.tracer),
    }
  )

  // Tier 3 (Blue - Hard): Shared physical or stat traits.
  rules.push(
    {
      id: 't3-2x2-slots',
      tier: 3,
      title: '2×2 Slot Items',
      families: ['slot-size'],
      matches: (card) => {
        if (card.source === 'flea') return card.flea?.width === 2 && card.flea?.height === 2
        if (card.source === 'weapon') return card.weapon?.width === 2 && card.weapon?.height === 2
        return false
      },
    },
    {
      id: 't3-pen-40',
      tier: 3,
      title: 'Ammo with 40+ Penetration',
      families: ['ammo-pen'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.penetrationPower ?? 0) >= 40,
    },
    {
      id: 't3-rpm-800',
      tier: 3,
      title: 'Weapons with 800+ RPM',
      families: ['weapon-rpm'],
      matches: (card) => card.source === 'weapon' && (card.weapon?.fireRate ?? 0) >= 800,
    },
    {
      id: 't3-price-100k',
      tier: 3,
      title: 'Items over 100,000 ₽',
      families: ['flea-price-high'],
      matches: (card) => card.source === 'flea' && (card.flea?.avg24hPrice ?? 0) > 100_000,
    },
    {
      id: 't3-heavy-loot',
      tier: 3,
      title: 'Heavy Loot (3.0+ kg)',
      families: ['flea-weight'],
      matches: (card) => card.source === 'flea' && (card.flea?.weight ?? 0) >= 3,
    },
    {
      id: 't3-armor-dmg-60',
      tier: 3,
      title: 'Ammo with 60+ Armor Damage',
      families: ['ammo-armordmg'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.armorDamage ?? 0) >= 60,
    },
    {
      id: 't3-ergo-60',
      tier: 3,
      title: 'High-Ergo Weapons (60+)',
      families: ['weapon-ergo'],
      matches: (card) => card.source === 'weapon' && (card.weapon?.ergonomics ?? 0) >= 60,
    },
    {
      id: 't3-height-1',
      tier: 3,
      title: '1-Slot Tall Firearms',
      families: ['weapon-size'],
      matches: (card) => card.source === 'weapon' && card.weapon?.height === 1,
    }
  )

  // Tier 4 (Purple - Tricky): Shared naming or compound niche traits.
  rules.push(
    {
      id: 't4-1slot-high-val',
      tier: 4,
      title: '1-Slot High-Value Items (>40k ₽)',
      families: ['slot-size', 'flea-price-high'],
      matches: (card) =>
        card.source === 'flea' &&
        card.flea?.width === 1 &&
        card.flea?.height === 1 &&
        (card.flea?.avg24hPrice ?? 0) > 40_000,
    },
    {
      id: 't4-smg-under-3kg',
      tier: 4,
      title: 'Submachine Guns under 3.0 kg',
      families: ['wcat-smg', 'weapon-weight'],
      matches: (card) =>
        card.source === 'weapon' &&
        card.weapon?.category === 'SMG' &&
        (card.weapon?.weight ?? Infinity) < 3,
    },
    {
      id: 't4-dmg-70',
      tier: 4,
      title: 'Ammo with 70+ Flesh Damage',
      families: ['ammo-dmg'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.damage ?? 0) >= 70,
    },
    {
      id: 't4-dmg-100',
      tier: 4,
      title: 'Ammo with 100+ Flesh Damage',
      families: ['ammo-dmg'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.damage ?? 0) >= 100,
    },
    {
      id: 't4-low-pen',
      tier: 4,
      title: 'Low-Pen Flesh Ammo (≤15 Pen)',
      families: ['ammo-pen'],
      matches: (card) => card.source === 'ammo' && (card.ammo?.penetrationPower ?? 999) <= 15,
    },
    {
      id: 't4-ap-named',
      tier: 4,
      title: 'Armor-Piercing (AP) Rounds',
      families: ['ammo-ap'],
      matches: (card) => card.source === 'ammo' && /\bAP\b/i.test(card.name),
    },
    {
      id: 't4-budget-flea',
      tier: 4,
      title: 'Budget Flea Items (<20k ₽)',
      families: ['flea-price-low'],
      matches: (card) => card.source === 'flea' && (card.flea?.avg24hPrice ?? Infinity) < 20_000,
    },
    {
      id: 't4-bulky-loot',
      tier: 4,
      title: 'Bulky Loot (6+ Slots)',
      families: ['slot-size'],
      matches: (card) =>
        card.source === 'flea' &&
        (card.flea ? card.flea.width * card.flea.height >= 6 : false),
    },
    {
      id: 't4-compact-guns',
      tier: 4,
      title: 'Compact Firearms (≤4 Slots)',
      families: ['weapon-size'],
      matches: (card) =>
        card.source === 'weapon' &&
        (card.weapon ? card.weapon.width * card.weapon.height <= 4 : false),
    },
    {
      id: 't4-rpm-900',
      tier: 4,
      title: 'Rapid-Fire Guns (900+ RPM)',
      families: ['weapon-rpm'],
      matches: (card) => card.source === 'weapon' && (card.weapon?.fireRate ?? 0) >= 900,
    },
    {
      id: 't4-ultralight',
      tier: 4,
      title: 'Ultralight Loot (≤0.2 kg)',
      families: ['flea-weight'],
      matches: (card) => card.source === 'flea' && (card.flea?.weight ?? Infinity) <= 0.2,
    }
  )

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

function normalizeLabel(label: string): string {
  return label.trim().toLowerCase()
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
 * Generates a deterministic, provably unambiguous 4x4 Connections puzzle (1 rule per tier).
 * Rejects any board where a single card satisfies more than one chosen rule or duplicates a shortName.
 */
function generatePuzzleWithRng(
  weapons: readonly Weapon[],
  ammo: readonly Ammo[],
  fleaItems: readonly FleaItem[],
  seedKey: string,
  rng: () => number
): ConnectionsPuzzle {
  const allCards = buildUnifiedCards(weapons, ammo, fleaItems)
  const allRules = buildCategoryRules(ammo)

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

  // Shuffle attempt: pick one valid rule from each tier with non-overlapping families and cards.
  for (let attempt = 0; attempt < 1500; attempt += 1) {
    const tierOrder: ConnectionTier[] = [1, 2, 3, 4]
    const chosenRules: CategoryRule[] = []
    let failed = false

    for (const tier of tierOrder) {
      const candidates = eligibleByTier[tier].filter((r) => !rulesShareFamily(chosenRules, r))
      if (candidates.length === 0) {
        failed = true
        break
      }
      const picked = candidates[Math.floor(rng() * candidates.length)]
      chosenRules.push(picked)
    }
    if (failed) continue

    const usedIds = new Set<string>()
    const usedLabels = new Set<string>()
    const groups: ConnectionGroup[] = []

    for (const rule of chosenRules) {
      // Strictly exclude any card that also matches another chosen rule on this board!
      const exclusive = (matchingByRuleId.get(rule.id) ?? []).filter((card) => {
        if (usedIds.has(card.id)) return false
        if (usedLabels.has(normalizeLabel(card.shortName))) return false
        return chosenRules.every((other) => other.id === rule.id || !other.matches(card))
      })

      if (exclusive.length < CONNECTIONS_GROUP_SIZE) {
        failed = true
        break
      }

      const shuffled = shuffleWithRng(exclusive, rng)
      const pickedCards: ConnectionCard[] = []
      for (const card of shuffled) {
        const labelKey = normalizeLabel(card.shortName)
        if (usedIds.has(card.id) || usedLabels.has(labelKey)) continue
        usedIds.add(card.id)
        usedLabels.add(labelKey)
        pickedCards.push(card)
        if (pickedCards.length === CONNECTIONS_GROUP_SIZE) break
      }

      if (pickedCards.length < CONNECTIONS_GROUP_SIZE) {
        failed = true
        break
      }

      groups.push({
        id: rule.id,
        tier: rule.tier,
        title: rule.title,
        cards: pickedCards,
      })
    }

    if (failed || groups.length !== 4) continue

    // Final safety assertion: every card matches EXACTLY 1 chosen rule.
    const boardCards = groups.flatMap((g) => g.cards)
    const unambiguous = boardCards.every(
      (card) => chosenRules.filter((r) => r.matches(card)).length === 1
    )
    if (!unambiguous) continue

    const tierByCardId: Record<string, ConnectionTier> = {}
    for (const group of groups) {
      for (const card of group.cards) {
        tierByCardId[card.id] = group.tier
      }
    }

    return {
      seedKey,
      groups,
      cards: shuffleWithRng(boardCards, rng),
      tierByCardId,
    }
  }

  // Deterministic guaranteed-disjoint fallback (one weapon category, one flea category, two ammo/price rules).
  const fallbackRules: CategoryRule[] = [
    eligibleByTier[1].find((r) => r.id.startsWith('t1-wcat-')) ?? eligibleByTier[1][0],
    eligibleByTier[2].find((r) => r.id === 't2-meds') ?? eligibleByTier[2][0],
    eligibleByTier[3].find((r) => r.id === 't3-pen-40') ?? eligibleByTier[3][0],
    eligibleByTier[4].find((r) => r.id === 't4-bulky-loot') ?? eligibleByTier[4][0],
  ]

  const fallbackGroups: ConnectionGroup[] = []
  const usedIds = new Set<string>()
  const usedLabels = new Set<string>()
  const tierByCardId: Record<string, ConnectionTier> = {}

  for (const rule of fallbackRules) {
    const exclusive = (matchingByRuleId.get(rule.id) ?? []).filter(
      (card) =>
        !usedIds.has(card.id) &&
        !usedLabels.has(normalizeLabel(card.shortName)) &&
        fallbackRules.every((other) => other.id === rule.id || !other.matches(card))
    )
    const picked = shuffleWithRng(exclusive, rng).slice(0, CONNECTIONS_GROUP_SIZE)
    for (const card of picked) {
      usedIds.add(card.id)
      usedLabels.add(normalizeLabel(card.shortName))
      tierByCardId[card.id] = rule.tier
    }
    fallbackGroups.push({
      id: rule.id,
      tier: rule.tier,
      title: rule.title,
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
  url?: string
}): string {
  const header = options.isEndless
    ? `DAILYRAID · Intel Grid (Endless)`
    : `DAILYRAID #${options.dayNumber} · Intel Grid (${options.utcDate})`
  const lines = [header]
  if (!options.isEndless && typeof options.currentStreak === 'number') {
    lines.push(`🔥 Streak: ${options.currentStreak}`)
  }
  if (options.emojiGrid.trim()) {
    lines.push('', options.emojiGrid.trim())
  }
  lines.push('', options.url ?? getShareUrl())
  return lines.join('\n')
}
