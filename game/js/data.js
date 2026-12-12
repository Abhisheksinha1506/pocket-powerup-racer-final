'use strict';
const DATA = {
  "powerups": {
    "Nitro": {
      "color": "#39e07a",
      "desc": "speed boost above top speed; invulnerable"
    },
    "Barge": {
      "color": "#ff5533",
      "desc": "short-range AoE ring, knocks cars sideways"
    },
    "Shunt": {
      "color": "#ff2244",
      "desc": "homing projectile, flips target"
    },
    "Shock": {
      "color": "#3399ff",
      "desc": "dome AoE ahead of race leader, slows"
    },
    "Mine": {
      "color": "#ffaa22",
      "desc": "dropped hazard, explodes on contact"
    },
    "Bolt": {
      "color": "#aaddff",
      "desc": "straight-line projectile x3"
    },
    "Repair": {
      "color": "#55ff88",
      "desc": "restores 3 health bars"
    },
    "Shield": {
      "color": "#ffffff",
      "desc": "10s invulnerable, double mass"
    }
  },
  "classes": {
    "C": {
      "name": "Class C",
      "speed": 1.0,
      "health": 5,
      "mass": 1.0
    },
    "B": {
      "name": "Class B",
      "speed": 1.12,
      "health": 6,
      "mass": 1.1
    },
    "A": {
      "name": "Class A",
      "speed": 1.25,
      "health": 7,
      "mass": 1.2
    },
    "S": {
      "name": "Supercar",
      "speed": 1.4,
      "health": 8,
      "mass": 1.3
    }
  },
  "cars": [
    {
      "name": "Corvane M9 Tuned",
      "cls": "A",
      "color": "#3366cc"
    },
    {
      "name": "Corvane M9 Drift",
      "cls": "B",
      "color": "#cc3333"
    },
    {
      "name": "Tarn Orbit RS Race",
      "cls": "B",
      "color": "#44aa55"
    },
    {
      "name": "Bison Charger-8",
      "cls": "S",
      "color": "#ddaa22"
    },
    {
      "name": "Desire",
      "cls": "C",
      "color": "#aa44cc"
    },
    {
      "name": "Brawler",
      "cls": "B",
      "color": "#8888ff"
    },
    {
      "name": "Orchid",
      "cls": "B",
      "color": "#cc8833"
    },
    {
      "name": "WKL",
      "cls": "A",
      "color": "#55ff88"
    },
    {
      "name": "Stallion R",
      "cls": "C",
      "color": "#cc3333"
    },
    {
      "name": "Macerata",
      "cls": "A",
      "color": "#ddaa22"
    },
    {
      "name": "Velocista",
      "cls": "A",
      "color": "#8888ff"
    },
    {
      "name": "Reaper",
      "cls": "S",
      "color": "#222222"
    }
  ],
  "events": [
    {
      "name": "STORMDRAIN SURGE",
      "track": "LA River Stormdrain Surge",
      "diff": "Beginner",
      "laps": 2,
      "cars": 10,
      "goal": "Finish Race"
    },
    {
      "name": "NITRO INTRO",
      "track": "LA River Glendale Straights",
      "diff": "Very Easy",
      "laps": 2,
      "cars": 10,
      "goal": "Finish 2nd or better"
    },
    {
      "name": "KNOW YOUR WEAPONS",
      "track": "LA River Stormdrain Surge",
      "diff": "Very Easy",
      "laps": 2,
      "cars": 10,
      "goal": "Use 3 powerups"
    },
    {
      "name": "SHOCK TO THE SYSTEM",
      "track": "Barcelona Oval Speedway",
      "diff": "Very Easy",
      "laps": 2,
      "cars": 10,
      "goal": "Finish 3rd or better"
    },
    {
      "name": "CITY BREACH",
      "track": "Barcelona City Breach Wet",
      "diff": "Easy",
      "laps": 3,
      "cars": 12,
      "goal": "Finish top 3"
    },
    {
      "name": "BEACH BATTLE",
      "track": "Brighton Seafront Strip",
      "diff": "Medium",
      "laps": 3,
      "cars": 12,
      "goal": "Finish top 3"
    },
    {
      "name": "BEACHED",
      "track": "Brighton Seafront Strip",
      "diff": "Hard",
      "laps": 3,
      "cars": 12,
      "goal": "Win Race"
    },
    {
      "name": "DUMBO LONG",
      "track": "New York DUMBO Long",
      "diff": "Medium",
      "laps": 3,
      "cars": 12,
      "goal": "Win Race"
    },
    {
      "name": "SHUTOKO LONG",
      "track": "Tokyo Shutoko Long",
      "diff": "Hard",
      "laps": 3,
      "cars": 12,
      "goal": "Win Race"
    },
    {
      "name": "PACIFIC REACH",
      "track": "LA Docks Pacific Reach",
      "diff": "Hard",
      "laps": 3,
      "cars": 12,
      "goal": "Win Race"
    },
    {
      "name": "PROMENADE LOOP",
      "track": "Brighton Promenade Loop",
      "diff": "Hard",
      "laps": 3,
      "cars": 12,
      "goal": "Win Race"
    },
    {
      "name": "GRACIA LONG",
      "track": "Barcelona Gracia Long",
      "diff": "Very Hard",
      "laps": 3,
      "cars": 12,
      "goal": "Win Race"
    },
    {
      "name": "JUST DESERTS",
      "track": "Amboy Route 66",
      "diff": "Very Hard",
      "laps": 3,
      "cars": 12,
      "goal": "Earn 1000 Fans"
    },
    {
      "name": "CHALLENGE: GET FANS",
      "track": "Amboy Route 66",
      "diff": "Challenge",
      "laps": 2,
      "cars": 10,
      "goal": "Earn fans for medals"
    },
    {
      "name": "CHALLENGE: DRIFT KING",
      "track": "SF Russian Hill Cable Car Chase",
      "diff": "Challenge",
      "laps": 2,
      "cars": 10,
      "goal": "Drift for fans"
    },
    {
      "name": "CHALLENGE: NITRO OVERTAKE",
      "track": "Barcelona Oval Speedway",
      "diff": "Challenge",
      "laps": 2,
      "cars": 10,
      "goal": "Overtake with nitro"
    },
    {
      "name": "CHALLENGE: KNOCKOUT",
      "track": "Barcelona Gracia Short",
      "diff": "Challenge",
      "laps": 2,
      "cars": 12,
      "goal": "Knockout rivals"
    },
    {
      "name": "CHALLENGE: SHOCK STORM",
      "track": "LA River Stormdrain Surge",
      "diff": "Challenge",
      "laps": 2,
      "cars": 12,
      "goal": "Shock rivals"
    },
    {
      "name": "CHALLENGE: MINEFIELD",
      "track": "LA Docks Cargo Run",
      "diff": "Challenge",
      "laps": 2,
      "cars": 12,
      "goal": "Mine rivals"
    },
    {
      "name": "CHALLENGE: CLEAN RUN",
      "track": "Hackney Urban Belt",
      "diff": "Challenge",
      "laps": 2,
      "cars": 12,
      "goal": "Win without hits"
    },
    {
      "name": "CHALLENGE: SPEED DEMON",
      "track": "Tokyo Shutoko Short",
      "diff": "Challenge",
      "laps": 2,
      "cars": 10,
      "goal": "Set fastest lap"
    }
  ],
  "tracks": {
    "LA River Stormdrain Surge": [
      [
        61.99999999999994,
        734.0
      ],
      [
        61.99999999999994,
        294.0
      ],
      [
        282.0,
        161.99999999999997
      ],
      [
        568.0,
        117.99999999999997
      ],
      [
        810.0,
        206.0
      ],
      [
        898.0,
        426.0
      ],
      [
        744.0,
        580.0
      ],
      [
        480.0,
        646.0
      ],
      [
        216.0,
        624.0
      ],
      [
        39.99999999999994,
        580.0
      ]
    ],
    "LA River Glendale Straights": [
      [
        120,
        650
      ],
      [
        160,
        380
      ],
      [
        340,
        240
      ],
      [
        620,
        220
      ],
      [
        820,
        360
      ],
      [
        840,
        560
      ],
      [
        600,
        660
      ],
      [
        300,
        680
      ],
      [
        140,
        640
      ]
    ],
    "Barcelona Oval Speedway": [
      [
        140,
        640
      ],
      [
        140,
        360
      ],
      [
        320,
        200
      ],
      [
        600,
        180
      ],
      [
        800,
        320
      ],
      [
        780,
        540
      ],
      [
        560,
        640
      ],
      [
        320,
        660
      ],
      [
        160,
        600
      ]
    ],
    "Barcelona City Breach Wet": [
      [
        120,
        620
      ],
      [
        200,
        300
      ],
      [
        420,
        160
      ],
      [
        680,
        220
      ],
      [
        820,
        420
      ],
      [
        700,
        600
      ],
      [
        460,
        660
      ],
      [
        240,
        580
      ],
      [
        140,
        540
      ]
    ],
    "Brighton Seafront Strip": [
      [
        160,
        620
      ],
      [
        140,
        340
      ],
      [
        360,
        200
      ],
      [
        640,
        180
      ],
      [
        820,
        340
      ],
      [
        780,
        560
      ],
      [
        560,
        660
      ],
      [
        320,
        640
      ],
      [
        200,
        600
      ]
    ],
    "New York DUMBO Long": [
      [
        30.0,
        685.0
      ],
      [
        130.0,
        285.0
      ],
      [
        405.0,
        110.0
      ],
      [
        730.0,
        185.0
      ],
      [
        905.0,
        435.0
      ],
      [
        755.0,
        660.0
      ],
      [
        455.0,
        735.0
      ],
      [
        180.0,
        635.0
      ],
      [
        55.0,
        585.0
      ]
    ],
    "Tokyo Shutoko Long": [
      [
        72.0,
        696.0
      ],
      [
        72.0,
        360.0
      ],
      [
        288.0,
        168.0
      ],
      [
        624.0,
        144.0
      ],
      [
        864.0,
        312.0
      ],
      [
        840.0,
        576.0
      ],
      [
        576.0,
        696.0
      ],
      [
        288.0,
        720.0
      ],
      [
        96.0,
        648.0
      ]
    ],
    "LA Docks Pacific Reach": [
      [
        96.0,
        672.0
      ],
      [
        72.0,
        336.0
      ],
      [
        336.0,
        168.0
      ],
      [
        672.0,
        144.0
      ],
      [
        888.0,
        336.0
      ],
      [
        840.0,
        600.0
      ],
      [
        576.0,
        720.0
      ],
      [
        288.0,
        696.0
      ],
      [
        144.0,
        648.0
      ]
    ],
    "Brighton Promenade Loop": [
      [
        200,
        600
      ],
      [
        320,
        640
      ],
      [
        560,
        660
      ],
      [
        780,
        560
      ],
      [
        820,
        340
      ],
      [
        640,
        180
      ],
      [
        360,
        200
      ],
      [
        140,
        340
      ],
      [
        160,
        620
      ]
    ],
    "Barcelona Gracia Long": [
      [
        66.00000000000006,
        659.0
      ],
      [
        158.0,
        291.0
      ],
      [
        411.0,
        130.00000000000003
      ],
      [
        710.0,
        199.0
      ],
      [
        871.0,
        429.0
      ],
      [
        733.0,
        636.0
      ],
      [
        457.0,
        705.0
      ],
      [
        204.0,
        613.0
      ],
      [
        89.00000000000006,
        567.0
      ]
    ],
    "Amboy Route 66": [
      [
        120,
        660
      ],
      [
        120,
        420
      ],
      [
        300,
        240
      ],
      [
        560,
        200
      ],
      [
        780,
        320
      ],
      [
        860,
        520
      ],
      [
        640,
        660
      ],
      [
        360,
        680
      ],
      [
        180,
        640
      ]
    ],
    "SF Russian Hill Cable Car Chase": [
      [
        840,
        650
      ],
      [
        800,
        380
      ],
      [
        620,
        240
      ],
      [
        340,
        220
      ],
      [
        140,
        360
      ],
      [
        120,
        560
      ],
      [
        360,
        660
      ],
      [
        660,
        680
      ],
      [
        820,
        640
      ]
    ],
    "Amboy Badlands Traverse": [
      [
        66.00000000000006,
        705.0
      ],
      [
        66.00000000000006,
        429.0
      ],
      [
        273.0,
        222.0
      ],
      [
        572.0,
        176.0
      ],
      [
        825.0,
        314.0
      ],
      [
        917.0,
        544.0
      ],
      [
        664.0,
        705.0
      ],
      [
        342.0,
        728.0
      ],
      [
        135.0,
        682.0
      ]
    ],
    "LA Docks Cargo Run": [
      [
        160,
        620
      ],
      [
        140,
        340
      ],
      [
        360,
        200
      ],
      [
        640,
        180
      ],
      [
        820,
        340
      ],
      [
        780,
        560
      ],
      [
        560,
        660
      ],
      [
        320,
        640
      ],
      [
        200,
        600
      ]
    ],
    "Barcelona Gracia Short": [
      [
        174.0,
        581.0
      ],
      [
        242.0,
        309.0
      ],
      [
        429.0,
        190.0
      ],
      [
        650.0,
        241.0
      ],
      [
        769.0,
        411.0
      ],
      [
        667.0,
        564.0
      ],
      [
        463.0,
        615.0
      ],
      [
        276.0,
        547.0
      ],
      [
        191.0,
        513.0
      ]
    ],
    "Tokyo Shutoko Short": [
      [
        191.0,
        598.0
      ],
      [
        191.0,
        360.0
      ],
      [
        344.0,
        224.0
      ],
      [
        582.0,
        207.0
      ],
      [
        752.0,
        326.0
      ],
      [
        735.0,
        513.0
      ],
      [
        548.0,
        598.0
      ],
      [
        344.0,
        615.0
      ],
      [
        208.0,
        564.0
      ]
    ],
    "Hackney Urban Belt": [
      [
        100,
        700
      ],
      [
        100,
        300
      ],
      [
        300,
        180
      ],
      [
        560,
        140
      ],
      [
        780,
        220
      ],
      [
        860,
        420
      ],
      [
        720,
        560
      ],
      [
        480,
        620
      ],
      [
        240,
        600
      ],
      [
        80,
        560
      ]
    ]
  },
  "physics": {
    "accel": 60,
    "brake": 140,
    "maxSpeed": 190,
    "reverse": 60,
    "turnRate": 2.6,
    "grip": 6.0,
    "offroadMul": 0.45,
    "nitroMul": 1.8,
    "nitroTime": 1.6,
    "shieldTime": 10,
    "mineLife": 12,
    "shuntLife": 8,
    "bargeRange": 46
  },
  "fans": {
    "hit": 6,
    "shunt": 6,
    "shock": 5,
    "nitroOvertake": 8,
    "finishBase": 50,
    "winBonus": 200,
    "goalBonus": 300
  },
  "lapsDefault": 2
};
if (typeof module !== 'undefined') module.exports = DATA;
