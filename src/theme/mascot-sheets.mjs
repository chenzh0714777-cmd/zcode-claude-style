/**
 * Sprite sheet tables from dsh-claude-style (src/features/mascot/sheets.ts).
 * Raw PNGs are un-repacked: cells are box[2] x box[3] with no gutter,
 * so columns are derived at runtime as image.naturalWidth / box[2].
 */
export const CRAB_FRAME_MS = 80;
export const CRAB_SHEETS = {
  "idle": {
    "frames": 24,
    "box": [
      24,
      20,
      24,
      16
    ],
    "still": 0,
    "order": [
      0,
      20,
      0
    ],
    "durs": [
      1600,
      160,
      160
    ]
  },
  "idle-look": {
    "frames": 31,
    "box": [
      24,
      20,
      24,
      16
    ],
    "still": 0,
    "order": [
      0,
      4,
      0,
      17,
      0
    ],
    "durs": [
      320,
      800,
      240,
      800,
      320
    ]
  },
  "idle-laptop": {
    "frames": 43,
    "box": [
      14,
      13,
      34,
      23
    ],
    "still": 0
  },
  "thinking": {
    "frames": 48,
    "box": [
      20,
      0,
      30,
      36
    ],
    "still": 24
  },
  "typing": {
    "frames": 6,
    "box": [
      15,
      22,
      28,
      14
    ],
    "still": 0
  },
  "conducting": {
    "frames": 24,
    "box": [
      20,
      12,
      29,
      24
    ],
    "still": 0
  },
  "error": {
    "frames": 24,
    "box": [
      23,
      11,
      26,
      25
    ],
    "still": 4
  },
  "happy": {
    "frames": 32,
    "box": [
      18,
      6,
      34,
      30
    ],
    "still": 3
  },
  "notification": {
    "frames": 16,
    "box": [
      24,
      8,
      24,
      28
    ],
    "still": 0
  },
  "sleeping": {
    "frames": 32,
    "box": [
      18,
      1,
      31,
      35
    ],
    "still": 0
  },
  "poke-left": {
    "frames": 10,
    "box": [
      24,
      20,
      27,
      16
    ],
    "still": 0
  },
  "poke-right": {
    "frames": 10,
    "box": [
      21,
      20,
      27,
      16
    ],
    "still": 0
  },
  "tickle": {
    "frames": 16,
    "box": [
      23,
      18,
      26,
      18
    ],
    "still": 0
  },
  "drag": {
    "frames": 8,
    "box": [
      23,
      12,
      26,
      22
    ],
    "still": 0
  },
  "waking": {
    "frames": 12,
    "box": [
      24,
      4,
      24,
      32
    ],
    "still": 11
  }
};

export const WHALE_GIRL_FRAME_MS = 100;
export const WHALE_GIRL_SHEETS = {
  "idle": {
    "frames": 21,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 21,
    "durs": [
      700,
      280,
      280,
      240,
      360,
      60,
      90,
      60,
      650,
      280,
      280,
      240,
      420,
      60,
      80,
      60,
      140,
      60,
      80,
      60,
      800
    ]
  },
  "thinking": {
    "frames": 17,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 17,
    "durs": [
      220,
      220,
      260,
      260,
      260,
      300,
      170,
      170,
      170,
      170,
      170,
      170,
      90,
      110,
      200,
      200,
      260
    ]
  },
  "typing": {
    "frames": 14,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 14,
    "durs": [
      150,
      170,
      150,
      170,
      150,
      170,
      210,
      150,
      170,
      150,
      170,
      150,
      170,
      210
    ]
  },
  "conducting": {
    "frames": 12,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 12,
    "durs": [
      150,
      150,
      150,
      150,
      150,
      150,
      150,
      150,
      150,
      150,
      150,
      150
    ]
  },
  "error": {
    "frames": 10,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 10,
    "durs": [
      90,
      80,
      80,
      80,
      90,
      200,
      200,
      160,
      200,
      300
    ]
  },
  "happy": {
    "frames": 11,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 11,
    "durs": [
      200,
      90,
      90,
      100,
      100,
      100,
      100,
      110,
      110,
      120,
      400
    ]
  },
  "notification": {
    "frames": 8,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 8,
    "durs": [
      110,
      110,
      110,
      110,
      110,
      110,
      110,
      110
    ]
  },
  "sleeping": {
    "frames": 6,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 6,
    "durs": [
      330,
      330,
      330,
      330,
      330,
      330
    ]
  },
  "poke-left": {
    "frames": 11,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 11,
    "durs": [
      300,
      110,
      90,
      90,
      200,
      140,
      140,
      240,
      200,
      200,
      400
    ]
  },
  "poke-right": {
    "frames": 11,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 11,
    "durs": [
      300,
      110,
      90,
      90,
      200,
      140,
      140,
      240,
      200,
      200,
      400
    ]
  },
  "tickle": {
    "frames": 14,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 14,
    "durs": [
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      200,
      400
    ]
  },
  "drag": {
    "frames": 10,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 10,
    "durs": [
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90,
      90
    ]
  },
  "waking": {
    "frames": 11,
    "box": [
      0,
      0,
      69,
      66
    ],
    "still": 0,
    "columns": 11,
    "durs": [
      420,
      110,
      120,
      100,
      100,
      110,
      200,
      70,
      80,
      70,
      500
    ]
  }
};

export const MASCOT_IDS = ["brand", "crab", "deepy", "whalegirl"];

export const MASCOT_LABELS = { brand: "跟随主题", crab: "Clawd", deepy: "Deepy", whalegirl: "鲸娘" };
