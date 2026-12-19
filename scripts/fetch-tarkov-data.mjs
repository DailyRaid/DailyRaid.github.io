#!/usr/bin/env node
/**
 * Fetches Escape from Tarkov game data from tarkov.dev and generates
 * lightweight static JSON datasets in src/data/ for the guessing game arcade.
 *
 * NOTE: The legacy GraphQL endpoint (https://api.tarkov.dev/graphql) was
 * retired (HTTP 410: "GraphQL server retired. Use JSON API instead:
 * https://tarkov.dev/api"). This script uses tarkov.dev's official static
 * JSON API at https://json.tarkov.dev/regular/{items,items_en}.
 *
 * Usage:
 *   node scripts/fetch-tarkov-data.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT_DIR, 'src', 'data')

const API_BASE = process.env.TARKOV_API_BASE ?? 'https://json.tarkov.dev'
const GAME_MODE = process.env.TARKOV_GAME_MODE ?? 'regular'
const LOCALE = process.env.TARKOV_LOCALE ?? 'en'

const TARGET_COUNTS = {
  flea: { Barter: 85, Meds: 40, Key: 55, Gear: 70 }, // ~250 total
  weapons: 100,
  ammo: 120,
}

const MIN_FLEA_PRICE = 5000

const HANDBOOK_ROOT_TO_FLEA_CATEGORY = new Map([
  ['5b47574386f77428ca22b33e', 'Barter'], // Barter items
  ['5b47574386f77428ca22b344', 'Meds'], // Medication
  ['5b47574386f77428ca22b342', 'Key'], // Keys
  ['5b47574386f77428ca22b33f', 'Gear'], // Gear
])

const EXCLUDED_WEAPON_CATEGORY_IDS = new Set([
  '5447bedf4bdc2d87278b4568', // Grenade launcher
  '67446d4f04141c10630604e7', // Rocket launcher
])

const WEAPON_CATEGORY_LABELS = {
  'assault-rifle': 'Assault Rifle',
  'assault-carbine': 'Assault Carbine',
  smg: 'SMG',
  'marksman-rifle': 'Marksman Rifle',
  'sniper-rifle': 'Sniper Rifle',
  shotgun: 'Shotgun',
  handgun: 'Pistol',
  revolver: 'Revolver',
  'revolver-pistol': 'Revolver',
  'revolver-shotgun': 'Shotgun',
  machinegun: 'Machine Gun',
  's-a-w': 'Machine Gun',
  'l-m-g': 'Machine Gun',
}

const WEAPON_CATEGORY_QUOTAS = {
  'Assault Rifle': 25,
  SMG: 15,
  'Marksman Rifle': 10,
  'Sniper Rifle': 9,
  Shotgun: 10,
  Pistol: 12,
  'Assault Carbine': 9,
  'Machine Gun': 6,
  Revolver: 4,
}

const EXCLUDED_AMMO_CALIBERS = new Set([
  'Caliber26x75',
  'Caliber40mmRU',
  'Caliber40x46',
  'Caliber725',
  'Caliber20x1mm',
])

const CALIBER_LABELS = {
  Caliber1143x23ACP: '.45 ACP',
  Caliber127x33: '.50 AE',
  Caliber127x55: '12.7x55mm',
  Caliber127x99: '.50 BMG',
  Caliber12g: '12ga',
  Caliber20g: '20ga',
  Caliber23x75: '23x75mm',
  Caliber366TKM: '.366 TKM',
  Caliber46x30: '4.6x30mm',
  Caliber545x39: '5.45x39mm',
  Caliber556x45NATO: '5.56x45mm NATO',
  Caliber57x28: '5.7x28mm',
  Caliber58x42: '5.8x42mm',
  Caliber68x51: '6.8x51mm',
  Caliber762x25TT: '7.62x25mm TT',
  Caliber762x35: '.300 Blackout',
  Caliber762x39: '7.62x39mm',
  Caliber762x51: '7.62x51mm',
  Caliber762x54R: '7.62x54mmR',
  Caliber784x49: '.308 ME',
  Caliber86x70: '.338 LM',
  Caliber93x64: '9.3x64mm',
  Caliber9x18PM: '9x18mm PM',
  Caliber9x18PMM: '9x18mm PMM',
  Caliber9x19PARA: '9x19mm',
  Caliber9x21: '9x21mm',
  Caliber9x33R: '.357 Magnum',
  Caliber9x39: '9x39mm',
}

// Deprioritized flea subcategories so the pool favors recognizable gameplay items
const DEPRIORITIZED_FLEA_SUBCATS = new Set([
  'Tarko figurines',
  'Armor plates',
  'Helmet components',
  'Gear components',
  'Others',
])

const FLEA_SUBCAT_CAPS = {
  'Tarko figurines': 4,
  'Armor plates': 4,
  'Helmet components': 4,
  'Gear components': 2,
  Facecovers: 6,
  Eyewear: 4,
  Headwear: 8,
  Headgear: 8,
  Others: 6,
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'tarkovdle-data-sync/1.0',
    },
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`)
  }
  return res.json()
}

function makeTranslator(dict) {
  return (value) => {
    if (typeof value !== 'string') return ''
    return typeof dict[value] === 'string' ? dict[value] : value
  }
}

function isUnresolvedKey(text) {
  return /^[0-9a-f]{24}\s+(Name|ShortName|Description)$/i.test(text)
}

function round(num, decimals = 3) {
  const factor = 10 ** decimals
  return Math.round(num * factor) / factor
}

function formatCaliber(raw) {
  if (!raw || typeof raw !== 'string') return 'Unknown'
  if (CALIBER_LABELS[raw]) return CALIBER_LABELS[raw]
  return raw.replace(/^Caliber/, '').replace(/x/, 'x')
}

function getHandbookRootId(item, handbookCategories) {
  for (const cid of item.handbookCategories ?? []) {
    let cur = handbookCategories[cid]
    let guard = 0
    while (cur && cur.parent && guard < 10) {
      cur = handbookCategories[cur.parent]
      guard += 1
    }
    if (cur?.id) return cur.id
  }
  return null
}

function getPrimaryHandbookSubcatName(item, handbookCategories, t) {
  const cid = item.handbookCategories?.[0]
  if (!cid || !handbookCategories[cid]) return ''
  return t(handbookCategories[cid].name).trim()
}

/**
 * Selects up to `limit` items while balancing across handbook subcategories
 * using round-robin + per-subcategory caps so recognizable items dominate.
 */
