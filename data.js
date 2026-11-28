const GameData = {
  player: {
    name: "wasana",
    id: "shan_40910",
    rank: "Guru",
    level: 23,
    xp: 9289,
    maxXp: 10623,
    gems: 2639,
    coins: 2628279,
    club: "No Club",
    totalWinnings: "5.4M",
    dailyStreak: 7,
    gamesWon: 459,
    gamesPlayed: 784,
    winRate: 58,
    currentStreak: 7,
    bestStreak: 9,
    worldRank: "#674132",
    countryRank: "#11772",
    equippedStriker: "redline",
    equippedPuck: "candy",
    avatarSvg: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="%231e272e"/><circle cx="50" cy="54" r="26" fill="%23f5cd79"/><path d="M18 36 Q50 12 82 36 L75 44 Q50 28 25 44 Z" fill="%231e272e" stroke="%23f6b93b" stroke-width="3"/><circle cx="50" cy="27" r="5" fill="%23f6b93b"/><path d="M26 46 Q20 75 28 90 L38 85 Q32 65 34 48 Z" fill="%23c44569"/><path d="M74 46 Q80 75 72 90 L62 85 Q68 65 66 48 Z" fill="%23c44569"/><circle cx="41" cy="53" r="3" fill="%232d3436"/><circle cx="59" cy="53" r="3" fill="%232d3436"/><path d="M44 66 Q50 71 56 66" stroke="%23b33939" stroke-width="3" fill="none"/><path d="M76 48 L88 22 L92 25 L80 52 Z" fill="%23d2dae2"/></svg>`
  },

  arenas: [
    {
      id: "paris",
      name: "PARIS",
      subtitle: "Stage",
      theme: "from-[#d97724] via-[#a85214] to-[#6e3209]",
      border: "border-[#f6b93b]",
      badgeBg: "from-[#2758a8] to-[#132f63]",
      landmark: "🏛️",
      landmarkTitle: "Arc de Triomphe",
      prizeCoins: 400,
      entryFee: 200,
      cp: 30,
      rules: "6 pieces Disc Pool",
      puckCount: 6,
      opponent: { name: "Assamese Ace", level: 26 }
    },
    {
      id: "delhi",
      name: "DELHI",
      subtitle: "LOUNGE",
      theme: "from-[#9b27b0] via-[#6a1582] to-[#3f0952]",
      border: "border-[#e056fd]",
      badgeBg: "from-[#00a8ff] to-[#005a8d]",
      landmark: "🪷",
      landmarkTitle: "Lotus Temple",
      prizeCoins: 1000,
      entryFee: 500,
      cp: 30,
      rules: "6 pieces Disc Pool",
      puckCount: 6,
      opponent: { name: "Kusal Mendis", level: 29 }
    },
    {
      id: "london",
      name: "LONDON",
      subtitle: "PARK",
      theme: "from-[#1e62b5] via-[#134282] to-[#09234a]",
      border: "border-[#70a1ff]",
      badgeBg: "from-[#c23616] to-[#711806]",
      landmark: "🌉",
      landmarkTitle: "Tower Bridge",
      prizeCoins: 5000,
      entryFee: 2500,
      cp: 30,
      rules: "9 pieces",
      puckCount: 9,
      opponent: { name: "Ramesh", level: 34 }
    }
  ],

  strikers: [
    { id: "redline", name: "Redline", rarity: "LEGENDARY", force: 8, aim: 9, time: 8, color1: "#ff4757", color2: "#ffa502", unlocked: true },
    { id: "astro", name: "Astro", rarity: "MYTHIC", force: 9, aim: 9, time: 9, color1: "#8c7ae6", color2: "#e84118", unlocked: true },
    { id: "vortex", name: "Vortex", rarity: "EPIC", force: 7, aim: 8, time: 7, color1: "#00a8ff", color2: "#0097e6", unlocked: true }
  ],

  pucks: [
    { id: "candy", name: "Candy", rarity: "EPIC", primary: "#1e90ff", stripe: "#ffd32a", unlocked: true },
    { id: "indigo", name: "Indigo", rarity: "RARE", primary: "#3742fa", stripe: "#70a1ff", unlocked: true }
  ],

  friends: [
    {
      name: "Ramesh",
      id: "Ramesh_386887",
      rank: "Lord",
      level: 34,
      xp: "7020/14165",
      striker: "Astro",
      strikerRarity: "MYTHIC",
      puck: "Indigo",
      puckRarity: "RARE",
      totalWinnings: "6.1M",
      dailyStreak: 14,
      online: true
    },
    {
      name: "pranjit",
      id: "pranjit_99210",
      rank: "Master",
      level: 31,
      xp: "5120/12000",
      striker: "Redline",
      strikerRarity: "LEGENDARY",
      puck: "Candy",
      puckRarity: "EPIC",
      totalWinnings: "3.8M",
      dailyStreak: 5,
      online: true
    },
    {
      name: "hari",
      id: "hari_77412",
      rank: "Legend",
      level: 39,
      xp: "11400/18000",
      striker: "Astro",
      strikerRarity: "MYTHIC",
      puck: "Indigo",
      puckRarity: "RARE",
      totalWinnings: "9.2M",
      dailyStreak: 21,
      online: false
    }
  ],

  chests: [
    { id: 0, type: "Wooden", time: "01h 30m", unlocked: false, color: "from-[#c58940] to-[#7a491d]" },
    { id: 1, type: "Silver", time: "08h 00m", unlocked: false, color: "from-[#dcdde1] to-[#7f8fa6]" },
    { id: 2, type: "Wooden", time: "01h 30m", unlocked: false, color: "from-[#c58940] to-[#7a491d]" },
    { id: 3, type: "Wooden", time: "01h 30m", unlocked: false, color: "from-[#c58940] to-[#7a491d]" }
  ]
};
