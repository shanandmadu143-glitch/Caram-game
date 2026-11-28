export const AVATARS = {
  pirate: { emoji: "🏴‍☠️", label: "Pirate Queen" },
  ace: { emoji: "🔥", label: "Striker Ace" },
  lord: { emoji: "👑", label: "Carrom Lord" },
  ninja: { emoji: "🥷", label: "Shadow Pro" },
  tiger: { emoji: "🐯", label: "Ceylon Tiger" },
  trophy: { emoji: "🏆", label: "Champion" }
};

export const FRAMES = {
  gold: { name: "Royal Gold", border: "from-amber-300 via-yellow-500 to-amber-700" },
  mythic: { name: "Inferno Mythic", border: "from-rose-500 via-amber-400 to-purple-700" },
  emerald: { name: "Jade Master", border: "from-emerald-300 via-teal-500 to-emerald-900" },
  cyber: { name: "Neon Lord", border: "from-cyan-300 via-blue-500 to-indigo-800" }
};

export const COUNTRIES = {
  LK: { flag: "🇱🇰", name: "Sri Lanka" },
  IN: { flag: "🇮🇳", name: "India" },
  AE: { flag: "🇦🇪", name: "UAE" },
  GB: { flag: "🇬🇧", name: "United Kingdom" },
  US: { flag: "🇺🇸", name: "USA" },
  PK: { flag: "🇵🇰", name: "Pakistan" },
  BD: { flag: "🇧🇩", name: "Bangladesh" }
};

export const STRIKERS = [
  { id: "redline", name: "Redline", rarity: "LEGENDARY", force: 8, aim: 9, time: 8, color: "#ef4444", ring: "#f59e0b", price: 0 },
  { id: "astro", name: "Astro", rarity: "MYTHIC", force: 9, aim: 9, time: 9, color: "#8b5cf6", ring: "#fb923c", price: 15000 },
  { id: "glacier", name: "Glacier", rarity: "EPIC", force: 7, aim: 8, time: 7, color: "#06b6d4", ring: "#e0f2fe", price: 5000 },
  { id: "viper", name: "Viper", rarity: "RARE", force: 6, aim: 7, time: 6, color: "#22c55e", ring: "#fef08a", price: 1500 }
];

export const PUCKS_CATALOG = [
  { id: "candy", name: "Candy", rarity: "EPIC", p1Primary: "#0ea5e9", p1Stripe: "#facc15", p2Primary: "#1e293b", p2Stripe: "#475569", price: 0 },
  { id: "indigo", name: "Indigo", rarity: "RARE", p1Primary: "#2563eb", p1Stripe: "#93c5fd", p2Primary: "#111827", p2Stripe: "#6b7280", price: 4000 },
  { id: "ruby", name: "Crimson Royal", rarity: "LEGENDARY", p1Primary: "#e11d48", p1Stripe: "#fde047", p2Primary: "#18181b", p2Stripe: "#a1a1aa", price: 12000 }
];

export const STAGES = [
  { id: "paris", name: "PARIS", sub: "Stage", icon: "🏛️", gradient: "from-amber-500 via-orange-600 to-amber-900", bannerBg: "from-sky-500 to-blue-800", entry: 200, reward: 400, xp: 30, piecesDisc: 6, piecesCarrom: 9 },
  { id: "delhi", name: "DELHI", sub: "Lounge", icon: "🪷", gradient: "from-fuchsia-600 via-purple-700 to-purple-950", bannerBg: "from-teal-400 to-emerald-700", entry: 500, reward: 1000, xp: 30, piecesDisc: 6, piecesCarrom: 9 },
  { id: "london", name: "LONDON", sub: "Palace", icon: "🏰", gradient: "from-blue-600 via-indigo-700 to-slate-950", bannerBg: "from-amber-400 to-red-700", entry: 2500, reward: 5000, xp: 45, piecesDisc: 9, piecesCarrom: 9 },
  { id: "dubai", name: "DUBAI", sub: "Arena", icon: "🌆", gradient: "from-emerald-600 via-teal-800 to-stone-950", bannerBg: "from-yellow-300 to-amber-600", entry: 10000, reward: 20000, xp: 60, piecesDisc: 9, piecesCarrom: 9 }
];

export const BOT_PROFILES = [
  {
    uid: "bot_ramesh",
    name: "Ramesh",
    playerId: "Ramesh_386887",
    country: "IN",
    avatar: "trophy",
    frame: "mythic",
    rank: "Lord",
    level: 34,
    xp: 7020,
    xpMax: 14165,
    striker: "astro",
    pucks: "indigo",
    totalWinnings: "6.1M",
    dailyStreak: 14,
    gamesWon: 812,
    gamesPlayed: 1320,
    winStreak: 5,
    bestStreak: 12,
    worldRank: "#214890",
    countryRank: "#41205",
    online: true,
    isBot: true
  },
  {
    uid: "bot_kusal",
    name: "Kusal Mendis",
    playerId: "Kusal_94112",
    country: "LK",
    avatar: "ace",
    frame: "gold",
    rank: "Guru",
    level: 27,
    xp: 8400,
    xpMax: 11200,
    striker: "redline",
    pucks: "candy",
    totalWinnings: "3.8M",
    dailyStreak: 9,
    gamesWon: 520,
    gamesPlayed: 890,
    winStreak: 3,
    bestStreak: 10,
    worldRank: "#512340",
    countryRank: "#8421",
    online: true,
    isBot: true
  },
  {
    uid: "bot_pranjit",
    name: "pranjit",
    playerId: "pranjit_77210",
    country: "IN",
    avatar: "ninja",
    frame: "emerald",
    rank: "Master",
    level: 31,
    xp: 6150,
    xpMax: 12800,
    striker: "glacier",
    pucks: "indigo",
    totalWinnings: "4.9M",
    dailyStreak: 6,
    gamesWon: 640,
    gamesPlayed: 1110,
    winStreak: 2,
    bestStreak: 8,
    worldRank: "#389100",
    countryRank: "#78120",
    online: true,
    isBot: true
  }
];

export function formatNumber(n) {
  return Math.floor(Number(n) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function formatShortCoins(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
}

export function formatDuration(sec) {
  if (sec <= 0) return "Ready!";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}

export const SCREENS = ["splash", "auth", "lobby", "stages", "game", "profile", "friends", "subpage"];

export function showScreen(name) {
  SCREENS.forEach((s) => {
    const el = document.getElementById(`screen-${s}`);
    if (el) el.classList.toggle("hidden", s !== name);
  });
}

export function openModal(html) {
  document.getElementById("modal-content").innerHTML = html;
  document.getElementById("modal-overlay").classList.remove("hidden");
}

export function closeModal() {
  document.getElementById("modal-overlay").classList.add("hidden");
}