function pickBalancedFleaItems(candidates, limit, t, handbookCategories) {
  const bySubcat = new Map()
  for (const item of candidates) {
    const subcat = getPrimaryHandbookSubcatName(item, handbookCategories, t) || 'General'
    if (!bySubcat.has(subcat)) bySubcat.set(subcat, [])
    bySubcat.get(subcat).push(item)
  }

  for (const list of bySubcat.values()) {
    list.sort((a, b) => {
      const offerDiff = (b.lastOfferCount ?? 0) - (a.lastOfferCount ?? 0)
      if (offerDiff !== 0) return offerDiff
      const priceDiff = (b.avg24hPrice ?? 0) - (a.avg24hPrice ?? 0)
      if (priceDiff !== 0) return priceDiff
      return a.id.localeCompare(b.id)
    })
  }

  const orderedSubcats = [...bySubcat.keys()].sort((a, b) => {
    const depA = DEPRIORITIZED_FLEA_SUBCATS.has(a) ? 1 : 0
    const depB = DEPRIORITIZED_FLEA_SUBCATS.has(b) ? 1 : 0
    if (depA !== depB) return depA - depB
    const topA = bySubcat.get(a)[0]?.lastOfferCount ?? 0
    const topB = bySubcat.get(b)[0]?.lastOfferCount ?? 0
    return topB - topA
  })

  const picked = []
  const takenPerSubcat = new Map()
  const subcatIndices = new Map()

  // Pass 1: round-robin respecting deprioritized flags and soft caps
  let progressed = true
  while (picked.length < limit && progressed) {
    progressed = false
    for (const subcat of orderedSubcats) {
      if (picked.length >= limit) break
      const cap = FLEA_SUBCAT_CAPS[subcat] ?? Infinity
      const taken = takenPerSubcat.get(subcat) ?? 0
      if (taken >= cap) continue
      const list = bySubcat.get(subcat)
      const idx = subcatIndices.get(subcat) ?? 0
      if (idx >= list.length) continue

      picked.push(list[idx])
      subcatIndices.set(subcat, idx + 1)
      takenPerSubcat.set(subcat, taken + 1)
      progressed = true
    }
  }

  // Pass 2: if still short of target, fill from remaining items by offer count
  if (picked.length < limit) {
    const pickedIds = new Set(picked.map((i) => i.id))
    const remaining = candidates
      .filter((i) => !pickedIds.has(i.id))
      .sort((a, b) => {
        const offerDiff = (b.lastOfferCount ?? 0) - (a.lastOfferCount ?? 0)
        if (offerDiff !== 0) return offerDiff
        return (b.avg24hPrice ?? 0) - (a.avg24hPrice ?? 0)
      })
    for (const item of remaining) {
      if (picked.length >= limit) break
      picked.push(item)
    }
  }

  return picked
}

