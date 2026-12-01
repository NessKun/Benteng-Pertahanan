const GAME_CONFIG = (window.GAME_CONFIG = {
  COLS: 15,
  ROWS: 9,
  TILE_SIZE: 64,
  START_GOLD: 160,
  START_LIVES: 20,
  SELL_REFUND_RATE: 0.7,
  MAX_LEVEL: 3,

  // Path in grid coordinates (col, row)
  WAYPOINTS: [
    { col: 0, row: 1 },
    { col: 3, row: 1 },
    { col: 3, row: 6 },
    { col: 7, row: 6 },
    { col: 7, row: 2 },
    { col: 11, row: 2 },
    { col: 11, row: 7 },
    { col: 14, row: 7 }
  ],

  TOWERS: {
    archer: {
      id: 'archer',
      name: 'Penembak Jitu',
      icon: '🏹',
      color: '#38bdf8',
      cost: 50,
      range: 155,
      damage: 24,
      fireRate: 1.35, // shots per second
      projectileSpeed: 460,
      special: 'Tembakan Cepat',
      desc: 'Cepat & akurat untuk target tunggal.',
      upgradeCostBase: 55
    },
    cannon: {
      id: 'cannon',
      name: 'Meriam Berat',
      icon: '💣',
      color: '#f97316',
      cost: 90,
      range: 135,
      damage: 48,
      fireRate: 0.65,
      projectileSpeed: 300,
      splashRadius: 68,
      special: 'Ledakan Area',
      desc: 'Menghancurkan gerombolan musuh sekaligus.',
      upgradeCostBase: 85
    },
    frost: {
      id: 'frost',
      name: 'Menara Beku',
      icon: '❄️',
      color: '#67e8f9',
      cost: 75,
      range: 130,
      damage: 14,
      fireRate: 1.0,
      projectileSpeed: 380,
      slowFactor: 0.5,
      slowDuration: 2.2,
      splashRadius: 52,
      special: 'Perlambat 50%',
      desc: 'Memperlambat musuh di sekitar target.',
      upgradeCostBase: 70
    },
    tesla: {
      id: 'tesla',
      name: 'Menara Tesla',
      icon: '⚡',
      color: '#c084fc',
      cost: 130,
      range: 150,
      damage: 36,
      fireRate: 1.05,
      chainCount: 3,
      special: 'Petir Berantai',
      desc: 'Menyambar hingga 3 musuh sekaligus.',
      upgradeCostBase: 115
    }
  },

  ENEMIES: {
    grunt: {
      name: 'Prajurit',
      hp: 85,
      speed: 62,
      reward: 12,
      score: 15,
      radius: 13,
      color: '#ef4444',
      damage: 1
    },
    scout: {
      name: 'Pengintai',
      hp: 52,
      speed: 108,
      reward: 14,
      score: 20,
      radius: 11,
      color: '#facc15',
      damage: 1
    },
    tank: {
      name: 'Lapis Baja',
      hp: 260,
      speed: 40,
      reward: 26,
      score: 40,
      radius: 17,
      color: '#a855f7',
      damage: 2
    },
    boss: {
      name: 'Komandan Bos',
      hp: 980,
      speed: 34,
      reward: 100,
      score: 200,
      radius: 22,
      color: '#ec4899',
      damage: 5
    }
  },

  WAVES: [
    [{ type: 'grunt', count: 7, interval: 1.05 }],
    [{ type: 'grunt', count: 10, interval: 0.9 }, { type: 'scout', count: 4, interval: 0.7 }],
    [{ type: 'scout', count: 10, interval: 0.65 }, { type: 'grunt', count: 6, interval: 0.85 }],
    [{ type: 'grunt', count: 10, interval: 0.8 }, { type: 'tank', count: 3, interval: 1.5 }],
    [{ type: 'grunt', count: 8, interval: 0.75 }, { type: 'tank', count: 3, interval: 1.3 }, { type: 'boss', count: 1, interval: 2.0 }],
    [{ type: 'scout', count: 14, interval: 0.55 }, { type: 'tank', count: 5, interval: 1.2 }],
    [{ type: 'grunt', count: 14, interval: 0.6 }, { type: 'tank', count: 6, interval: 1.1 }, { type: 'scout', count: 8, interval: 0.5 }],
    [{ type: 'tank', count: 9, interval: 1.0 }, { type: 'scout', count: 12, interval: 0.45 }],
    [{ type: 'grunt', count: 18, interval: 0.5 }, { type: 'tank', count: 10, interval: 0.95 }],
    [{ type: 'tank', count: 8, interval: 0.9 }, { type: 'scout', count: 14, interval: 0.45 }, { type: 'boss', count: 2, interval: 3.2 }]
  ]
});
