import type { GameMode } from '../types/game'
import type { TetrisRankCode } from '../utils/backpackSolver'

export type Lang = 'en' | 'ru'

export interface Translations {
  brand: {
    homeAria: string
    raidLabel: (day: number, done: number, total: number) => string
    utcReset: string
    utcTooltip: (date: string) => string
  }
  playMode: {
    groupAria: string
    daily: string
    endless: string
    dailyBadge: (day: number) => string
    endlessBadge: (round: number) => string
    cleared: string
    completed: string
    navAria: string
  }
  stats: {
    streak: string
    max: string
    wins: string
  }
  toast: {
    copied: string
    copyFailed: string
  }
  search: {
    defaultPlaceholder: string
    empty: string
    weaponPlaceholder: string
    weaponAria: string
    ammoPlaceholder: string
    ammoAria: string
    zoomPlaceholder: string
    zoomAria: string
  }
  common: {
    triesLeft: string
    left: string
    clear: string
    submit: string
    guessHistory: string
    noGuessesYet: string
    legend: string
    exact: string
    close: string
    miss: string
    match: string
    higher: string
    lower: string
    yes: string
    no: string
    summary: string
    shareResult: string
    status: string
    nextMode: (label: string) => string
    nextUnfinished: (label: string) => string
  }
  modes: Record<
    GameMode,
    {
      label: string
      tabLabel: string
      pageTitle: string
      description: string
      nextEndlessLabel: string
      completedTooltip: (guessCount: number) => string
      finishedTooltip: string
    }
  >
  flea: {
    eyebrow: string
    category: string
    weight: string
    proximityKey: string
    winKey: string
    closeKey: string
    farKey: string
    priceAria: string
    submitGuess: string
    adjust: string
    invalidPrice: string
    direction: string
    proximity: string
    badgeWin: string
    badgeClose: string
    badgeFar: string
    revealLabel: string
    bestGuess: (pct: string) => string
    answerSubtext: (price: string, category: string) => string
  }
  weapon: {
    eyebrow: string
    heading: string
    emptyHint: string
    revealLabel: string
    hintSubtitle: string
    headers: readonly [string, string, string, string, string, string, string]
  }
  ammo: {
    eyebrow: string
    heading: string
    emptyHint: string
    revealLabel: string
    hintSubtitle: string
    tracer: string
    nonTracer: string
    headers: readonly [string, string, string, string, string, string]
  }
  zoom: {
    eyebrow: string
    heading: string
    zoomLabel: (pct: number) => string
    filtered: string
    clearState: string
    iconUnavailable: string
    revealLabel: string
    emptyHint: string
    weaponSource: string
    fleaSource: string
  }
  hint: {
    show: string
    hide: string
    locked: (wrong: number, max: number) => string
    title: string
    startsWith: string
  }
  tetris: {
    lootEyebrow: string
    lootEyebrowLocked: string
    lootTitle: string
    lootTitleLocked: string
    itemCount: (n: number) => string
    totalSlots: (n: number) => string
    allPackedActive: string
    allPackedLocked: string
    pricesHidden: string
    tapToReturn: string
    pressR: string
    selectedTag: string
    optTag: string
    bagEyebrow: string
    bagEyebrowOptimal: string
    bagTitle: string
    bagTitleOptimal: string
    slotsUnit: string
    rotateBtn: string
    returnBtn: string
    clearBtn: string
    extractBtn: string
    packOneMin: string
    yourHaul: string
    optimalHaul: string
    compareOptimal: string
    backToYourBag: string
    efficiencyLabel: string
    clearedThreshold: string
    belowThreshold: string
    optimalBagText: string
    leftOnTable: string
    solvedIn: (ms: number) => string
    rankPrefix: string
    answerLabel: string
    headlineBest: (eff: number) => string
    headlineWon: (eff: number) => string
    headlineLow: (eff: number) => string
    itemTooltipActive: (name: string, w: number, h: number, rotated: boolean) => string
    itemTooltipLocked: (name: string, price: string, w: number, h: number) => string
    bagTooltipLocked: (name: string, price: string, rps: string) => string
    removeAria: (name: string) => string
    ranks: Record<TetrisRankCode, { title: string; label: string }>
    shareSubtext: (eff: number, optPrice: string, used: number) => string
  }
  connections: {
    eyebrow: string
    title: string
    groupsCount: (solved: number) => string
    mistakesRemaining: string
    shuffle: string
    deselectAll: string
    submit: string
    oneAway: string
    alreadyGuessed: string
    oneAwayShort: string
    headlinePerfect: string
    headlineWon: (mistakes: number) => string
    headlineLost: string
    revealLabel: string
    mistakesUsed: (used: number, max: number) => string
    answerLabel: string
    answerName: (solved: number) => string
    answerSubtext: (used: number, max: number, date: string) => string
    scoreBadge: (used: number, max: number) => string
  }
  modal: {
    cleared: string
    failed: string
    endlessTag: string
    dailyTag: (day: number) => string
    guessesBadge: (score: string, max: number) => string
    answer: string
    endlessNote: string
    shareGrid: string
    nextReset: string
    utcSuffix: string
    closeAria: string
  }
  share: {
    brand: string
    endless: string
    streak: (n: number) => string
  }
  about: {
    sectionAria: string
    eyebrow: string
    title: string
    summary: string
    intro: string
    modesHeading: string
    modes: readonly { mode: GameMode; name: string; detail: string }[]
    faqHeading: string
    faqs: readonly { question: string; answer: string }[]
  }
  footer: {
    dataFrom: string
    disclaimer: string
  }
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  en: {
    brand: {
      homeAria: 'DailyRaid home',
      raidLabel: (day, done, total) => `Raid #${day} · ${done}/${total} Done`,
      utcReset: 'UTC Reset',
      utcTooltip: (date) => `Resets at 00:00 UTC (${date})`,
    },
    playMode: {
      groupAria: 'Play mode',
      daily: 'Daily',
      endless: 'Endless',
      dailyBadge: (day) => `Daily #${day}`,
      endlessBadge: (round) => `Endless · Round ${round}`,
      cleared: 'Cleared',
      completed: 'Completed',
      navAria: 'Game modes',
    },
    stats: {
      streak: 'Streak',
      max: 'Max',
      wins: 'Wins',
    },
    toast: {
      copied: 'Copied',
      copyFailed: 'Copy failed',
    },
    search: {
      defaultPlaceholder: 'Search by name or short name...',
      empty: 'No matching items',
      weaponPlaceholder: 'Type a weapon name (M4A1, AK-74N, MP7)...',
      weaponAria: 'Search weapons',
      ammoPlaceholder: 'Type an ammo round (M855A1, BP, M61, Flechette)...',
      ammoAria: 'Search ammo rounds',
      zoomPlaceholder: 'Search items or weapons...',
      zoomAria: 'Search items and weapons',
    },
    common: {
      triesLeft: 'Tries Left',
      left: 'Left',
      clear: 'Clear',
      submit: 'Submit',
      guessHistory: 'Guess History',
      noGuessesYet: 'No guesses yet',
      legend: 'Legend:',
      exact: 'Exact',
      close: 'Close',
      miss: 'Miss',
      match: 'Match',
      higher: 'HIGHER',
      lower: 'LOWER',
      yes: 'Yes',
      no: 'No',
      summary: 'Summary',
      shareResult: 'Share Result',
      status: 'Status',
      nextMode: (label) => `Next: ${label}`,
      nextUnfinished: (label) => `Next Unfinished: ${label}`,
    },
    modes: {
      flea: {
        label: 'Flea Price',
        tabLabel: 'Flea Price',
        pageTitle: 'Flea Price | DailyRaid - Tarkov Daily Game',
        description: 'Guess the 24h average Flea price (RUB) in 6 tries.',
        nextEndlessLabel: 'Next Random Item',
        completedTooltip: (n) => `Completed today (${n} guesses)`,
        finishedTooltip: 'Finished for today',
      },
      weapon: {
        label: 'Weapon',
        tabLabel: 'Weapon',
        pageTitle: 'Weapon Quiz | DailyRaid - Tarkov Daily Game',
        description: 'Guess the weapon from category, caliber, RPM, ergo, weight, and slot size.',
        nextEndlessLabel: 'Next Random Weapon',
        completedTooltip: (n) => `Completed today (${n} guesses)`,
        finishedTooltip: 'Finished for today',
      },
      ammo: {
        label: 'Ammo',
        tabLabel: 'Ammo',
        pageTitle: 'Ammo Quiz | DailyRaid - Tarkov Daily Game',
        description: 'Guess the round from caliber, damage, pen, armor damage, and tracer.',
        nextEndlessLabel: 'Next Random Round',
        completedTooltip: (n) => `Completed today (${n} guesses)`,
        finishedTooltip: 'Finished for today',
      },
      zoomed: {
        label: 'Zoomed Icon',
        tabLabel: 'Zoomed Icon',
        pageTitle: 'Zoomed Icon | DailyRaid - Tarkov Daily Game',
        description: 'Guess the item from a zoomed icon. Pulls back after each miss.',
        nextEndlessLabel: 'Next Random Icon',
        completedTooltip: (n) => `Completed today (${n} guesses)`,
        finishedTooltip: 'Finished for today',
      },
      tetris: {
        label: 'Loot Bag',
        tabLabel: 'Loot Bag',
        pageTitle: 'Loot Bag | DailyRaid - Tarkov Daily Game',
        description: 'Pack a 5x4 bag for max rouble value. Prices reveal on extract.',
        nextEndlessLabel: 'Next Random Bag',
        completedTooltip: () => 'Extracted today',
        finishedTooltip: 'Finished for today',
      },
      connections: {
        label: 'Intel Grid',
        tabLabel: 'Connections',
        pageTitle: 'Connections | DailyRaid - Tarkov Daily Game',
        description: 'Sort 16 items into 4 groups of 4. Four mistakes allowed.',
        nextEndlessLabel: 'Next Random Grid',
        completedTooltip: () => 'Solved today',
        finishedTooltip: 'Finished for today',
      },
    },
    flea: {
      eyebrow: '24h Avg Flea Price',
      category: 'Category',
      weight: 'Weight',
      proximityKey: 'Range:',
      winKey: 'WIN <=5%',
      closeKey: 'Close <=20%',
      farKey: 'Far >20%',
      priceAria: 'Guess item price in roubles',
      submitGuess: 'Submit Guess',
      adjust: 'Adjust',
      invalidPrice: 'Enter a valid price in roubles (min 1).',
      direction: 'Direction',
      proximity: 'Proximity',
      badgeWin: 'WIN',
      badgeClose: 'Close',
      badgeFar: 'Far',
      revealLabel: 'Exact 24h Avg Price',
      bestGuess: (pct) => `Best guess: ${pct}% off`,
      answerSubtext: (price, category) => `₽${price} · ${category}`,
    },
    weapon: {
      eyebrow: 'Close range: ±15%',
      heading: 'Guess the weapon',
      emptyHint: 'Pick a weapon above to compare stats.',
      revealLabel: 'Target Weapon',
      hintSubtitle: 'Silhouette of the default factory weapon.',
      headers: ['Weapon', 'Category', 'Caliber', 'Fire Rate', 'Ergo', 'Weight', 'Slot Size'],
    },
    ammo: {
      eyebrow: 'Close range: ±15%',
      heading: 'Guess the ammo',
      emptyHint: 'Pick a round above to compare stats.',
      revealLabel: 'Target Cartridge',
      hintSubtitle: 'Cartridge silhouette and first letter of short name.',
      tracer: 'Tracer',
      nonTracer: 'Non-Tracer',
      headers: ['Round', 'Caliber', 'Damage', 'Penetration', 'Armor Dmg %', 'Tracer'],
    },
    zoom: {
      eyebrow: 'Flea items and weapons',
      heading: 'Guess the item',
      zoomLabel: (pct) => `${pct}% Zoom`,
      filtered: 'Filtered',
      clearState: 'Clear',
      iconUnavailable: 'Icon unavailable',
      revealLabel: 'Target Item',
      emptyHint: 'No guesses yet. Zoom pulls back after each miss; filters turn off on guess 4.',
      weaponSource: 'Weapon',
      fleaSource: 'Flea Item',
    },
    hint: {
      show: 'Show Hint',
      hide: 'Hide Hint',
      locked: (w, m) => `Hint (${w}/${m})`,
      title: 'Hint',
      startsWith: 'Short name starts with',
    },
    tetris: {
      lootEyebrow: 'Click or drag',
      lootEyebrowLocked: 'Unpacked',
      lootTitle: 'Dead PMC Loot',
      lootTitleLocked: 'Left Behind',
      itemCount: (n) => `${n} ${n === 1 ? 'Item' : 'Items'}`,
      totalSlots: (n) => `${n} Slots Total`,
      allPackedActive: 'All items packed. Click an item in the bag to return it.',
      allPackedLocked: 'Every item was packed.',
      pricesHidden: 'Prices stay hidden until you extract.',
      tapToReturn: 'Tap here to return item to loot',
      pressR: 'Press R to rotate',
      selectedTag: 'Selected',
      optTag: 'OPT',
      bagEyebrow: '5x4 Grid',
      bagEyebrowOptimal: 'Solver Solution',
      bagTitle: 'Your Backpack',
      bagTitleOptimal: 'Optimal Bag',
      slotsUnit: 'slots',
      rotateBtn: 'Rotate (R)',
      returnBtn: 'Return',
      clearBtn: 'Clear',
      extractBtn: 'Extract',
      packOneMin: 'Pack at least 1 item',
      yourHaul: 'Your Haul',
      optimalHaul: 'Optimal Haul',
      compareOptimal: 'Compare with Optimal Bag',
      backToYourBag: 'Back to Your Bag',
      efficiencyLabel: 'Efficiency',
      clearedThreshold: 'Cleared >=70%',
      belowThreshold: 'Below 70%',
      optimalBagText: 'Optimal bag',
      leftOnTable: 'Left behind:',
      solvedIn: (ms) => `Optimal solved in ${ms}ms`,
      rankPrefix: 'Rank',
      answerLabel: 'Extracted Haul',
      headlineBest: (eff) => `Best haul (${eff}%)`,
      headlineWon: (eff) => `Extracted at ${eff}%`,
      headlineLow: (eff) => `Low haul (${eff}%)`,
      itemTooltipActive: (name, w, h, rot) =>
        `${name} (${w}x${h}${rot ? ', rotated' : ''}) - click or drag`,
      itemTooltipLocked: (name, price, w, h) => `${name} - ₽${price} (${w}x${h})`,
      bagTooltipLocked: (name, price, rps) => `${name} - ₽${price} (₽${rps}/slot)`,
      removeAria: (name) => `Remove ${name} from backpack`,
      ranks: {
        S: { title: 'CHAD', label: 'S - CHAD' },
        A: { title: 'PMC', label: 'A - PMC' },
        B: { title: 'SCAV', label: 'B - SCAV' },
        C: { title: 'TIMMY', label: 'C - TIMMY' },
      },
      shareSubtext: (eff, optPrice, used) =>
        `${eff}% efficiency · Optimal ₽${optPrice} · ${used}/20 slots`,
    },
    connections: {
      eyebrow: 'Find 4 Groups of 4',
      title: 'Intel Grid',
      groupsCount: (n) => `${n}/4 Groups`,
      mistakesRemaining: 'Mistakes Remaining',
      shuffle: 'Shuffle',
      deselectAll: 'Deselect All',
      submit: 'Submit',
      oneAway: 'One away...',
      alreadyGuessed: 'Already guessed',
      oneAwayShort: '1 away',
      headlinePerfect: 'Solved, 0 mistakes',
      headlineWon: (m) => `Solved, ${m} ${m === 1 ? 'mistake' : 'mistakes'}`,
      headlineLost: 'Out of mistakes',
      revealLabel: 'Solved Groups',
      mistakesUsed: (used, max) => `${used}/${max} mistakes used`,
      answerLabel: 'Groups',
      answerName: (n) => `${n}/4 Groups Solved`,
      answerSubtext: (used, max, date) => `${used}/${max} mistakes · ${date}`,
      scoreBadge: (used, max) => `${used}/${max} Mistakes`,
    },
    modal: {
      cleared: 'Cleared',
      failed: 'Failed',
      endlessTag: 'Endless',
      dailyTag: (day) => `DailyRaid #${day}`,
      guessesBadge: (score, max) => `${score}/${max} Guesses`,
      answer: 'Answer',
      endlessNote: 'Endless round. Daily streaks are unaffected.',
      shareGrid: 'Share Grid',
      nextReset: 'Next reset in',
      utcSuffix: 'UTC',
      closeAria: 'Close result modal',
    },
    share: {
      brand: 'DAILYRAID',
      endless: 'Endless',
      streak: (n) => `Streak: ${n}`,
    },
    about: {
      sectionAria: 'How to Play and About DailyRaid',
      eyebrow: 'Field Guide',
      title: 'How to Play & About DailyRaid',
      summary: '6 daily modes · UTC reset · EN/RU',
      intro:
        'DailyRaid is a free Escape from Tarkov daily game and Tarkovdle alternative built for quick browser raids. Test your economy knowledge in the Tarkov Flea Market price game, tackle the Tarkov weapon and ammo quiz, pack high-value loot in Tarkov Stash Tetris, or group 16 items in Tarkov Connections. Every puzzle resets at 00:00 UTC with saved local streaks and Endless mode for extra rounds.',
      modesHeading: 'Six Daily Game Modes',
      modes: [
        {
          mode: 'flea',
          name: 'Flea Price',
          detail:
            'In the Tarkov Flea Market price game, estimate the 24-hour average rouble price in 6 tries. Land within 5% to win or 20% for a close signal.',
        },
        {
          mode: 'weapon',
          name: 'Weapon Quiz',
          detail:
            'Match category, caliber, fire rate, ergonomics, weight, and slot size in 8 guesses. A silhouette hint unlocks after 4 misses.',
        },
        {
          mode: 'ammo',
          name: 'Ammo Quiz',
          detail:
            'Identify the cartridge in this Tarkov weapon and ammo quiz using caliber, damage, penetration, armor damage %, and tracer feedback.',
        },
        {
          mode: 'zoomed',
          name: 'Zoomed Icon',
          detail:
            'Spot the item or weapon from a cropped, filtered icon. Each miss zooms out (400% down to 100%), and filters turn off on guess 4.',
        },
        {
          mode: 'tetris',
          name: 'Loot Bag (Stash Tetris)',
          detail:
            'Pack a 5x4 backpack from 10 dead PMC items in Tarkov Stash Tetris. Press R to rotate while prices stay hidden, then extract at 70% or more of optimal value.',
        },
        {
          mode: 'connections',
          name: 'Intel Grid (Tarkov Connections)',
          detail:
            'Sort 16 Escape from Tarkov items into 4 hidden groups of 4 with up to 4 mistakes allowed in Tarkov Connections.',
        },
      ],
      faqHeading: 'Frequently Asked Questions',
      faqs: [
        {
          question: 'When do DailyRaid puzzles reset?',
          answer:
            'All six DailyRaid modes share a UTC daily seed and reset every day at 00:00 UTC. Streaks are saved locally in your browser, and Endless mode lets you play unlimited extra rounds anytime.',
        },
        {
          question: 'Where do live Flea Market prices come from?',
          answer:
            'DailyRaid fetches live 24-hour average Flea Market prices, weapon stats, ammo data, and item icons from tarkov.dev, with an automated daily data refresh.',
        },
        {
          question: 'How does Loot Bag Stash Tetris work?',
          answer:
            'You get a pile of 10 loot items and must pack a 5x4 backpack to maximize total rouble value while prices stay hidden until you extract. Rotate items with R, extract, and compare your haul against the optimal solver solution (70% or higher wins).',
        },
        {
          question: 'Does DailyRaid work on mobile and in Russian?',
          answer:
            'Yes. DailyRaid is responsive on mobile and desktop browsers and supports both English and Russian with instant EN/RU switching and localized Escape from Tarkov item names.',
        },
      ],
    },
    footer: {
      dataFrom: 'Data from',
      disclaimer: 'Fan-made, not affiliated with Battlestate Games.',
    },
  },
  ru: {
    brand: {
      homeAria: 'DailyRaid главная',
      raidLabel: (day, done, total) => `Рейд #${day} · ${done}/${total} готово`,
      utcReset: 'Сброс',
      utcTooltip: (date) => `Сброс в 00:00 UTC (${date})`,
    },
    playMode: {
      groupAria: 'Режим игры',
      daily: 'День',
      endless: 'Бесконечный',
      dailyBadge: (day) => `День #${day}`,
      endlessBadge: (round) => `Бесконечный · Раунд ${round}`,
      cleared: 'Пройдено',
      completed: 'Завершено',
      navAria: 'Режимы игры',
    },
    stats: {
      streak: 'Серия',
      max: 'Рекорд',
      wins: 'Победы',
    },
    toast: {
      copied: 'Скопировано',
      copyFailed: 'Не удалось скопировать',
    },
    search: {
      defaultPlaceholder: 'Поиск по названию...',
      empty: 'Ничего не найдено',
      weaponPlaceholder: 'Введите оружие (M4A1, АК-74Н, MP7)...',
      weaponAria: 'Поиск оружия',
      ammoPlaceholder: 'Введите патрон (M855A1, БП, M61, Флешетта)...',
      ammoAria: 'Поиск патронов',
      zoomPlaceholder: 'Поиск предмета или оружия...',
      zoomAria: 'Поиск предметов и оружия',
    },
    common: {
      triesLeft: 'Попыток',
      left: 'Ост.',
      clear: 'Сброс',
      submit: 'Проверить',
      guessHistory: 'История попыток',
      noGuessesYet: 'Попыток пока нет',
      legend: 'Цвета:',
      exact: 'Точно',
      close: 'Близко',
      miss: 'Мимо',
      match: 'Совп.',
      higher: 'ВЫШЕ',
      lower: 'НИЖЕ',
      yes: 'Да',
      no: 'Нет',
      summary: 'Итог',
      shareResult: 'Поделиться',
      status: 'Статус',
      nextMode: (label) => `Далее: ${label}`,
      nextUnfinished: (label) => `Следующий режим: ${label}`,
    },
    modes: {
      flea: {
        label: 'Барахолка',
        tabLabel: 'Барахолка',
        pageTitle: 'Барахолка | DailyRaid - Игра по Таркову',
        description: 'Угадайте среднюю цену на Барахолке за 24ч (RUB) за 6 попыток.',
        nextEndlessLabel: 'Другой предмет',
        completedTooltip: (n) => `Пройдено сегодня (${n} попыток)`,
        finishedTooltip: 'Завершено сегодня',
      },
      weapon: {
        label: 'Оружие',
        tabLabel: 'Оружие',
        pageTitle: 'Оружие | DailyRaid - Игра по Таркову',
        description: 'Угадайте ствол по классу, калибру, скорострельности, эргономике, весу и слотам.',
        nextEndlessLabel: 'Другое оружие',
        completedTooltip: (n) => `Пройдено сегодня (${n} попыток)`,
        finishedTooltip: 'Завершено сегодня',
      },
      ammo: {
        label: 'Патроны',
        tabLabel: 'Патроны',
        pageTitle: 'Патроны | DailyRaid - Игра по Таркову',
        description: 'Угадайте патрон по калибру, урону, пробитию, урону по броне и трассеру.',
        nextEndlessLabel: 'Другой патрон',
        completedTooltip: (n) => `Пройдено сегодня (${n} попыток)`,
        finishedTooltip: 'Завершено сегодня',
      },
      zoomed: {
        label: 'Иконка',
        tabLabel: 'Иконка',
        pageTitle: 'Иконка | DailyRaid - Игра по Таркову',
        description: 'Угадайте предмет по увеличенной иконке. Отдаляется после каждой ошибки.',
        nextEndlessLabel: 'Другая иконка',
        completedTooltip: (n) => `Пройдено сегодня (${n} попыток)`,
        finishedTooltip: 'Завершено сегодня',
      },
      tetris: {
        label: 'Рюкзак',
        tabLabel: 'Рюкзак',
        pageTitle: 'Рюкзак | DailyRaid - Игра по Таркову',
        description: 'Уложите лут в рюкзак 5x4 на максимум рублей. Цены откроются на выходе.',
        nextEndlessLabel: 'Другой рюкзак',
        completedTooltip: () => 'Выйдено сегодня',
        finishedTooltip: 'Завершено сегодня',
      },
      connections: {
        label: 'Связи',
        tabLabel: 'Связи',
        pageTitle: 'Связи | DailyRaid - Игра по Таркову',
        description: 'Разбейте 16 предметов на 4 группы по 4. До 4 ошибок.',
        nextEndlessLabel: 'Другая сетка',
        completedTooltip: () => 'Решено сегодня',
        finishedTooltip: 'Завершено сегодня',
      },
    },
    flea: {
      eyebrow: 'Средняя цена за 24ч',
      category: 'Категория',
      weight: 'Вес',
      proximityKey: 'Допуск:',
      winKey: 'ПОБЕДА <=5%',
      closeKey: 'Близко <=20%',
      farKey: 'Далеко >20%',
      priceAria: 'Введите цену в рублях',
      submitGuess: 'Проверить',
      adjust: 'Шаг',
      invalidPrice: 'Введите цену в рублях (мин. 1).',
      direction: 'Направление',
      proximity: 'Точность',
      badgeWin: 'ТОЧНО',
      badgeClose: 'Близко',
      badgeFar: 'Далеко',
      revealLabel: 'Цена за 24ч',
      bestGuess: (pct) => `Лучшая попытка: ±${pct}%`,
      answerSubtext: (price, category) => `₽${price} · ${category}`,
    },
    weapon: {
      eyebrow: 'Близко: ±15%',
      heading: 'Угадайте оружие',
      emptyHint: 'Выберите оружие выше, чтобы сравнить характеристики.',
      revealLabel: 'Загаданное оружие',
      hintSubtitle: 'Силуэт стоковой сборки.',
      headers: ['Оружие', 'Класс', 'Калибр', 'Темп', 'Эрг.', 'Вес', 'Слоты'],
    },
    ammo: {
      eyebrow: 'Близко: ±15%',
      heading: 'Угадайте патрон',
      emptyHint: 'Выберите патрон выше, чтобы сравнить характеристики.',
      revealLabel: 'Загаданный патрон',
      hintSubtitle: 'Силуэт патрона и первая буква названия.',
      tracer: 'Трассер',
      nonTracer: 'Обычный',
      headers: ['Патрон', 'Калибр', 'Урон', 'Пробитие', 'Урон броне %', 'Трассер'],
    },
    zoom: {
      eyebrow: 'Предметы и оружие',
      heading: 'Угадайте предмет',
      zoomLabel: (pct) => `Зум ${pct}%`,
      filtered: 'Фильтр',
      clearState: 'Без фильтра',
      iconUnavailable: 'Иконка недоступна',
      revealLabel: 'Загаданный предмет',
      emptyHint: 'Попыток пока нет. После каждой ошибки зум отдаляется, на 4-й снимается фильтр.',
      weaponSource: 'Оружие',
      fleaSource: 'Предмет',
    },
    hint: {
      show: 'Показать подсказку',
      hide: 'Скрыть подсказку',
      locked: (w, m) => `Подсказка (${w}/${m})`,
      title: 'Подсказка',
      startsWith: 'Короткое название начинается на',
    },
    tetris: {
      lootEyebrow: 'Клик или перетаскивание',
      lootEyebrowLocked: 'Не взято',
      lootTitle: 'Лут с ЧВК',
      lootTitleLocked: 'Осталось',
      itemCount: (n) => `${n} предм.`,
      totalSlots: (n) => `${n} слотов всего`,
      allPackedActive: 'Все предметы уложены. Нажмите на предмет в рюкзаке, чтобы вернуть.',
      allPackedLocked: 'Все предметы уложены.',
      pricesHidden: 'Цены скрыты до выхода.',
      tapToReturn: 'Нажмите сюда, чтобы вернуть предмет',
      pressR: 'R для поворота',
      selectedTag: 'Выбрано',
      optTag: 'ТОП',
      bagEyebrow: 'Сетка 5x4',
      bagEyebrowOptimal: 'Идеальная укладка',
      bagTitle: 'Ваш рюкзак',
      bagTitleOptimal: 'Идеальный рюкзак',
      slotsUnit: 'слот.',
      rotateBtn: 'Повернуть [R]',
      returnBtn: 'Вернуть',
      clearBtn: 'Очистить',
      extractBtn: 'Выход',
      packOneMin: 'Положите хотя бы 1 предмет',
      yourHaul: 'Ваш лут',
      optimalHaul: 'Идеал',
      compareOptimal: 'Сравнить с идеалом',
      backToYourBag: 'К своему рюкзаку',
      efficiencyLabel: 'Эффективность',
      clearedThreshold: 'Зачет >=70%',
      belowThreshold: 'Ниже 70%',
      optimalBagText: 'Идеальная укладка',
      leftOnTable: 'Потеряно:',
      solvedIn: (ms) => `Решено за ${ms}мс`,
      rankPrefix: 'Ранг',
      answerLabel: 'Вынесено',
      headlineBest: (eff) => `Топ-выход (${eff}%)`,
      headlineWon: (eff) => `Выход на ${eff}%`,
      headlineLow: (eff) => `Слабый лут (${eff}%)`,
      itemTooltipActive: (name, w, h, rot) =>
        `${name} (${w}x${h}${rot ? ', повернут' : ''}) - клик или перетащить`,
      itemTooltipLocked: (name, price, w, h) => `${name} - ₽${price} (${w}x${h})`,
      bagTooltipLocked: (name, price, rps) => `${name} - ₽${price} (₽${rps}/слот)`,
      removeAria: (name) => `Убрать ${name} из рюкзака`,
      ranks: {
        S: { title: 'ЧАД', label: 'S - ЧАД' },
        A: { title: 'ЧВК', label: 'A - ЧВК' },
        B: { title: 'Дикий', label: 'B - Дикий' },
        C: { title: 'Тимми', label: 'C - Тимми' },
      },
      shareSubtext: (eff, optPrice, used) =>
        `${eff}% · Идеал ₽${optPrice} · ${used}/20 слотов`,
    },
    connections: {
      eyebrow: '4 группы по 4',
      title: 'Связи',
      groupsCount: (n) => `${n}/4 групп`,
      mistakesRemaining: 'Осталось попыток',
      shuffle: 'Перемешать',
      deselectAll: 'Сбросить',
      submit: 'Проверить',
      oneAway: 'Почти...',
      alreadyGuessed: 'Уже было',
      oneAwayShort: 'Почти',
      headlinePerfect: 'Решено без ошибок',
      headlineWon: (m) => `Решено, ошибок: ${m}`,
      headlineLost: 'Попытки закончились',
      revealLabel: 'Собрано групп',
      mistakesUsed: (used, max) => `Ошибок: ${used}/${max}`,
      answerLabel: 'Группы',
      answerName: (n) => `Собрано ${n}/4 групп`,
      answerSubtext: (used, max, date) => `Ошибок: ${used}/${max} · ${date}`,
      scoreBadge: (used, max) => `Ошибок: ${used}/${max}`,
    },
    modal: {
      cleared: 'Пройдено',
      failed: 'Не пройдено',
      endlessTag: 'Бесконечный',
      dailyTag: (day) => `DailyRaid #${day}`,
      guessesBadge: (score, max) => `${score}/${max} попыток`,
      answer: 'Ответ',
      endlessNote: 'Бесконечный режим. Дневная серия не меняется.',
      shareGrid: 'Результат',
      nextReset: 'Сброс через',
      utcSuffix: 'UTC',
      closeAria: 'Закрыть окно итога',
    },
    share: {
      brand: 'DAILYRAID',
      endless: 'Бесконечный',
      streak: (n) => `Серия: ${n}`,
    },
    about: {
      sectionAria: 'Как играть и о проекте DailyRaid',
      eyebrow: 'Справка',
      title: 'Как играть и о проекте DailyRaid',
      summary: '6 режимов · сброс UTC · EN/RU',
      intro:
        'DailyRaid: бесплатная ежедневная игра по Таркову и удобная альтернатива Tarkovdle в браузере. Проверяйте цены в режиме Тарков барахолка, проходите викторины «угадай оружие Тарков» и патроны, укладывайте лут в режиме схрон тетрис (Рюкзак) и собирайте группы в Связях. Все задания обновляются в 00:00 UTC, серии сохраняются локально, а в бесконечном режиме можно играть без ограничений.',
      modesHeading: 'Шесть ежедневных режимов',
      modes: [
        {
          mode: 'flea',
          name: 'Тарков барахолка',
          detail:
            'Угадайте среднюю цену предмета на Барахолке за 24 часа в рублях за 6 попыток. Точность до 5% засчитывает победу, до 20% показывает подсказку «Близко».',
        },
        {
          mode: 'weapon',
          name: 'Угадай оружие Тарков',
          detail:
            'Сравните класс, калибр, скорострельность, эргономику, вес и размер в слотах за 8 попыток. После 4 промахов открывается подсказка с силуэтом.',
        },
        {
          mode: 'ammo',
          name: 'Патроны',
          detail:
            'Определите боеприпас по калибру, урону, пробитию, урону по броне и наличию трассера. После 4 ошибок доступен силуэт и первая буква названия.',
        },
        {
          mode: 'zoomed',
          name: 'Увеличенная иконка',
          detail:
            'Узнайте предмет или оружие по сильно увеличенному фрагменту иконки. После каждой ошибки зум отдаляется (с 400% до 100%), а на 4-й снимаются фильтры.',
        },
        {
          mode: 'tetris',
          name: 'Схрон тетрис (Рюкзак)',
          detail:
            'Уложите лут с ЧВК в рюкзак 5x4 на максимальную стоимость. Вращайте предметы клавишей R, цены скрыты до выхода. Для победы нужно не менее 70% от идеала.',
        },
        {
          mode: 'connections',
          name: 'Связи (Intel Grid)',
          detail:
            'Разделите 16 предметов из Escape from Tarkov на 4 скрытые группы по 4. Допускается до 4 ошибок.',
        },
      ],
      faqHeading: 'Частые вопросы',
      faqs: [
        {
          question: 'Когда обновляются ежедневные задания DailyRaid?',
          answer:
            'Все шесть режимов используют общий дневной сид UTC и обновляются каждый день в 00:00 UTC. Серии побед хранятся в браузере, а бесконечный режим доступен в любое время.',
        },
        {
          question: 'Откуда берутся актуальные цены на Барахолке?',
          answer:
            'Ежедневная игра по Таркову берет средние цены за 24 часа, характеристики оружия, данные патронов и иконки с tarkov.dev с автоматическим ежедневным обновлением.',
        },
        {
          question: 'Как работает режим схрон тетрис (Рюкзак)?',
          answer:
            'Вы получаете 10 предметов и должны уложить их в рюкзак 5x4 на максимум рублей, пока цены скрыты. Поворачивайте лут клавишей R, выходите и сравнивайте результат с идеальной укладкой (зачет от 70%).',
        },
        {
          question: 'Работает ли DailyRaid на телефоне и на русском языке?',
          answer:
            'Да. Интерфейс адаптирован под мобильные устройства и ПК, поддерживает переключение EN/RU и локализованные названия предметов из Escape from Tarkov.',
        },
      ],
    },
    footer: {
      dataFrom: 'Данные:',
      disclaimer: 'Фанатский проект, не связан с Battlestate Games.',
    },
  },
}