const FLEA_CATEGORY_RU = {
  Barter: 'Бартер',
  Meds: 'Медицина',
  Key: 'Ключи',
  Gear: 'Снаряжение',
}

const WEAPON_CATEGORY_RU = {
  'Assault Rifle': 'Штурмовая винтовка',
  'Assault Carbine': 'Штурмовой карабин',
  SMG: 'Пистолет-пулемет',
  'Marksman Rifle': 'Марксманская винтовка',
  'Sniper Rifle': 'Снайперская винтовка',
  Shotgun: 'Дробовик',
  Pistol: 'Пистолет',
  Revolver: 'Револьвер',
  'Machine Gun': 'Пулемет',
}

const TRADER_RU_FALLBACK = {
  Prapor: 'Прапор',
  Therapist: 'Терапевт',
  Fence: 'Скупщик',
  Skier: 'Лыжник',
  Peacekeeper: 'Миротворец',
  Mechanic: 'Механик',
  Ragman: 'Барахольщик',
  Jaeger: 'Егерь',
}

function formatCaliberRu(caliber) {
  return caliber
    .replace(/^12ga$/i, '12 кал.')
    .replace(/^20ga$/i, '20 кал.')
    .replace(/mm\b/g, 'мм')
}

function resolveRuText(tRu, rawKey, fallbackEn) {
  const translated = tRu(rawKey).trim()
  if (!translated || isUnresolvedKey(translated)) return fallbackEn
  return translated
}

function resolveBestTrader(item, traders, translateTrader, translateTraderRu) {
  const sells = Array.isArray(item.sellToTrader) ? item.sellToTrader : []
  let best = null
  for (const offer of sells) {
    if (!offer || typeof offer.priceRUB !== 'number' || !Number.isFinite(offer.priceRUB)) {
      continue
    }
    if (!best || offer.priceRUB > best.priceRUB) {
      best = offer
    }
  }
  if (!best) return { en: null, ru: null }
  const trader = traders[best.trader]
  if (!trader) return { en: null, ru: null }
  const translated = translateTrader(trader.name).trim()
  let enName = null
  if (translated && !isUnresolvedKey(translated) && !/Nickname$/i.test(translated)) {
    enName = translated
  } else if (typeof trader.normalizedName === 'string' && trader.normalizedName.length > 0) {
    enName = trader.normalizedName.charAt(0).toUpperCase() + trader.normalizedName.slice(1)
  }
  if (!enName) return { en: null, ru: null }

  const ruRaw = translateTraderRu(trader.name).trim()
  const ruName =
    ruRaw && !isUnresolvedKey(ruRaw) && !/Nickname$/i.test(ruRaw)
      ? ruRaw
      : (TRADER_RU_FALLBACK[enName] ?? enName)
  return { en: enName, ru: ruName }
}

function buildUsageSets(tasksPayload, craftsPayload, bartersPayload) {
  const questItems = new Set()
  const firQuestItems = new Set()
  const craftItems = new Set()
  const barterItems = new Set()

  const taskMap = tasksPayload?.data?.tasks ?? {}
  for (const task of Object.values(taskMap)) {
    for (const obj of task?.objectives ?? []) {
      if (!obj || typeof obj !== 'object') continue
      const objType = obj.type
      if (objType === 'giveItem' || objType === 'findItem' || objType === 'plantItem') {
        const ids = Array.isArray(obj.items)
          ? obj.items
          : obj.item
            ? [obj.item]
            : []
        for (const id of ids) {
          if (typeof id !== 'string') continue
          questItems.add(id)
          // Keep FiR quest tagging focused on specific named turn-ins rather than 50-item wildcard pools.
          if (obj.foundInRaid === true && (objType === 'giveItem' || objType === 'findItem') && ids.length <= 5) {
            firQuestItems.add(id)
          }
        }
      }
    }
  }

  const craftMap = craftsPayload?.data ?? {}
  for (const craft of Object.values(craftMap)) {
    for (const req of craft?.requiredItems ?? []) {
      if (typeof req?.item === 'string') craftItems.add(req.item)
    }
  }

  const barterMap = bartersPayload?.data ?? {}
  for (const barter of Object.values(barterMap)) {
    for (const req of barter?.requiredItems ?? []) {
      if (typeof req?.item === 'string') barterItems.add(req.item)
    }
  }

  return { questItems, firQuestItems, craftItems, barterItems }
}

function buildFleaItems(items, handbookCategories, t, tRu, traders, translateTrader, translateTraderRu, usageSets) {
  const buckets = {
    Barter: [],
    Meds: [],
    Key: [],
    Gear: [],
  }

  for (const item of Object.values(items)) {
    const types = Array.isArray(item.types) ? item.types : []
    if (
      types.includes('noFlea') ||
      types.includes('preset') ||
      types.includes('gun') ||
      types.includes('ammo') ||
      types.includes('ammoBox') ||
      types.includes('mods')
    ) {
      continue
    }

    const price = item.avg24hPrice
    if (typeof price !== 'number' || !Number.isFinite(price) || price < MIN_FLEA_PRICE) {
      continue
    }

    const rootId = getHandbookRootId(item, handbookCategories)
    const category = HANDBOOK_ROOT_TO_FLEA_CATEGORY.get(rootId)
    if (!category) continue

    const name = t(item.name).trim()
    const shortName = t(item.shortName).trim()
    if (!name || !shortName || isUnresolvedKey(name) || isUnresolvedKey(shortName)) {
      continue
    }
    if (
      !item.iconLink ||
      typeof item.weight !== 'number' ||
      !Number.isFinite(item.weight) ||
      typeof item.width !== 'number' ||
      !Number.isFinite(item.width) ||
      item.width < 1 ||
      typeof item.height !== 'number' ||
      !Number.isFinite(item.height) ||
      item.height < 1
    ) {
      continue
    }

    buckets[category].push(item)
  }

  const results = []
  for (const [category, limit] of Object.entries(TARGET_COUNTS.flea)) {
    const selected = pickBalancedFleaItems(buckets[category], limit, t, handbookCategories)
    for (const item of selected) {
      const nameEn = t(item.name).trim()
      const shortNameEn = t(item.shortName).trim()
      const traderInfo = resolveBestTrader(item, traders, translateTrader, translateTraderRu)
      results.push({
        id: item.id,
        name: nameEn,
        nameRu: resolveRuText(tRu, item.name, nameEn),
        shortName: shortNameEn,
        shortNameRu: resolveRuText(tRu, item.shortName, shortNameEn),
        iconLink: item.iconLink,
        avg24hPrice: Math.round(item.avg24hPrice),
        weight: round(item.weight, 3),
        width: Math.round(item.width),
        height: Math.round(item.height),
        category,
        categoryRu: FLEA_CATEGORY_RU[category] ?? category,
        types: Array.isArray(item.types) ? [...new Set(item.types)].sort() : [],
        bestTrader: traderInfo.en,
        bestTraderRu: traderInfo.ru,
        isQuestItem: usageSets.questItems.has(item.id),
        isFirQuestItem: usageSets.firQuestItems.has(item.id),
        isHideoutCraft: usageSets.craftItems.has(item.id),
        isBarterItem: usageSets.barterItems.has(item.id),
      })
    }
  }

  results.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
  return results
}

function getWeaponCategory(item, itemCategories) {
  for (const cid of item.categories ?? []) {
    const cat = itemCategories[cid]
    if (!cat) continue
    const norm = cat.normalizedName
    if (WEAPON_CATEGORY_LABELS[norm]) return WEAPON_CATEGORY_LABELS[norm]
  }
  return null
}

function normalizeWeaponStem(name) {
  return name
    .replace(/\s*\((FDE|Tan|OD|Olive|Black|Taupe|WTS|RAL\s*8000|Golden|Redline|Scourge|Digital Flora|Plum)\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function isCosmeticVariant(name) {
  return /\((FDE|Tan|OD|Olive|Black|Taupe|WTS|RAL\s*8000|Golden|Redline|Scourge|Digital Flora|Plum)\)/i.test(
    name
  )
}

function buildWeapons(items, itemCategories, t, tRu, traders, translateTrader, translateTraderRu) {
  const candidates = []

  for (const item of Object.values(items)) {
    const props = item.properties
    if (props?.propertiesType !== 'ItemPropertiesWeapon') continue

    const cats = item.categories ?? []
    if (cats.some((cid) => EXCLUDED_WEAPON_CATEGORY_IDS.has(cid))) continue

    const name = t(item.name).trim()
    const shortName = t(item.shortName).trim()
    if (!name || !shortName || isUnresolvedKey(name) || isUnresolvedKey(shortName)) continue
    if (/signal|flare|rsp-30|rop-30|toy gun|launcher/i.test(name)) continue
    if (EXCLUDED_AMMO_CALIBERS.has(props.caliber)) continue

    const category = getWeaponCategory(item, itemCategories)
    if (!category) continue

    const fireRate = props.fireRate
    if (typeof fireRate !== 'number' || !Number.isFinite(fireRate) || fireRate <= 0) continue

    // Use the default assembled preset for full-weapon icon, ergonomics, weight, and grid dimensions.
    const preset = props.defaultPreset ? items[props.defaultPreset] : null
    const iconLink = preset?.iconLink ?? item.iconLink
    const ergonomics = preset?.properties?.ergonomics ?? props.ergonomics
    const weight = preset?.weight ?? item.weight
    const width = preset?.width ?? props.defaultWidth ?? item.width
    const height = preset?.height ?? props.defaultHeight ?? item.height

    if (
      !iconLink ||
      typeof ergonomics !== 'number' ||
      typeof weight !== 'number' ||
      typeof width !== 'number' ||
      typeof height !== 'number'
    ) {
      continue
    }

    const traderInfo = resolveBestTrader(item, traders, translateTrader, translateTraderRu)
    candidates.push({
      raw: item,
      stem: normalizeWeaponStem(name),
      cosmetic: isCosmeticVariant(name),
      offers: item.lastOfferCount ?? 0,
      hasFlea: !item.types?.includes('noFlea') && (item.avg24hPrice ?? 0) > 0,
      entry: {
        id: item.id,
        name,
        nameRu: resolveRuText(tRu, item.name, name),
        shortName,
        shortNameRu: resolveRuText(tRu, item.shortName, shortName),
        iconLink,
        caliber: formatCaliber(props.caliber),
        fireRate: Math.round(fireRate),
        ergonomics: Math.round(ergonomics),
        weight: round(weight, 3),
        width: Math.round(width),
        height: Math.round(height),
        category,
        categoryRu: WEAPON_CATEGORY_RU[category] ?? category,
        bestTrader: traderInfo.en,
        bestTraderRu: traderInfo.ru,
      },
    })
  }

  // Deduplicate obvious cosmetic color/skin variants, keeping the base version
  const byStem = new Map()
  for (const c of candidates) {
    const existing = byStem.get(c.stem)
    if (!existing) {
      byStem.set(c.stem, c)
      continue
    }
    const existingScore = (existing.cosmetic ? 0 : 1000) + existing.offers
    const currentScore = (c.cosmetic ? 0 : 1000) + c.offers
    if (currentScore > existingScore) {
      byStem.set(c.stem, c)
    }
  }

  const deduped = [...byStem.values()]
  const byCategory = new Map()
  for (const c of deduped) {
    const cat = c.entry.category
    if (!byCategory.has(cat)) byCategory.set(cat, [])
    byCategory.get(cat).push(c)
  }

  for (const list of byCategory.values()) {
    list.sort((a, b) => {
      if (a.cosmetic !== b.cosmetic) return a.cosmetic ? 1 : -1
      const offerDiff = b.offers - a.offers
      if (offerDiff !== 0) return offerDiff
      if (a.hasFlea !== b.hasFlea) return a.hasFlea ? -1 : 1
      return a.entry.name.localeCompare(b.entry.name)
    })
  }

  const picked = []
  const pickedIds = new Set()

  for (const [category, quota] of Object.entries(WEAPON_CATEGORY_QUOTAS)) {
    const list = byCategory.get(category) ?? []
    for (const c of list.slice(0, quota)) {
      picked.push(c.entry)
      pickedIds.add(c.entry.id)
    }
  }

  // Top up to TARGET_COUNTS.weapons if any category had fewer items than its quota
  if (picked.length < TARGET_COUNTS.weapons) {
    const remaining = deduped
      .filter((c) => !pickedIds.has(c.entry.id))
      .sort((a, b) => {
        if (a.cosmetic !== b.cosmetic) return a.cosmetic ? 1 : -1
        const offerDiff = b.offers - a.offers
        if (offerDiff !== 0) return offerDiff
        return a.entry.name.localeCompare(b.entry.name)
      })
    for (const c of remaining) {
      if (picked.length >= TARGET_COUNTS.weapons) break
      picked.push(c.entry)
    }
  }

  picked.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
  return picked
}

function buildAmmo(items, t, tRu) {
  const byCaliber = new Map()

  for (const item of Object.values(items)) {
    const props = item.properties
    if (props?.propertiesType !== 'ItemPropertiesAmmo') continue

    const ammoType = props.ammoType
    if (ammoType !== 'bullet' && ammoType !== 'buckshot') continue
    if (EXCLUDED_AMMO_CALIBERS.has(props.caliber)) continue

    const name = t(item.name).trim()
    const shortName = t(item.shortName).trim()
    if (!name || !shortName || isUnresolvedKey(name) || isUnresolvedKey(shortName)) continue
    if (/flare|signal|new year|blank|event|toy/i.test(name)) continue

    const damage = props.damage
    const penetrationPower = props.penetrationPower
    const armorDamage = props.armorDamage
    if (
      !item.iconLink ||
      typeof damage !== 'number' ||
      !Number.isFinite(damage) ||
      typeof penetrationPower !== 'number' ||
      !Number.isFinite(penetrationPower) ||
      typeof armorDamage !== 'number' ||
      !Number.isFinite(armorDamage)
    ) {
      continue
    }

    const caliber = formatCaliber(props.caliber)
    const entry = {
      id: item.id,
      name,
      nameRu: resolveRuText(tRu, item.name, name),
      shortName,
      shortNameRu: resolveRuText(tRu, item.shortName, shortName),
      iconLink: item.iconLink,
      caliber,
      categoryRu: formatCaliberRu(caliber),
      damage: Math.round(damage),
      penetrationPower: Math.round(penetrationPower),
      armorDamage: Math.round(armorDamage),
      tracer: Boolean(props.tracer),
      _offers: item.lastOfferCount ?? 0,
      _score:
        (item.lastOfferCount ?? 0) * 2 +
        Math.min(penetrationPower, 70) +
        (ammoType === 'bullet' ? 5 : 0),
    }

    if (!byCaliber.has(caliber)) byCaliber.set(caliber, [])
    byCaliber.get(caliber).push(entry)
  }

  // Sort rounds within each caliber by recognizability/utility, keeping a spread of pen tiers
  for (const list of byCaliber.values()) {
    list.sort((a, b) => b._score - a._score || a.name.localeCompare(b.name))
  }

  const calibers = [...byCaliber.keys()].sort((a, b) => {
    const lenDiff = byCaliber.get(b).length - byCaliber.get(a).length
    return lenDiff !== 0 ? lenDiff : a.localeCompare(b)
  })

  // Round-robin across every caliber so all calibers get representation up to ~120 rounds
  const picked = []
  const indices = new Map()
  let progressed = true
  while (picked.length < TARGET_COUNTS.ammo && progressed) {
    progressed = false
    for (const cal of calibers) {
      if (picked.length >= TARGET_COUNTS.ammo) break
      const list = byCaliber.get(cal)
      const idx = indices.get(cal) ?? 0
      if (idx >= list.length) continue
      const { _offers, _score, ...clean } = list[idx]
      picked.push(clean)
      indices.set(cal, idx + 1)
      progressed = true
    }
  }

  picked.sort(
    (a, b) =>
      a.caliber.localeCompare(b.caliber) ||
      b.penetrationPower - a.penetrationPower ||
      a.name.localeCompare(b.name)
  )
  return picked
}

async function writeDataset(filename, data) {
  const filePath = path.join(OUT_DIR, filename)
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  const bytes = Buffer.byteLength(JSON.stringify(data))
  console.log(`  -> wrote src/data/${filename} (${data.length} entries, ${(bytes / 1024).toFixed(1)} KB compact)`)
}

function summarizeBy(list, key) {
  const counts = {}
  for (const item of list) {
    counts[item[key]] = (counts[item[key]] ?? 0) + 1
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ')
}

async function main() {
  const itemsUrl = `${API_BASE}/${GAME_MODE}/items`
  const localeUrl = `${API_BASE}/${GAME_MODE}/items_${LOCALE}`
  const localeRuUrl = `${API_BASE}/${GAME_MODE}/items_ru`
  const tradersUrl = `${API_BASE}/${GAME_MODE}/traders`
  const tradersLocaleUrl = `${API_BASE}/${GAME_MODE}/traders_${LOCALE}`
  const tradersLocaleRuUrl = `${API_BASE}/${GAME_MODE}/traders_ru`
  const tasksUrl = `${API_BASE}/${GAME_MODE}/tasks`
  const craftsUrl = `${API_BASE}/${GAME_MODE}/crafts`
  const bartersUrl = `${API_BASE}/${GAME_MODE}/barters`

  console.log(`Fetching Tarkov data from ${API_BASE}/${GAME_MODE}/* (${LOCALE} + ru)...`)
  const [
    itemsPayload,
    localePayload,
    localeRuPayload,
    tradersPayload,
    tradersLocalePayload,
    tradersLocaleRuPayload,
    tasksPayload,
    craftsPayload,
    bartersPayload,
  ] = await Promise.all([
    fetchJson(itemsUrl),
    fetchJson(localeUrl),
    fetchJson(localeRuUrl).catch(() => ({ data: {} })),
    fetchJson(tradersUrl),
    fetchJson(tradersLocaleUrl),
    fetchJson(tradersLocaleRuUrl).catch(() => ({ data: {} })),
    fetchJson(tasksUrl),
    fetchJson(craftsUrl),
    fetchJson(bartersUrl),
  ])

  const items = itemsPayload?.data?.items
  const itemCategories = itemsPayload?.data?.itemCategories
  const handbookCategories = itemsPayload?.data?.handbookCategories
  const dict = localePayload?.data
  const dictRu = localeRuPayload?.data ?? {}
  const traders = tradersPayload?.data ?? {}
  const tradersDict = tradersLocalePayload?.data ?? {}
  const tradersDictRu = tradersLocaleRuPayload?.data ?? {}

  if (!items || !itemCategories || !handbookCategories || !dict) {
    throw new Error('Unexpected response shape from json.tarkov.dev')
  }

  const t = makeTranslator(dict)
  const tRu = makeTranslator(dictRu)
  const translateTrader = makeTranslator(tradersDict)
  const translateTraderRu = makeTranslator(tradersDictRu)
  const usageSets = buildUsageSets(tasksPayload, craftsPayload, bartersPayload)

  const fleaItems = buildFleaItems(
    items,
    handbookCategories,
    t,
    tRu,
    traders,
    translateTrader,
    translateTraderRu,
    usageSets
  )
  const weapons = buildWeapons(
    items,
    itemCategories,
    t,
    tRu,
    traders,
    translateTrader,
    translateTraderRu
  )
  const ammo = buildAmmo(items, t, tRu)

  await mkdir(OUT_DIR, { recursive: true })
  await Promise.all([
    writeDataset('fleaItems.json', fleaItems),
    writeDataset('weapons.json', weapons),
    writeDataset('ammo.json', ammo),
  ])

  console.log('\nDataset summary:')
  console.log(`  fleaItems categories:  ${summarizeBy(fleaItems, 'category')}`)
  console.log(`  fleaItems bestTrader:  ${summarizeBy(fleaItems, 'bestTrader')}`)
  console.log(
    `  fleaItems flags:       quest=${fleaItems.filter((i) => i.isQuestItem).length}, firQuest=${fleaItems.filter((i) => i.isFirQuestItem).length}, craft=${fleaItems.filter((i) => i.isHideoutCraft).length}, barter=${fleaItems.filter((i) => i.isBarterItem).length}`
  )
  console.log(`  weapons categories:    ${summarizeBy(weapons, 'category')}`)
  console.log(`  weapons bestTrader:    ${summarizeBy(weapons, 'bestTrader')}`)
  console.log(`  ammo calibers (${new Set(ammo.map((a) => a.caliber)).size}): ${summarizeBy(ammo, 'caliber')}`)
}

main().catch((err) => {
  console.error('Failed to sync Tarkov data:', err)
  process.exit(1)
})
