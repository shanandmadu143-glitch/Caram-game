const { useState, useEffect, useRef } = React;

const STRIKERS = [
  { id: "redline", name: "Redline", rarity: "LEGENDARY", color: "#ff3b1f", ring: "#ffae00", force: 9, aim: 9, time: 9 },
  { id: "astro", name: "Astro", rarity: "MYTHIC", color: "#7b2cbf", ring: "#ff9e00", force: 10, aim: 9, time: 10 },
  { id: "ivory", name: "Royal Ivory", rarity: "CLASSIC", color: "#f6e7c6", ring: "#d4881e", force: 7, aim: 7, time: 7 }
];

const PUCKS = [
  { id: "candy", name: "Candy", rarity: "EPIC", primary: "#1d8fe1", secondary: "#ffd000" },
  { id: "indigo", name: "Indigo", rarity: "RARE", primary: "#2563eb", secondary: "#60a5fa" }
];

const ARENAS = [
  {
    id: "paris",
    title: "PARIS",
    subtitle: "Stage",
    theme: "from-[#f59e0b] via-[#d97706] to-[#9a3412]",
    badgeGrad: "from-[#2563eb] to-[#1e3a8a]",
    rewardCoins: 400,
    rewardTokens: 30,
    rewardXp: 10,
    rewardGems: 10,
    entryFee: 200,
    rules: "6 pieces Disc Pool",
    monument: "arch"
  },
  {
    id: "delhi",
    title: "DELHI",
    subtitle: "LOUNGE",
    theme: "from-[#a855f7] via-[#7e22ce] to-[#4c1d95]",
    badgeGrad: "from-[#f97316] to-[#c2410c]",
    rewardCoins: 1000,
    rewardTokens: 30,
    rewardXp: 10,
    rewardGems: 10,
    entryFee: 500,
    rules: "6 pieces Disc Pool",
    monument: "lotus"
  },
  {
    id: "london",
    title: "LONDON",
    subtitle: "PARK",
    theme: "from-[#3b82f6] via-[#1d4ed8] to-[#172554]",
    badgeGrad: "from-[#dc2626] to-[#991b1b]",
    rewardCoins: 5000,
    rewardTokens: 30,
    rewardXp: 25,
    rewardGems: 20,
    entryFee: 2500,
    rules: "9 pieces Disc Pool",
    monument: "bridge"
  }
];

const FRIENDS_LIST = [
  {
    id: "ramesh",
    name: "Ramesh",
    handle: "Ramesh_386887",
    rank: "Lord",
    level: 34,
    xp: 7020,
    nextXp: 14165,
    country: "IN",
    striker: "Astro",
    strikerRarity: "MYTHIC",
    puck: "Indigo",
    puckRarity: "RARE",
    winnings: "6.1M",
    streak: 14,
    online: true
  },
  {
    id: "pranjit",
    name: "pranjit",
    handle: "pranjit_7721",
    rank: "Master",
    level: 31,
    xp: 4820,
    nextXp: 9500,
    country: "IN",
    striker: "Redline",
    strikerRarity: "LEGENDARY",
    puck: "Candy",
    puckRarity: "EPIC",
    winnings: "3.8M",
    streak: 5,
    online: true
  },
  {
    id: "hari",
    name: "hari",
    handle: "hari_90412",
    rank: "Grand",
    level: 39,
    xp: 11200,
    nextXp: 16000,
    country: "LK",
    striker: "Astro",
    strikerRarity: "MYTHIC",
    puck: "Indigo",
    puckRarity: "RARE",
    winnings: "9.2M",
    streak: 11,
    online: false
  }
];

const FALLBACK_DEFAULT_PLAYER = {
  username: "wasana",
  playerId: "shan_40910",
  rank: "Guru",
  country: "LK",
  coins: 2628279,
  gems: 2639,
  level: 23,
  xp: 9289,
  nextLevelXp: 10623,
  equippedStriker: "redline",
  equippedPuck: "candy",
  stats: {
    gamesWon: 459,
    gamesPlayed: 784,
    winStreak: 7,
    bestWinStreak: 9,
    totalWinnings: 5400000
  }
};

const DEFAULT_OPPONENT = { name: "Kusal Mendis", level: 28, country: "LK" };
const PLAYER_BASE_Y = 248;
const AI_BASE_Y = 92;

function formatSpaceNum(num) {
  return Math.max(0, Math.floor(Number(num) || 0))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function AvatarBadge({ level, size = "md", flag = "LK", onClick }) {
  const dim = size === "lg" ? "w-20 h-20" : size === "sm" ? "w-10 h-10" : "w-12 h-12";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative ${dim} rounded-xl border-2 border-[#f7be38] bg-gradient-to-br from-[#2b4c7e] via-[#172846] to-[#0c1424] shadow-lg flex items-center justify-center overflow-visible shrink-0`}
    >
      <div className="w-full h-full rounded-[9px] overflow-hidden flex items-center justify-center relative">
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <defs>
            <linearGradient id="pirateBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#pirateBg)" />
          <circle cx="32" cy="35" r="15" fill="#fbd3b0" />
          <path d="M12 24 Q32 8 52 24 L48 29 Q32 18 16 29 Z" fill="#1e293b" />
          <circle cx="32" cy="20" r="3.5" fill="#facc15" />
          <path d="M16 58 Q32 45 48 58 Z" fill="#991b1b" />
          <circle cx="27" cy="34" r="2" fill="#1e293b" />
          <circle cx="37" cy="34" r="2" fill="#1e293b" />
          <path d="M28 41 Q32 44 36 41" stroke="#7f1d1d" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
        <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/75 text-[9px] font-extrabold text-amber-300">
          {flag}
        </span>
      </div>
      {typeof level === "number" && (
        <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-gradient-to-b from-[#ffe259] to-[#d97706] border border-[#451a03] flex items-center justify-center shadow">
          <span className="font-arcade text-[11px] font-bold text-[#2b0905]">{level}</span>
        </div>
      )}
    </button>
  );
}

function TopHudBar({ player, onOpenProfile, onOpenShop, onLogout }) {
  return (
    <div className="wood-header px-2.5 py-1.5 flex items-center justify-between gap-1.5 z-30">
      <div className="flex items-center gap-1.5">
        <AvatarBadge level={player.level} flag={player.country} onClick={onOpenProfile} />
        <button
          type="button"
          onClick={onLogout}
          title="Log Out"
          className="w-8 h-8 rounded-full bg-gradient-to-b from-[#9c5a2c] to-[#562910] border border-[#2c1205] shadow flex items-center justify-center text-amber-100 hover:brightness-110 active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
            <path d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.5.5 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.26.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.5.5 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 15.6 12 3.6 3.6 0 0 1 12 15.6z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onOpenProfile}
          className="w-8 h-8 rounded-full bg-gradient-to-b from-[#9c5a2c] to-[#562910] border border-[#2c1205] shadow flex items-center justify-center text-amber-100 hover:brightness-110 active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
            <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
          </svg>
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="pill-counter rounded-full pl-1 pr-1.5 py-0.5 flex items-center gap-1">
          <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] border border-sky-200/60 flex items-center justify-center text-[10px] font-bold text-white shadow">
            ◆
          </span>
          <span className="font-arcade text-xs text-white font-bold tracking-tight">
            {formatSpaceNum(player.gems)}
          </span>
          <button
            type="button"
            onClick={onOpenShop}
            className="w-4 h-4 rounded-full bg-gradient-to-b from-[#86efac] to-[#16a34a] border border-[#052e16] text-[11px] font-extrabold text-[#052e16] leading-none flex items-center justify-center"
          >
            +
          </button>
        </div>

        <div className="pill-counter rounded-full pl-1 pr-1.5 py-0.5 flex items-center gap-1">
          <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#fde047] via-[#eab308] to-[#a16207] border border-amber-100/70 flex items-center justify-center text-[10px] font-black text-[#422006] shadow">
            ₡
          </span>
          <span className="font-arcade text-xs text-amber-200 font-bold tracking-tight">
            {formatSpaceNum(player.coins)}
          </span>
          <button
            type="button"
            onClick={onOpenShop}
            className="w-4 h-4 rounded-full bg-gradient-to-b from-[#86efac] to-[#16a34a] border border-[#052e16] text-[11px] font-extrabold text-[#052e16] leading-none flex items-center justify-center"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}

function SplashAndAuthScreen({ firebaseReady, authUser, onEnterLobby }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSplashDone(true);
    }, 2200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (firebaseReady && window.CarromFirebase && errorMsg.includes("Firebase SDK")) {
      setErrorMsg("");
    }
  }, [firebaseReady, errorMsg]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!firebaseReady || !window.CarromFirebase) {
      setErrorMsg("Firebase SDK load වෙමින් පවතී. තත්පර කිහිපයකින් නැවත උත්සාහ කරන්න.");
      return;
    }

    if (!username.trim() || password.length < 6) {
      setErrorMsg("Username සහ අවම අකුරු/ඉලක්කම් 6ක Password එකක් ඇතුළත් කරන්න.");
      return;
    }

    setLoading(true);
    try {
      const fb = window.CarromFirebase;
      const profile =
        mode === "signup"
          ? await fb.createNewProfile(username, password)
          : await fb.loginWithUsernamePassword(username, password);
      onEnterLobby(profile);
    } catch (err) {
      const code = err?.code || "";
      if (code === "auth/email-already-in-use") {
        setErrorMsg("මෙම Username එක දැනටමත් භාවිතයේ ඇත. Log In ටැබය භාවිත කරන්න.");
      } else if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
        setErrorMsg("Username හෝ Password වැරදියි.");
      } else if (code === "auth/weak-password") {
        setErrorMsg("Password එක අවම අකුරු 6ක්වත් තිබිය යුතුය.");
      } else {
        setErrorMsg(err?.message || "Firebase සම්බන්ධතාවයේ දෝෂයක් ඇති විය.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = () => {
    onEnterLobby({
      uid: authUser?.uid || null,
      ...(window.CarromFirebase?.DEFAULT_PLAYER_DATA || FALLBACK_DEFAULT_PLAYER)
    });
  };

  return (
    <div
      className="w-full h-full flex flex-col justify-between items-center px-5 py-6 relative"
      style={{
        background: "radial-gradient(circle at 50% 34%, #8c2418 0%, #59140c 55%, #330b06 100%)"
      }}
    >
      <div className="pt-2 flex flex-col items-center logo-glow">
        <div className="flex items-end -mb-3 z-10">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#3f3f46] via-[#18181b] to-[#09090b] border-2 border-zinc-400/50 shadow-lg -mr-3 flex items-center justify-center">
            <div className="w-4 h-4 rounded-full border border-zinc-500/50" />
          </div>
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#ffffff] via-[#f4f4f5] to-[#a1a1aa] border-2 border-amber-200 shadow-lg flex items-center justify-center">
            <div className="w-4 h-4 rounded-full border border-amber-500/50" />
          </div>
        </div>

        <div className="px-6 py-2 rounded-full bg-gradient-to-b from-[#4c1d95] via-[#3b0764] to-[#2e1065] border-[3px] border-[#fbbf24] shadow-[0_6px_0_#78350f,0_12px_24px_rgba(0,0,0,0.65)]">
          <span className="font-arcade text-3xl font-bold tracking-wide bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ea580c] bg-clip-text text-transparent drop-shadow">
            CARROM
          </span>
        </div>

        <span
          className="font-arcade italic text-2xl font-extrabold -mt-1 text-[#ef4444] text-stroke-dark tracking-wide"
          style={{ transform: "rotate(-5deg)" }}
        >
          Pool
        </span>
      </div>

      {!splashDone ? (
        <div className="flex flex-col items-center gap-3 my-auto">
          <div className="relative w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-white border-r-white/70 loader-spin" />
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#fde68a] via-[#f59e0b] to-[#b45309] border-2 border-[#fef3c7] shadow flex items-center justify-center">
              <div className="w-3.5 h-3.5 rounded-full border border-[#78350f]" />
            </div>
          </div>
          <p className="text-amber-100 font-bold text-sm tracking-wide">Connecting...</p>
        </div>
      ) : (
        <div className="w-full wood-panel rounded-2xl p-4 my-auto z-20">
          <div className="grid grid-cols-2 gap-1.5 bg-[#240e05] p-1 rounded-xl border border-[#7c3f1d] mb-3">
            <button
              type="button"
              onClick={() => { setMode("login"); setErrorMsg(""); }}
              className={`py-1.5 rounded-lg text-xs font-extrabold transition ${
                mode === "login"
                  ? "gold-glossy-btn text-[#2b0905]"
                  : "text-amber-200/80 hover:text-white"
              }`}
            >
              Log In (පරණ ගිණුම)
            </button>
            <button
              type="button"
              onClick={() => { setMode("signup"); setErrorMsg(""); }}
              className={`py-1.5 rounded-lg text-xs font-extrabold transition ${
                mode === "signup"
                  ? "gold-glossy-btn text-[#2b0905]"
                  : "text-amber-200/80 hover:text-white"
              }`}
            >
              New Profile (අලුත්)
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-bold text-amber-200 mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="උදා: wasana හෝ shan_40910"
                autoComplete="username"
                className="w-full px-3 py-2 rounded-xl bg-[#230d05] border border-[#9a5228] text-white text-xs font-semibold placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-amber-200 mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="අවම අකුරු 6ක්"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className="w-full px-3 py-2 rounded-xl bg-[#230d05] border border-[#9a5228] text-white text-xs font-semibold placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400"
              />
            </div>

            {errorMsg && (
              <div className="px-2.5 py-1.5 rounded-lg bg-red-950/90 border border-red-500/70 text-[11px] text-red-200 font-semibold">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl green-glossy-btn font-arcade text-sm font-bold text-white text-stroke-sm disabled:opacity-60"
            >
              {loading
                ? "Firebase සමඟ සම්බන්ධ වෙමින්..."
                : mode === "signup"
                  ? "Create Profile & Enter Lobby"
                  : "Log In & Enter Lobby"}
            </button>
          </form>

          <button
            type="button"
            onClick={handleQuickDemo}
            className="mt-2.5 w-full py-1.5 rounded-lg bg-black/35 hover:bg-black/50 border border-amber-400/30 text-[11px] font-bold text-amber-200"
          >
            Guest Demo ලෙස Lobby එකට යන්න (wasana • Lv.23)
          </button>
        </div>
      )}

      <div className="w-full flex flex-col items-center gap-2.5">
        <div className="w-full py-1.5 px-3 rounded-full bg-black/45 border border-white/10 text-center">
          <span className="text-[11px] font-semibold text-amber-100">
            Tip: Win exclusive rewards with Carrom Pass
          </span>
        </div>

        <div className="flex flex-col items-center leading-none">
          <span className="font-arcade text-xl font-extrabold tracking-wider text-white">
            MINICLIP
          </span>
          <span className="text-[9px] font-extrabold tracking-[0.2em] text-white/85 mt-0.5">
            ▶ PLAY GAMES
          </span>
        </div>
      </div>
    </div>
  );
}

function IsometricBoardIcon({ variant }) {
  return (
    <svg viewBox="0 0 80 62" className="w-16 h-12 drop-shadow-md shrink-0">
      <polygon points="10,24 44,6 72,22 38,42" fill="#85441c" stroke="#3b1906" strokeWidth="2.5" />
      <polygon points="15,24 44,10 66,22 38,37" fill="#e2b079" stroke="#5c2c0e" strokeWidth="1.5" />
      <polygon points="10,24 38,42 38,48 10,30" fill="#5c2b0e" />
      <polygon points="38,42 72,22 72,28 38,48" fill="#3f1c08" />
      {variant === "disc" && (
        <>
          <ellipse cx="34" cy="24" rx="7" ry="4.5" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
          <ellipse cx="48" cy="18" rx="7" ry="4.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
        </>
      )}
      {variant === "carrom" && (
        <>
          <ellipse cx="32" cy="25" rx="7" ry="4.5" fill="#eab308" stroke="#713f12" strokeWidth="1.5" />
          <ellipse cx="47" cy="17" rx="7" ry="4.5" fill="#a855f7" stroke="#4c1d95" strokeWidth="1.5" />
          <ellipse cx="44" cy="27" rx="6" ry="4" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
        </>
      )}
      {variant === "freestyle" && (
        <>
          <rect x="25" y="16" width="12" height="10" rx="2" fill="#16a34a" stroke="#052e16" strokeWidth="1.5" />
          <text x="31" y="23.5" textAnchor="middle" fill="#fff" fontSize="7" fontWeight="bold">8</text>
          <rect x="44" y="12" width="12" height="10" rx="2" fill="#ef4444" stroke="#450a0a" strokeWidth="1.5" />
          <text x="50" y="19.5" textAnchor="middle" fill="#fff" fontSize="7" fontWeight="bold">2</text>
        </>
      )}
    </svg>
  );
}

function LobbyScreen({ player, onSelectMode, onOpenProfile, onOpenShop, onLogout, onClaimReward, onNotify }) {
  const [luckySec, setLuckySec] = useState(5 * 3600 + 13 * 60 + 56);
  const [chests, setChests] = useState([
    { id: 1, label: "01h 30m", type: "green", unlocked: false },
    { id: 2, label: "08h 00m", type: "silver", unlocked: false },
    { id: 3, label: "01h 30m", type: "green", unlocked: false },
    { id: 4, label: "01h 30m", type: "green", unlocked: false }
  ]);

  useEffect(() => {
    const t = setInterval(() => {
      setLuckySec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const fmtTimer = (sec) => {
    const h = String(Math.floor(sec / 3600)).padStart(2, "0");
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${h}h ${m}m ${s}s`;
  };

  const handleChestClick = (chest) => {
    if (chest.unlocked) return;
    setChests((prev) =>
      prev.map((c) => (c.id === chest.id ? { ...c, unlocked: true, label: "Claimed!" } : c))
    );
    const bonus = chest.type === "silver" ? 1500 : 500;
    onClaimReward(bonus, 10);
  };

  return (
    <div
      className="w-full h-full flex flex-col justify-between relative"
      style={{
        background: "linear-gradient(180deg, #0b2558 0%, #16448c 42%, #1d5ca8 68%, #0e3369 100%)"
      }}
    >
      <svg viewBox="0 0 360 360" className="absolute inset-x-0 top-24 w-full h-72 opacity-35 pointer-events-none">
        <path d="M245 250 L262 95 L270 95 L287 250 Z" fill="#07193d" />
        <line x1="252" y1="155" x2="280" y2="155" stroke="#07193d" strokeWidth="4" />
        <line x1="248" y1="205" x2="284" y2="205" stroke="#07193d" strokeWidth="4" />
        <path d="M18 250 L18 175 Q56 155 94 175 L94 250 Z" fill="#07193d" />
        <rect x="30" y="188" width="14" height="24" rx="6" fill="#16448c" />
        <rect x="52" y="188" width="14" height="24" rx="6" fill="#16448c" />
        <rect x="74" y="188" width="14" height="24" rx="6" fill="#16448c" />
      </svg>

      <div className="z-20">
        <TopHudBar
          player={player}
          onOpenProfile={onOpenProfile}
          onOpenShop={onOpenShop}
          onLogout={onLogout}
        />

        <div className="grid grid-cols-3 gap-1.5 px-2 pt-1.5">
          <button
            type="button"
            onClick={() => onClaimReward(300, 5)}
            className="relative wood-panel rounded-xl px-1.5 py-1.5 text-center leading-tight"
          >
            <span className="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-red-600 border border-white text-[9px] font-extrabold text-white flex items-center justify-center">
              5
            </span>
            <div className="text-[10px] font-extrabold text-amber-200">Free Rewards</div>
            <div className="text-[10px] font-bold text-lime-300">Collect Now!</div>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode("carrom")}
            className="wood-panel rounded-xl px-1.5 py-1.5 text-center leading-tight"
          >
            <div className="text-[10px] font-extrabold text-amber-200">Lucky Shot</div>
            <div className="text-[10px] font-bold text-white/90">in {fmtTimer(luckySec)}</div>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="wood-panel rounded-xl px-1.5 py-1.5 text-center leading-tight"
          >
            <div className="text-[10px] font-extrabold text-amber-200">Leaderboards</div>
            <div className="text-[9px] font-semibold text-amber-100/80">Ends in: 2d 17h 12m</div>
          </button>
        </div>
      </div>

      <div className="z-20 px-2 flex-1 flex flex-col justify-center gap-2 my-1">
        <button
          type="button"
          onClick={() => onClaimReward(1000, 15)}
          className="w-full py-2 px-3 rounded-2xl gold-glossy-btn flex items-center justify-between"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#a855f7] to-[#4c1d95] border-2 border-amber-200 flex items-center justify-center text-white font-arcade text-sm shadow">
            🛡
          </div>
          <span className="font-arcade text-lg font-bold text-white text-stroke-dark tracking-wide">
            Collect Rewards
          </span>
          <span className="w-7 text-right text-xs font-extrabold text-[#451a03]">➔</span>
        </button>

        <div className="flex items-stretch justify-between gap-1.5">
          <div className="flex flex-col justify-between gap-1.5 w-14 shrink-0">
            <button
              type="button"
              onClick={() => onClaimReward(250, 5)}
              className="relative wood-panel rounded-xl p-1 flex flex-col items-center"
            >
              <span className="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-lime-500 border border-black text-[9px] font-black text-black flex items-center justify-center">
                11
              </span>
              <span className="text-base">🎁</span>
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="wood-panel rounded-xl p-1 text-center leading-none"
            >
              <div className="text-[8px] font-black text-amber-300">PRIZE</div>
              <div className="text-[8px] font-black text-amber-300">SHOP</div>
              <div className="text-[9px] font-bold text-sky-300 mt-0.5">1410</div>
            </button>
            <button
              type="button"
              onClick={() => onNotify("Strikers Event active!")}
              className="rounded-lg bg-gradient-to-b from-[#ea580c] to-[#7c2d12] border border-amber-300/60 px-1 py-1 text-center leading-none"
            >
              <div className="text-[7px] font-black text-yellow-200">STRIKERS</div>
              <div className="text-[7px] font-bold text-white">3d 11h</div>
            </button>
            <button
              type="button"
              onClick={() => onNotify("Sticker Event active!")}
              className="rounded-lg bg-gradient-to-b from-[#2563eb] to-[#1e3a8a] border border-sky-300/60 px-1 py-1 text-center leading-none"
            >
              <div className="text-[7px] font-black text-yellow-200">STICKER</div>
              <div className="text-[7px] font-bold text-white">3d 11h</div>
            </button>
            <button
              type="button"
              onClick={() => onNotify("Cinema Event active!")}
              className="rounded-lg bg-gradient-to-b from-[#c026d3] to-[#701a75] border border-fuchsia-300/60 px-1 py-1 text-center leading-none"
            >
              <div className="text-[7px] font-black text-yellow-200">CINEMA</div>
              <div className="text-[7px] font-bold text-white">3d 11h</div>
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center gap-2">
            <button
              type="button"
              onClick={() => onSelectMode("disc")}
              className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#2563eb] via-[#1d4ed8] to-[#172554] border-2 border-[#93c5fd] shadow-[0_5px_0_#0f172a,0_8px_16px_rgba(0,0,0,0.5)] flex items-center justify-between active:translate-y-0.5"
            >
              <div className="text-left pl-1">
                <div className="font-arcade text-xl font-bold text-white text-stroke-dark leading-none">
                  Play
                </div>
                <div className="font-arcade text-xl font-bold text-white text-stroke-dark leading-tight">
                  Disc Pool
                </div>
              </div>
              <IsometricBoardIcon variant="disc" />
            </button>

            <button
              type="button"
              onClick={() => onSelectMode("carrom")}
              className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#22c55e] via-[#16a34a] to-[#14532d] border-2 border-[#86efac] shadow-[0_5px_0_#052e16,0_8px_16px_rgba(0,0,0,0.5)] flex items-center justify-between active:translate-y-0.5"
            >
              <div className="text-left pl-1">
                <div className="font-arcade text-xl font-bold text-white text-stroke-dark leading-none">
                  Play
                </div>
                <div className="font-arcade text-xl font-bold text-white text-stroke-dark leading-tight">
                  Carrom
                </div>
              </div>
              <IsometricBoardIcon variant="carrom" />
            </button>

            <button
              type="button"
              onClick={() => onSelectMode("freestyle")}
              className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#facc15] via-[#eab308] to-[#a16207] border-2 border-[#fef08a] shadow-[0_5px_0_#422006,0_8px_16px_rgba(0,0,0,0.5)] flex items-center justify-between active:translate-y-0.5"
            >
              <div className="text-left pl-1">
                <div className="font-arcade text-xl font-bold text-white text-stroke-dark leading-none">
                  Play
                </div>
                <div className="font-arcade text-xl font-bold text-white text-stroke-dark leading-tight">
                  Freestyle
                </div>
              </div>
              <IsometricBoardIcon variant="freestyle" />
            </button>
          </div>

          <div className="flex flex-col justify-between gap-1.5 w-14 shrink-0">
            <button
              type="button"
              onClick={() => onClaimReward(400, 5)}
              className="wood-panel rounded-xl p-1 flex flex-col items-center"
            >
              <span className="text-base">🎡</span>
              <span className="text-[8px] font-black text-amber-200">SPIN</span>
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="wood-panel rounded-xl p-1 text-center leading-none"
            >
              <div className="text-[7px] font-black text-amber-300">ULTIMATE</div>
              <div className="text-[7px] font-black text-white">BAZAAR</div>
            </button>
            <button
              type="button"
              onClick={() => onNotify("Strikers Fever is live!")}
              className="rounded-lg bg-gradient-to-b from-[#dc2626] to-[#7f1d1d] border border-amber-300/60 px-1 py-1 text-center leading-none"
            >
              <div className="text-[7px] font-black text-yellow-200">STRIKERS</div>
              <div className="text-[7px] font-bold text-white">Fever</div>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              className="wood-panel rounded-xl p-1 text-center leading-none"
            >
              <div className="text-xs">🛡</div>
              <div className="text-[8px] font-black text-amber-200">CLUB</div>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-xl bg-gradient-to-b from-[#9333ea] to-[#581c87] border border-amber-300 p-1 text-center leading-none"
            >
              <div className="text-xs text-amber-300">★</div>
              <div className="text-[8px] font-black text-white">ALBUM</div>
            </button>
          </div>
        </div>
      </div>

      <div className="z-20 px-2 pb-1.5 grid grid-cols-4 gap-1.5">
        {chests.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => handleChestClick(c)}
            className="wood-panel rounded-xl p-1.5 flex flex-col items-center justify-between active:scale-95"
          >
            <span className="text-[9px] font-extrabold text-amber-200 leading-tight">
              {c.unlocked ? "Unlocked" : "Tap to"}
            </span>
            <span className="text-[9px] font-extrabold text-amber-200 leading-tight mb-0.5">
              {c.unlocked ? "+Coins" : "Unlock"}
            </span>
            <div
              className={`w-9 h-7 rounded-md border flex items-center justify-center text-sm shadow ${
                c.type === "silver"
                  ? "bg-gradient-to-b from-slate-200 to-slate-500 border-white text-slate-900"
                  : "bg-gradient-to-b from-emerald-400 to-emerald-800 border-amber-300 text-amber-200"
              }`}
            >
              {c.unlocked ? "✦" : "🧰"}
            </div>
            <span className="text-[9px] font-bold text-white/90 mt-0.5">{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ArenaSelectionScreen({ player, mode, onBack, onStartMatch, onOpenShop, onLogout, onOpenProfile }) {
  const [index, setIndex] = useState(0);
  const arena = ARENAS[index];

  return (
    <div
      className="w-full h-full flex flex-col justify-between relative"
      style={{
        background: "radial-gradient(circle at 50% 35%, #8e281c 0%, #4d120b 60%, #2b0905 100%)"
      }}
    >
      <div>
        <TopHudBar
          player={player}
          onOpenProfile={onOpenProfile}
          onOpenShop={onOpenShop}
          onLogout={onLogout}
        />

        <div className="px-4 pt-2 flex flex-col items-center">
          <div className="w-full rounded-2xl bg-gradient-to-r from-[#5b21b6] via-[#4338ca] to-[#6d28d9] border-2 border-amber-300/70 px-3 py-1.5 shadow-lg flex items-center justify-between">
            <div className="flex-1">
              <div className="flex justify-between text-[11px] font-extrabold text-white mb-1">
                <span>Daily Goal</span>
                <span>10/100</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/45 overflow-hidden border border-white/20">
                <div className="w-[10%] h-full bg-gradient-to-r from-amber-300 to-yellow-500 rounded-full" />
              </div>
            </div>
            <div className="ml-3 flex flex-col items-center">
              <span className="px-2 py-0.5 rounded bg-amber-400 text-[#2b0905] font-arcade text-[10px] font-bold">
                🎟 x15
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenShop}
            className="self-start mt-2 wood-panel rounded-xl px-2.5 py-1 text-center leading-none"
          >
            <div className="text-[8px] font-black text-amber-300">PRIZE SHOP</div>
            <div className="text-[10px] font-extrabold text-sky-300">1440</div>
          </button>
        </div>
      </div>

      <div className="px-4 flex-1 flex items-center justify-center relative">
        {index > 0 && (
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className="absolute left-1 z-20 w-8 h-10 rounded-xl gold-glossy-btn flex items-center justify-center font-black text-[#2b0905]"
          >
            ◀
          </button>
        )}

        <div
          className={`w-full max-w-[290px] rounded-2xl bg-gradient-to-b ${arena.theme} border-2 border-amber-200/80 shadow-2xl overflow-hidden flex flex-col`}
        >
          <div className="pt-3 pb-2 px-3 flex flex-col items-center bg-black/15">
            <div className="w-24 h-12 rounded-t-xl bg-amber-100/25 border border-white/40 flex items-center justify-center text-2xl shadow-inner">
              {arena.monument === "arch" ? "🏛️" : arena.monument === "lotus" ? "🪷" : "🌉"}
            </div>
            <div
              className={`mt-1 px-5 py-1 rounded-xl bg-gradient-to-b ${arena.badgeGrad} border-2 border-amber-300 shadow-lg text-center`}
            >
              <div className="font-arcade text-xl font-bold text-white text-stroke-dark leading-none">
                {arena.title}
              </div>
              <div className="font-arcade text-xs font-bold text-lime-300 text-stroke-sm">
                {arena.subtitle}
              </div>
            </div>
          </div>

          <div className="px-3 py-2 bg-black/25 text-center space-y-1.5">
            <div className="text-xs font-extrabold text-amber-200 tracking-wide">Rewards</div>
            <div className="grid grid-cols-4 gap-1 bg-black/30 rounded-xl py-1.5 px-1">
              <div>
                <div className="text-sm">🪙</div>
                <div className="text-[11px] font-extrabold text-amber-300">
                  {formatSpaceNum(arena.rewardCoins)}
                </div>
              </div>
              <div>
                <div className="text-sm">🔘</div>
                <div className="text-[11px] font-extrabold text-white">{arena.rewardTokens}</div>
              </div>
              <div>
                <div className="text-sm">🎯</div>
                <div className="text-[11px] font-extrabold text-rose-300">+{arena.rewardXp}</div>
              </div>
              <div>
                <div className="text-sm">💎</div>
                <div className="text-[11px] font-extrabold text-sky-300">+{arena.rewardGems}</div>
              </div>
            </div>

            <div className="text-[10px] font-bold text-white/95">
              50% Chance To receive a pack! • Play & Earn Jackpot Tickets!
            </div>

            <div className="py-1 px-2 rounded-xl bg-black/35 border border-white/15 flex items-center justify-between text-xs font-extrabold">
              <span className="text-amber-200">Entry fee: {formatSpaceNum(arena.entryFee)}</span>
              <span className="text-sky-200 text-[10px]">{arena.rules}</span>
            </div>

            <button
              type="button"
              onClick={() => onStartMatch(arena, mode)}
              className="w-full py-2 rounded-xl green-glossy-btn font-arcade text-sm font-bold text-white text-stroke-sm"
            >
              PLAY NOW ({mode.toUpperCase()})
            </button>
          </div>

          <div className="py-1.5 px-2 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-center leading-none">
            <div className="text-[10px] font-black text-[#2b0905]">Get x2 CP</div>
            <div className="text-[9px] font-bold text-[#451a03]">Ends in: 3d 11h</div>
          </div>
        </div>

        {index < ARENAS.length - 1 && (
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(ARENAS.length - 1, i + 1))}
            className="absolute right-1 z-20 w-8 h-10 rounded-xl gold-glossy-btn flex items-center justify-center font-black text-[#2b0905]"
          >
            ▶
          </button>
        )}
      </div>

      <div className="px-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-xl gold-glossy-btn flex items-center justify-center font-black text-[#2b0905]"
        >
          ⬅
        </button>
        <div className="flex gap-1.5">
          {ARENAS.map((a, idx) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setIndex(idx)}
              className={`w-2.5 h-2.5 rounded-full ${idx === index ? "bg-amber-300" : "bg-white/30"}`}
            />
          ))}
        </div>
        <div className="w-10" />
      </div>
    </div>
  );
}

function StatBars({ count }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 10 }).map((_, idx) => (
        <span
          key={idx}
          className={`w-1.5 h-2.5 rounded-[1px] ${
            idx < count
              ? idx < 6
                ? "bg-lime-400"
                : "bg-sky-400"
              : "bg-black/50"
          }`}
        />
      ))}
    </div>
  );
}

function ProfileModal({ player, onClose, onEquipStriker, onEquipPuck }) {
  const [tab, setTab] = useState("Info");
  const striker = STRIKERS.find((s) => s.id === player.equippedStriker) || STRIKERS[0];
  const puck = PUCKS.find((p) => p.id === player.equippedPuck) || PUCKS[0];
  const winRate =
    player.stats?.gamesPlayed > 0
      ? Math.round((player.stats.gamesWon / player.stats.gamesPlayed) * 100)
      : 58;

  return (
    <div className="absolute inset-0 z-40 bg-black/75 flex flex-col justify-between">
      <div className="wood-header px-3 py-2 flex items-center justify-between">
        <span className="font-arcade text-lg font-bold text-white text-stroke-sm">Profile</span>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-full bg-red-700 border border-amber-200 text-white text-xs font-black"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-3 space-y-2.5">
        <div className="wood-panel rounded-2xl p-3 flex items-center gap-3">
          <AvatarBadge level={player.level} size="lg" flag={player.country} />
          <div className="flex-1 min-w-0">
            <div className="font-arcade text-base font-bold text-white truncate">
              {player.username}
            </div>
            <div className="text-[11px] font-bold text-amber-200/90">
              ID: {player.playerId}
            </div>
            <div className="text-xs font-extrabold text-amber-300 mt-0.5">
              Rank: {player.rank}
            </div>
            <div className="mt-1.5">
              <div className="w-full h-3 rounded-full bg-black/55 border border-amber-400/50 overflow-hidden relative">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-yellow-300"
                  style={{
                    width: `${Math.min(100, Math.round((player.xp / (player.nextLevelXp || 10623)) * 100))}%`
                  }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white text-stroke-sm">
                  {player.xp}/{player.nextLevelXp}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {["Info", "Avatars", "Frames"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-1.5 rounded-xl text-xs font-extrabold border ${
                tab === t
                  ? "gold-glossy-btn text-[#2b0905]"
                  : "wood-panel text-amber-200"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "Info" && (
          <>
            <div className="wood-panel rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs font-bold text-amber-200">
              <span>🛡</span>
              <span>No Club</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="wood-panel rounded-xl p-2.5">
                <div className="text-center font-extrabold text-xs text-white">{striker.name}</div>
                <div className="text-center text-[9px] font-black text-amber-300 mb-1.5">
                  {striker.rarity}
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className="w-11 h-11 rounded-full border-2 flex items-center justify-center shrink-0"
                    style={{
                      borderColor: striker.ring,
                      background: `radial-gradient(circle, ${striker.color}, #1c0803)`
                    }}
                  >
                    <div className="w-4 h-4 rounded-full border border-white/70" />
                  </div>
                  <div className="flex-1 space-y-1 text-[9px] font-bold text-amber-100">
                    <div className="flex justify-between items-center">
                      <span>Force</span>
                      <StatBars count={striker.force} />
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Aim</span>
                      <StatBars count={striker.aim} />
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Time</span>
                      <StatBars count={striker.time} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="wood-panel rounded-xl p-2.5 flex flex-col items-center justify-between">
                <div className="text-center">
                  <div className="font-extrabold text-xs text-white">{puck.name}</div>
                  <div className="text-[9px] font-black text-fuchsia-300">{puck.rarity}</div>
                </div>
                <div className="grid grid-cols-3 gap-1 my-1">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <span
                      key={i}
                      className="w-4 h-4 rounded-full border border-black/60"
                      style={{
                        background: `linear-gradient(135deg, ${puck.primary} 50%, ${puck.secondary} 50%)`
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="wood-panel rounded-xl px-3 py-2 text-center text-xs font-extrabold text-amber-200">
              Total Winnings: {((player.stats?.totalWinnings || 0) / 1000000).toFixed(1)}M 🪙
            </div>
            <div className="wood-panel rounded-xl px-3 py-2 text-center text-xs font-extrabold text-amber-200">
              Daily Streak: {player.stats?.winStreak || 0} 🔥
            </div>

            <div className="wood-panel rounded-xl p-2.5 space-y-1 text-[11px] font-bold text-amber-100">
              <div>
                Games Won: {player.stats?.gamesWon ?? 0} out of {player.stats?.gamesPlayed ?? 0}
              </div>
              <div>Win Rate: {winRate}%</div>
              <div>Current Win Streak: {player.stats?.winStreak ?? 0}</div>
              <div>Best Win Streak: {player.stats?.bestWinStreak ?? 0}</div>
            </div>
          </>
        )}

        {tab !== "Info" && (
          <div className="wood-panel rounded-xl p-3 text-center text-xs text-amber-100 space-y-2">
            <div className="font-extrabold text-amber-300">
              {tab === "Avatars" ? "Select Striker Style" : "Select Puck Style"}
            </div>
            {tab === "Avatars" ? (
              <div className="flex justify-center gap-2">
                {STRIKERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onEquipStriker(s.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                      player.equippedStriker === s.id
                        ? "gold-glossy-btn text-[#2b0905]"
                        : "bg-black/35 text-white border-amber-400/30"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex justify-center gap-2">
                {PUCKS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onEquipPuck(p.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                      player.equippedPuck === p.id
                        ? "gold-glossy-btn text-[#2b0905]"
                        : "bg-black/35 text-white border-amber-400/30"
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-2.5 wood-header">
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-xl gold-glossy-btn flex items-center justify-center font-black text-[#2b0905]"
        >
          ⬅
        </button>
      </div>
    </div>
  );
}

function FriendsModal({ onClose, onChallengeFriend, onClaimGift }) {
  const [subTab, setSubTab] = useState("Challenge");
  const [search, setSearch] = useState("");
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [giftClaimed, setGiftClaimed] = useState(false);

  const filtered = FRIENDS_LIST.filter((f) =>
    f.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="absolute inset-0 z-40 bg-black/75 flex flex-col justify-between">
      <div className="wood-header px-3 py-2 flex items-center justify-between">
        <span className="font-arcade text-lg font-bold text-white text-stroke-sm">Friends</span>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-full bg-red-700 border border-amber-200 text-white text-xs font-black"
        >
          ✕
        </button>
      </div>

      <div className="p-2.5 space-y-2 flex-1 overflow-y-auto custom-scroll">
        <div className="grid grid-cols-3 gap-1.5">
          {["Challenge", "Gifts", "Inbox"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSubTab(t)}
              className={`py-1.5 rounded-xl text-xs font-extrabold border ${
                subTab === t ? "gold-glossy-btn text-[#2b0905]" : "wood-panel text-amber-200"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {subTab === "Challenge" && (
          <>
            <div className="wood-panel rounded-xl p-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-amber-100 leading-tight w-24">
                Private room with up to 4 friends
              </span>
              <button
                type="button"
                onClick={() => onChallengeFriend(FRIENDS_LIST[0])}
                className="flex-1 py-2 rounded-xl green-glossy-btn text-xs font-arcade font-bold text-white text-stroke-sm"
              >
                Create Room
              </button>
              <button
                type="button"
                onClick={() => onChallengeFriend(FRIENDS_LIST[1])}
                className="flex-1 py-2 rounded-xl gold-glossy-btn text-xs font-arcade font-bold text-[#2b0905]"
              >
                Join Room
              </button>
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Q Search list..."
              className="w-full px-3 py-1.5 rounded-xl bg-[#240f06] border border-amber-500/40 text-xs text-white placeholder:text-amber-200/40"
            />

            <div className="space-y-2">
              {filtered.map((f) => (
                <div
                  key={f.id}
                  className="wood-panel rounded-xl p-2 flex items-center justify-between gap-2"
                >
                  <AvatarBadge
                    level={f.level}
                    size="sm"
                    flag={f.country}
                    onClick={() => setSelectedFriend(f)}
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedFriend(f)}
                    className="flex-1 text-left"
                  >
                    <div className="text-xs font-extrabold text-white">{f.name}</div>
                    <div className="text-[10px] font-bold text-amber-200/80">
                      Rank: {f.rank} • {f.online ? "Online" : "Offline"}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChallengeFriend(f)}
                    className="px-3 py-1.5 rounded-xl green-glossy-btn text-xs font-arcade font-bold text-white text-stroke-sm"
                  >
                    Challenge
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {subTab === "Gifts" && (
          <div className="wood-panel rounded-2xl p-3 space-y-2.5 text-center">
            <div className="text-xs font-extrabold text-amber-300">Daily Friend Gift</div>
            <p className="text-[11px] text-amber-100">
              Collect bonus coins & gems sent by your friends.
            </p>
            <button
              type="button"
              disabled={giftClaimed}
              onClick={() => {
                setGiftClaimed(true);
                onClaimGift(500, 10);
              }}
              className="w-full py-2 rounded-xl gold-glossy-btn font-arcade text-xs font-bold text-[#2b0905] disabled:opacity-50"
            >
              {giftClaimed ? "Claimed Today ✓" : "Claim +500 Coins & +10 Gems"}
            </button>
          </div>
        )}

        {subTab === "Inbox" && (
          <div className="space-y-2">
            {FRIENDS_LIST.map((f) => (
              <div key={f.id} className="wood-panel rounded-xl p-2.5 text-xs text-amber-100">
                <div className="font-extrabold text-amber-300">{f.name}</div>
                <div className="text-[11px] mt-0.5">
                  Ready for a Carrom Pool match in {f.country}!
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedFriend && (
        <div className="absolute inset-0 z-50 bg-black/80 p-4 flex items-center justify-center">
          <div className="w-full wood-panel rounded-2xl p-3.5 relative border-2 border-amber-400">
            <button
              type="button"
              onClick={() => setSelectedFriend(null)}
              className="w-7 h-7 rounded-full bg-red-600 border border-white text-white text-xs font-black float-right"
            >
              ✕
            </button>

            <div className="flex items-center gap-3">
              <AvatarBadge level={selectedFriend.level} size="lg" flag={selectedFriend.country} />
              <div>
                <div className="font-arcade text-base font-bold text-white">
                  {selectedFriend.name}
                </div>
                <div className="text-[11px] font-bold text-amber-200">
                  ID: {selectedFriend.handle}
                </div>
                <div className="text-xs font-extrabold text-amber-300">
                  Rank: {selectedFriend.rank}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="bg-black/35 rounded-xl p-2 border border-amber-500/30">
                <div className="text-xs font-extrabold text-white">{selectedFriend.striker}</div>
                <div className="text-[9px] font-black text-amber-300">
                  {selectedFriend.strikerRarity}
                </div>
                <div className="mt-1 space-y-1 text-[9px] font-bold text-amber-100">
                  <div className="flex justify-between">
                    <span>Force</span>
                    <StatBars count={10} />
                  </div>
                  <div className="flex justify-between">
                    <span>Aim</span>
                    <StatBars count={9} />
                  </div>
                  <div className="flex justify-between">
                    <span>Time</span>
                    <StatBars count={10} />
                  </div>
                </div>
              </div>

              <div className="bg-black/35 rounded-xl p-2 border border-amber-500/30 flex flex-col items-center justify-center">
                <div className="text-xs font-extrabold text-white">{selectedFriend.puck}</div>
                <div className="text-[9px] font-black text-sky-300 mb-1">
                  {selectedFriend.puckRarity}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <span
                      key={idx}
                      className="w-4 h-4 rounded-full bg-gradient-to-br from-blue-400 to-indigo-800 border border-white/40"
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-2.5 flex justify-between text-xs font-extrabold text-amber-200 bg-black/30 px-3 py-1.5 rounded-xl">
              <span>Total Winnings: {selectedFriend.winnings}</span>
              <span>Streak: {selectedFriend.streak} 🔥</span>
            </div>

            <button
              type="button"
              onClick={() => {
                const f = selectedFriend;
                setSelectedFriend(null);
                onChallengeFriend(f);
              }}
              className="mt-3 w-full py-2 rounded-xl green-glossy-btn font-arcade text-sm font-bold text-white text-stroke-sm"
            >
              Challenge {selectedFriend.name}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function EquipmentScreen({ player, onEquipStriker, onEquipPuck, onBack }) {
  return (
    <div
      className="w-full h-full flex flex-col justify-between"
      style={{
        background: "radial-gradient(circle at 50% 30%, #7c2618 0%, #3b0e08 65%, #240704 100%)"
      }}
    >
      <div className="wood-header px-3 py-2 flex items-center justify-between">
        <span className="font-arcade text-lg font-bold text-white text-stroke-sm">Equipment</span>
        <span className="text-xs font-extrabold text-amber-200">Strikers & Pucks</span>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-3 space-y-3">
        <div className="wood-panel rounded-2xl p-3 space-y-2">
          <div className="text-xs font-black text-amber-300 tracking-wide">STRIKERS</div>
          {STRIKERS.map((s) => {
            const active = player.equippedStriker === s.id;
            return (
              <div
                key={s.id}
                className="bg-black/30 rounded-xl p-2.5 border border-amber-500/25 flex items-center justify-between gap-2"
              >
                <div
                  className="w-11 h-11 rounded-full border-2 flex items-center justify-center shrink-0"
                  style={{
                    borderColor: s.ring,
                    background: `radial-gradient(circle, ${s.color}, #1c0803)`
                  }}
                >
                  <div className="w-4 h-4 rounded-full border border-white/70" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-extrabold text-white">
                    {s.name}{" "}
                    <span className="text-[9px] text-amber-300 ml-1">{s.rarity}</span>
                  </div>
                  <div className="mt-1 space-y-1 text-[9px] font-bold text-amber-100">
                    <div className="flex items-center justify-between">
                      <span>Force</span>
                      <StatBars count={s.force} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Aim</span>
                      <StatBars count={s.aim} />
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onEquipStriker(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-arcade font-bold ${
                    active ? "gold-glossy-btn text-[#2b0905]" : "green-glossy-btn text-white"
                  }`}
                >
                  {active ? "Equipped" : "Equip"}
                </button>
              </div>
            );
          })}
        </div>

        <div className="wood-panel rounded-2xl p-3 space-y-2">
          <div className="text-xs font-black text-amber-300 tracking-wide">PUCKS</div>
          {PUCKS.map((p) => {
            const active = player.equippedPuck === p.id;
            return (
              <div
                key={p.id}
                className="bg-black/30 rounded-xl p-2.5 border border-amber-500/25 flex items-center justify-between gap-2"
              >
                <div className="flex -space-x-1.5">
                  <span
                    className="w-6 h-6 rounded-full border border-black/70"
                    style={{ background: p.primary }}
                  />
                  <span
                    className="w-6 h-6 rounded-full border border-black/70"
                    style={{ background: p.secondary }}
                  />
                </div>
                <div className="flex-1 pl-2">
                  <div className="text-xs font-extrabold text-white">{p.name}</div>
                  <div className="text-[9px] font-black text-fuchsia-300">{p.rarity}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onEquipPuck(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-arcade font-bold ${
                    active ? "gold-glossy-btn text-[#2b0905]" : "green-glossy-btn text-white"
                  }`}
                >
                  {active ? "Equipped" : "Equip"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-3 py-2 wood-header">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-1.5 rounded-xl gold-glossy-btn text-xs font-arcade font-bold text-[#2b0905]"
        >
          ⬅ Back to Lobby
        </button>
      </div>
    </div>
  );
}

function ShopScreen({ player, onBuyCoins, onBuyGems, onBack }) {
  return (
    <div
      className="w-full h-full flex flex-col justify-between"
      style={{
        background: "radial-gradient(circle at 50% 25%, #7c2618 0%, #3b0e08 65%, #240704 100%)"
      }}
    >
      <div className="wood-header px-3 py-2 flex items-center justify-between">
        <span className="font-arcade text-lg font-bold text-white text-stroke-sm">Shop</span>
        <span className="text-xs font-extrabold text-amber-200">
          🪙 {formatSpaceNum(player.coins)} • 💎 {formatSpaceNum(player.gems)}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-3 space-y-2.5">
        <div className="wood-panel rounded-2xl p-3 flex items-center justify-between">
          <div>
            <div className="font-arcade text-sm font-bold text-amber-300">Starter Coin Pouch</div>
            <div className="text-xs font-bold text-white">+5 000 Coins</div>
          </div>
          <button
            type="button"
            onClick={() => onBuyCoins(5000)}
            className="px-4 py-2 rounded-xl gold-glossy-btn text-xs font-arcade font-bold text-[#2b0905]"
          >
            FREE CLAIM
          </button>
        </div>

        <div className="wood-panel rounded-2xl p-3 flex items-center justify-between">
          <div>
            <div className="font-arcade text-sm font-bold text-amber-300">High Roller Stack</div>
            <div className="text-xs font-bold text-white">+25 000 Coins</div>
          </div>
          <button
            type="button"
            onClick={() => onBuyCoins(25000)}
            className="px-4 py-2 rounded-xl green-glossy-btn text-xs font-arcade font-bold text-white"
          >
            CLAIM +25K
          </button>
        </div>

        <div className="wood-panel rounded-2xl p-3 flex items-center justify-between">
          <div>
            <div className="font-arcade text-sm font-bold text-sky-300">Royal Gem Pack</div>
            <div className="text-xs font-bold text-white">+100 Gems</div>
          </div>
          <button
            type="button"
            onClick={() => onBuyGems(100)}
            className="px-4 py-2 rounded-xl gold-glossy-btn text-xs font-arcade font-bold text-[#2b0905]"
          >
            +100 💎
          </button>
        </div>
      </div>

      <div className="px-3 py-2 wood-header">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-1.5 rounded-xl gold-glossy-btn text-xs font-arcade font-bold text-[#2b0905]"
        >
          ⬅ Back to Lobby
        </button>
      </div>
    </div>
  );
}

function playWoodClack(volume = 0.25) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240 + Math.random() * 90, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + 0.065);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.075);
  } catch (_) {}
}

function GameplayScreen({ player, arena, mode, opponentInfo, onMatchEnd, onExitMatch }) {
  const canvasRef = useRef(null);
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [turn, setTurn] = useState("player");
  const [statusText, setStatusText] = useState("You go first, it's your turn");
  const [sliderX, setSliderX] = useState(0.5);
  const [showPause, setShowPause] = useState(false);
  const [chatBubble, setChatBubble] = useState("");
  const [matchResult, setMatchResult] = useState(null);

  const potAmount = arena?.rewardCoins || 400;
  const opponentName = opponentInfo?.name || DEFAULT_OPPONENT.name;

  const onMatchEndRef = useRef(onMatchEnd);
  const showPauseRef = useRef(showPause);
  const potAmountRef = useRef(potAmount);

  useEffect(() => {
    onMatchEndRef.current = onMatchEnd;
  }, [onMatchEnd]);

  useEffect(() => {
    showPauseRef.current = showPause;
  }, [showPause]);

  useEffect(() => {
    potAmountRef.current = potAmount;
  }, [potAmount]);

  const stateRef = useRef({
    pieces: [],
    striker: { x: 170, y: PLAYER_BASE_Y, vx: 0, vy: 0, r: 14.5, pocketed: false },
    draggingAim: false,
    aimStart: { x: 0, y: 0 },
    aimCurrent: { x: 0, y: 0 },
    turn: "player",
    moving: false,
    pottedPlayer: 0,
    pottedAi: 0,
    pottedThisTurn: false,
    aiScheduled: false,
    finished: false
  });

  useEffect(() => {
    const W = 340;
    const H = 340;
    const cx = W / 2;
    const cy = H / 2;
    const r = 10.5;
    const pieces = [];

    const ringCoords = [
      [0, 0],
      [0, -23],
      [20, -11.5],
      [20, 11.5],
      [0, 23],
      [-20, 11.5],
      [-20, -11.5],
      [0, -45],
      [39, -22.5],
      [39, 22.5],
      [0, 45],
      [-39, 22.5],
      [-39, -22.5]
    ];

    ringCoords.forEach(([dx, dy], idx) => {
      if (idx === 0 && (mode === "carrom" || mode === "freestyle")) {
        pieces.push({
          id: "queen",
          kind: "queen",
          x: cx + dx,
          y: cy + dy,
          vx: 0,
          vy: 0,
          r,
          pocketed: false
        });
      } else {
        const isBlue = idx % 2 === 1;
        pieces.push({
          id: `p_${idx}`,
          kind: isBlue ? "player" : "ai",
          x: cx + dx,
          y: cy + dy,
          vx: 0,
          vy: 0,
          r,
          pocketed: false
        });
      }
    });

    stateRef.current = {
      pieces,
      striker: { x: cx, y: PLAYER_BASE_Y, vx: 0, vy: 0, r: 14.5, pocketed: false },
      draggingAim: false,
      aimStart: { x: 0, y: 0 },
      aimCurrent: { x: 0, y: 0 },
      turn: "player",
      moving: false,
      pottedPlayer: 0,
      pottedAi: 0,
      pottedThisTurn: false,
      aiScheduled: false,
      finished: false
    };
    setPlayerScore(0);
    setAiScore(0);
    setTurn("player");
    setSliderX(0.5);
    setShowPause(false);
    setChatBubble("");
    setStatusText("You go first, it's your turn");
    setMatchResult(null);
  }, [mode, arena]);

  const resetStrikerForTurn = (nextTurn) => {
    const s = stateRef.current;
    s.draggingAim = false;
    s.striker.vx = 0;
    s.striker.vy = 0;
    s.striker.pocketed = false;
    s.striker.x = 170;
    s.striker.y = nextTurn === "player" ? PLAYER_BASE_Y : AI_BASE_Y;
    setSliderX(0.5);
    s.turn = nextTurn;
    s.pottedThisTurn = false;
    s.aiScheduled = false;
    setTurn(nextTurn);
    setStatusText(nextTurn === "player" ? "Your turn — Drag striker to shoot" : `${opponentName} is aiming...`);
  };

  const triggerAiShot = () => {
    const s = stateRef.current;
    if (s.finished || s.turn !== "ai" || s.moving || showPauseRef.current) return;

    const aiTargets = s.pieces.filter((p) => !p.pocketed && (p.kind === "ai" || p.kind === "queen"));
    const fallbackTargets = s.pieces.filter((p) => !p.pocketed);
    const targetPool = aiTargets.length ? aiTargets : fallbackTargets;

    if (!targetPool.length) return;
    const target = targetPool[Math.floor(Math.random() * targetPool.length)];

    const bx = 92 + Math.random() * (340 - 184);
    s.striker.x = bx;
    s.striker.y = AI_BASE_Y;

    const dx = target.x - s.striker.x;
    const dy = target.y - s.striker.y;
    const dist = Math.hypot(dx, dy) || 1;
    const jitter = (Math.random() - 0.5) * 0.14;
    const angle = Math.atan2(dy, dx) + jitter;
    const power = Math.min(14.5, Math.max(8.5, dist * 0.065 + 4));

    s.striker.vx = Math.cos(angle) * power;
    s.striker.vy = Math.sin(angle) * power;
    s.moving = true;
    playWoodClack(0.25);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = 340;
    const H = 340;
    const margin = 24;
    const pocketR = 17.5;
    const pockets = [
      [margin + 4, margin + 4],
      [W - margin - 4, margin + 4],
      [margin + 4, H - margin - 4],
      [W - margin - 4, H - margin - 4]
    ];

    const puckTheme = PUCKS.find((p) => p.id === player.equippedPuck) || PUCKS[0];
    const strikerTheme = STRIKERS.find((s) => s.id === player.equippedStriker) || STRIKERS[0];

    let animId;

    const collideCircles = (a, b, restitution = 0.88) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal > 0) return;

        const impulse = (-(1 + restitution) * velAlongNormal) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        playWoodClack(0.14);
      }
    };

    const stepPhysics = () => {
      const s = stateRef.current;
      if (s.finished || showPauseRef.current) return;

      const friction = 0.986;
      let anyMoving = false;

      const allBodies = [...s.pieces.filter((p) => !p.pocketed)];
      if (!s.striker.pocketed) {
        allBodies.push(s.striker);
      }

      for (const body of allBodies) {
        body.x += body.vx;
        body.y += body.vy;
        body.vx *= friction;
        body.vy *= friction;

        if (Math.hypot(body.vx, body.vy) < 0.08) {
          body.vx = 0;
          body.vy = 0;
        } else {
          anyMoving = true;
        }

        if (body.x - body.r < margin) {
          body.x = margin + body.r;
          body.vx = Math.abs(body.vx) * 0.82;
          playWoodClack(0.1);
        } else if (body.x + body.r > W - margin) {
          body.x = W - margin - body.r;
          body.vx = -Math.abs(body.vx) * 0.82;
          playWoodClack(0.1);
        }

        if (body.y - body.r < margin) {
          body.y = margin + body.r;
          body.vy = Math.abs(body.vy) * 0.82;
          playWoodClack(0.1);
        } else if (body.y + body.r > H - margin) {
          body.y = H - margin - body.r;
          body.vy = -Math.abs(body.vy) * 0.82;
          playWoodClack(0.1);
        }

        for (const [px, py] of pockets) {
          if (Math.hypot(body.x - px, body.y - py) < pocketR) {
            body.pocketed = true;
            body.vx = 0;
            body.vy = 0;
            playWoodClack(0.32);

            if (body.kind === "player") {
              s.pottedPlayer += 1;
              s.pottedThisTurn = true;
              setPlayerScore(s.pottedPlayer);
            } else if (body.kind === "ai") {
              s.pottedAi += 1;
              if (s.turn === "ai") s.pottedThisTurn = true;
              setAiScore(s.pottedAi);
            } else if (body.kind === "queen") {
              if (s.turn === "player") {
                s.pottedPlayer += 1;
                s.pottedThisTurn = true;
                setPlayerScore(s.pottedPlayer);
              } else {
                s.pottedAi += 1;
                s.pottedThisTurn = true;
                setAiScore(s.pottedAi);
              }
            }
          }
        }
      }

      for (let i = 0; i < allBodies.length; i++) {
        for (let j = i + 1; j < allBodies.length; j++) {
          if (!allBodies[i].pocketed && !allBodies[j].pocketed) {
            collideCircles(allBodies[i], allBodies[j]);
          }
        }
      }

      const remainingPlayer = s.pieces.filter((p) => !p.pocketed && p.kind === "player").length;
      const remainingAi = s.pieces.filter((p) => !p.pocketed && p.kind === "ai").length;

      if (remainingPlayer === 0 || remainingAi === 0) {
        s.finished = true;
        s.moving = false;
        const won = remainingPlayer === 0;
        setMatchResult(won ? "win" : "loss");
        if (onMatchEndRef.current) {
          onMatchEndRef.current(won, potAmountRef.current);
        }
        return;
      }

      if (s.moving && !anyMoving) {
        s.moving = false;
        const nextTurn = s.pottedThisTurn ? s.turn : s.turn === "player" ? "ai" : "player";
        resetStrikerForTurn(nextTurn);
      }

      if (s.turn === "ai" && !s.moving && !s.aiScheduled) {
        s.aiScheduled = true;
        setTimeout(() => {
          triggerAiShot();
        }, 700);
      }
    };

    const drawBoard = () => {
      ctx.clearRect(0, 0, W, H);

      ctx.fillStyle = "#5c270e";
      ctx.beginPath();
      ctx.roundRect(0, 0, W, H, 18);
      ctx.fill();

      const woodGrad = ctx.createLinearGradient(margin, margin, W - margin, H - margin);
      woodGrad.addColorStop(0, "#e3b37d");
      woodGrad.addColorStop(0.5, "#d9a773");
      woodGrad.addColorStop(1, "#c8925b");
      ctx.fillStyle = woodGrad;
      ctx.beginPath();
      ctx.roundRect(margin, margin, W - margin * 2, H - margin * 2, 8);
      ctx.fill();

      ctx.strokeStyle = "rgba(110, 55, 18, 0.14)";
      ctx.lineWidth = 1;
      for (let y = margin + 4; y < H - margin; y += 6) {
        ctx.beginPath();
        ctx.moveTo(margin + 2, y);
        ctx.lineTo(W - margin - 2, y + Math.sin(y * 0.08) * 1.5);
        ctx.stroke();
      }

      const corners = [
        [0, 0, 1, 1],
        [W, 0, -1, 1],
        [0, H, 1, -1],
        [W, H, -1, -1]
      ];
      corners.forEach(([cx, cy, dx, dy]) => {
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(cx + dx * 12, cy + dy * 12, 14, 0, Math.PI * 2);
        ctx.fill();
      });

      pockets.forEach(([px, py]) => {
        ctx.fillStyle = "#111111";
        ctx.beginPath();
        ctx.arc(px, py, pocketR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#3b1807";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      ctx.strokeStyle = "#6e3512";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 12, 0, Math.PI * 2);
      ctx.stroke();

      const baseOffset = 68;
      ctx.strokeRect(margin + baseOffset, margin + baseOffset, W - (margin + baseOffset) * 2, H - (margin + baseOffset) * 2);

      const endCircles = [
        [margin + baseOffset, margin + baseOffset],
        [W - margin - baseOffset, margin + baseOffset],
        [margin + baseOffset, H - margin - baseOffset],
        [W - margin - baseOffset, H - margin - baseOffset]
      ];
      endCircles.forEach(([ex, ey]) => {
        ctx.fillStyle = "#e07a16";
        ctx.beginPath();
        ctx.arc(ex, ey, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#5c270e";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      const s = stateRef.current;
      for (const p of s.pieces) {
        if (p.pocketed) continue;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (p.kind === "queen") {
          ctx.fillStyle = "#dc2626";
        } else if (p.kind === "player") {
          ctx.fillStyle = puckTheme.primary;
        } else {
          ctx.fillStyle = "#1c1917";
        }
        ctx.fill();

        if (p.kind === "player") {
          ctx.fillStyle = puckTheme.secondary;
          ctx.fillRect(p.x - p.r * 0.45, p.y - p.r, p.r * 0.9, p.r * 2);
        }

        ctx.strokeStyle = "rgba(0,0,0,0.65)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!s.striker.pocketed) {
        const st = s.striker;
        ctx.save();
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = strikerTheme.ring;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fillStyle = strikerTheme.color;
        ctx.fill();

        ctx.strokeStyle = "#fffbeb";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (s.draggingAim && !s.striker.pocketed) {
        const dx = s.aimStart.x - s.aimCurrent.x;
        const dy = s.aimStart.y - s.aimCurrent.y;
        const dist = Math.min(95, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);

        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(s.striker.x, s.striker.y);
        ctx.lineTo(
          s.striker.x + Math.cos(angle) * (dist * 1.6 + 24),
          s.striker.y + Math.sin(angle) * (dist * 1.6 + 24)
        );
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.striker.x, s.striker.y, Math.max(18, dist * 0.45), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const loop = () => {
      stepPhysics();
      drawBoard();
      animId = requestAnimationFrame(loop);
    };
    loop();

    return () => cancelAnimationFrame(animId);
  }, [player.equippedPuck, player.equippedStriker]);

  const getCanvasPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * 340,
      y: ((clientY - rect.top) / rect.height) * 340
    };
  };

  const handlePointerDown = (e) => {
    const s = stateRef.current;
    if (s.finished || s.moving || showPauseRef.current || s.turn !== "player" || s.striker.pocketed) return;
    const pos = getCanvasPos(e);
    s.draggingAim = true;
    s.aimStart = pos;
    s.aimCurrent = pos;
  };

  const handlePointerMove = (e) => {
    const s = stateRef.current;
    if (!s.draggingAim) return;
    s.aimCurrent = getCanvasPos(e);
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (!s.draggingAim) return;
    s.draggingAim = false;

    const dx = s.aimStart.x - s.aimCurrent.x;
    const dy = s.aimStart.y - s.aimCurrent.y;
    const pull = Math.min(95, Math.hypot(dx, dy));
    if (pull < 8) return;

    const angle = Math.atan2(dy, dx);
    const speed = (pull / 95) * 15;
    s.striker.vx = Math.cos(angle) * speed;
    s.striker.vy = Math.sin(angle) * speed;
    s.moving = true;
    setStatusText("Shot fired!");
    playWoodClack(0.28);
  };

  const handleSliderChange = (e) => {
    const val = Math.max(0, Math.min(1, Number(e.target.value)));
    setSliderX(val);
    const s = stateRef.current;
    if (!s.moving && !showPauseRef.current && s.turn === "player" && !s.striker.pocketed) {
      s.striker.x = 92 + val * (340 - 184);
      s.striker.y = PLAYER_BASE_Y;
    }
  };

  return (
    <div
      className="w-full h-full flex flex-col justify-between px-2.5 py-2 relative"
      style={{
        background: "linear-gradient(180deg, #6e1b11 0%, #3d0d08 55%, #260704 100%)"
      }}
    >
      <div className="flex items-start justify-between z-20">
        <div className="flex items-center gap-2">
          <AvatarBadge level={player.level} flag={player.country} />
          <div>
            <div className="text-xs font-extrabold text-white truncate max-w-[85px]">
              {player.username}
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="font-arcade text-base font-bold text-white">{playerScore}</span>
              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-sky-400 to-amber-300 border border-black" />
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div className="text-2xl leading-none drop-shadow">🪙</div>
          <div className="font-arcade text-lg font-bold text-amber-300 text-stroke-dark">
            {formatSpaceNum(potAmount)}
          </div>
        </div>

        <div className="flex items-center gap-2 text-right">
          <div>
            <div className="text-xs font-extrabold text-white truncate max-w-[90px]">
              {opponentName}
            </div>
            <div className="flex items-center justify-end gap-1 mt-0.5">
              <span className="w-4 h-4 rounded-full bg-zinc-900 border border-amber-200/60" />
              <span className="font-arcade text-base font-bold text-white">{aiScore}</span>
            </div>
          </div>
          <AvatarBadge level={opponentInfo?.level || DEFAULT_OPPONENT.level} flag={opponentInfo?.country || DEFAULT_OPPONENT.country} />
        </div>
      </div>

      <div className="mx-auto px-4 py-1 rounded-full bg-black/75 border border-amber-400/40 text-[11px] font-bold text-amber-100 z-20">
        Pot all your pucks to win the match
      </div>

      {chatBubble && (
        <div className="mx-auto px-3 py-1 rounded-2xl bg-amber-100 text-[#2b0905] text-xs font-extrabold shadow-lg z-30">
          💬 {chatBubble}
        </div>
      )}

      <div className="flex-1 flex items-center justify-center my-1">
        <canvas
          ref={canvasRef}
          width={340}
          height={340}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
          className="w-full max-w-[336px] aspect-square rounded-2xl shadow-[0_14px_30px_rgba(0,0,0,0.75)] touch-none"
        />
      </div>

      <div className="space-y-1.5 z-20">
        <div className="wood-panel rounded-full px-3 py-1.5 flex items-center">
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={sliderX}
            onChange={handleSliderChange}
            disabled={turn !== "player" || showPause}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>

        <div className="text-center text-xs font-bold text-amber-100/90">{statusText}</div>

        <div className="flex items-center justify-between pt-0.5">
          <button
            type="button"
            onClick={() => {
              const msgs = ["Nice shot!", "Good luck!", "Oops!", "Well played!"];
              setChatBubble(msgs[Math.floor(Math.random() * msgs.length)]);
              setTimeout(() => setChatBubble(""), 2000);
            }}
            className="w-12 h-12 rounded-full gold-glossy-btn flex items-center justify-center text-lg shadow-lg"
          >
            💬
          </button>

          <button
            type="button"
            onClick={() => setShowPause(true)}
            className="w-12 h-12 rounded-full gold-glossy-btn flex items-center justify-center text-lg font-black text-[#2b0905] shadow-lg"
          >
            ☰
          </button>
        </div>
      </div>

      {showPause && (
        <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center p-5">
          <div className="w-full wood-panel rounded-2xl p-4 text-center space-y-3 border-2 border-amber-400">
            <div className="font-arcade text-xl font-bold text-white">Match Paused</div>
            <button
              type="button"
              onClick={() => setShowPause(false)}
              className="w-full py-2 rounded-xl green-glossy-btn font-arcade text-sm font-bold text-white"
            >
              Resume Match
            </button>
            <button
              type="button"
              onClick={onExitMatch}
              className="w-full py-2 rounded-xl bg-red-700 border border-red-300 font-arcade text-sm font-bold text-white"
            >
              Forfeit & Exit
            </button>
          </div>
        </div>
      )}

      {matchResult && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-5">
          <div className="w-full wood-panel rounded-2xl p-5 text-center space-y-3 border-2 border-amber-300">
            <div className="font-arcade text-2xl font-bold text-amber-300 text-stroke-dark">
              {matchResult === "win" ? "YOU WIN! 🏆" : "MATCH LOST"}
            </div>
            <p className="text-xs font-bold text-white">
              {matchResult === "win"
                ? `You won +${formatSpaceNum(potAmount)} Coins!`
                : "Better luck next match!"}
            </p>
            <button
              type="button"
              onClick={onExitMatch}
              className="w-full py-2.5 rounded-xl gold-glossy-btn font-arcade text-sm font-bold text-[#2b0905]"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function applyXpAndLevel(prevPlayer, addedXp) {
  let level = Number(prevPlayer.level) || 1;
  let xp = (Number(prevPlayer.xp) || 0) + (Number(addedXp) || 0);
  let nextLevelXp = Number(prevPlayer.nextLevelXp) || 10623;

  while (xp >= nextLevelXp) {
    xp -= nextLevelXp;
    level += 1;
    nextLevelXp = Math.round(nextLevelXp * 1.15);
  }

  return { level, xp, nextLevelXp };
}

function App() {
  const [firebaseReady, setFirebaseReady] = useState(Boolean(window.CarromFirebase));
  const [authUser, setAuthUser] = useState(null);
  const [player, setPlayer] = useState(
    window.CarromFirebase?.DEFAULT_PLAYER_DATA || FALLBACK_DEFAULT_PLAYER
  );
  const [toastMsg, setToastMsg] = useState("");

  const [screen, setScreen] = useState("auth");
  const [activeTab, setActiveTab] = useState("Home");
  const [selectedMode, setSelectedMode] = useState("disc");
  const [selectedArena, setSelectedArena] = useState(ARENAS[0]);
  const [opponentInfo, setOpponentInfo] = useState(DEFAULT_OPPONENT);
  const [showProfile, setShowProfile] = useState(false);
  const [showFriends, setShowFriends] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? "" : cur));
    }, 2200);
  };

  useEffect(() => {
    let unsub = () => {};
    let attached = false;

    const attachFirebase = () => {
      if (attached || !window.CarromFirebase) return;
      attached = true;
      setFirebaseReady(true);
      setPlayer((prev) => ({
        ...(window.CarromFirebase.DEFAULT_PLAYER_DATA || FALLBACK_DEFAULT_PLAYER),
        ...prev
      }));

      if (window.CarromFirebase.subscribeToAuth) {
        unsub = window.CarromFirebase.subscribeToAuth(async (user) => {
          setAuthUser(user);
          if (user && window.CarromFirebase.fetchPlayerProfile) {
            const profile = await window.CarromFirebase.fetchPlayerProfile(user.uid).catch(() => null);
            if (profile) {
              setPlayer((prev) => ({ ...prev, ...profile }));
              setScreen((cur) => (cur === "auth" ? "lobby" : cur));
              setActiveTab("Home");
            }
          }
        });
      }
    };

    const onReady = () => attachFirebase();
    window.addEventListener("carrom-firebase-ready", onReady);
    attachFirebase();

    const interval = setInterval(() => {
      if (window.CarromFirebase) {
        attachFirebase();
        clearInterval(interval);
      }
    }, 150);

    return () => {
      clearInterval(interval);
      window.removeEventListener("carrom-firebase-ready", onReady);
      unsub();
    };
  }, []);

  const persistUpdate = (patchOrFn) => {
    setPlayer((prev) => {
      const patch = typeof patchOrFn === "function" ? patchOrFn(prev) : patchOrFn;
      const next = {
        ...prev,
        ...patch,
        stats: patch.stats ? { ...prev.stats, ...patch.stats } : prev.stats
      };
      if (prev.uid && window.CarromFirebase?.syncPlayerProfile) {
        window.CarromFirebase.syncPlayerProfile(prev.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleEnterLobby = (profileData) => {
    setPlayer((prev) => ({ ...prev, ...profileData }));
    setScreen("lobby");
    setActiveTab("Home");
  };

  const handleLogout = async () => {
    if (window.CarromFirebase?.logoutPlayer) {
      await window.CarromFirebase.logoutPlayer().catch(() => {});
    }
    setAuthUser(null);
    setOpponentInfo(DEFAULT_OPPONENT);
    setActiveTab("Home");
    setShowProfile(false);
    setShowFriends(false);
    setScreen("auth");
  };

  const handleStartMatch = (arenaObj, modeName, customOpponent = null) => {
    const fee = arenaObj.entryFee || 200;
    if ((player.coins || 0) < fee) {
      showToast(`Entry fee (${formatSpaceNum(fee)}) සඳහා Coins මදි!`);
      return;
    }
    persistUpdate((prev) => ({
      coins: Math.max(0, (prev.coins || 0) - fee)
    }));
    setOpponentInfo(customOpponent || DEFAULT_OPPONENT);
    setSelectedArena(arenaObj);
    setSelectedMode(modeName);
    setScreen("gameplay");
  };

  const handleMatchEnd = (won, prize) => {
    persistUpdate((prev) => {
      const prevStats = prev.stats || {};
      const gamesPlayed = (prevStats.gamesPlayed || 0) + 1;
      const gamesWon = (prevStats.gamesWon || 0) + (won ? 1 : 0);
      const winStreak = won ? (prevStats.winStreak || 0) + 1 : 0;
      const bestWinStreak = Math.max(prevStats.bestWinStreak || 0, winStreak);
      const totalWinnings = (prevStats.totalWinnings || 0) + (won ? prize : 0);
      const coins = (prev.coins || 0) + (won ? prize : 0);
      const xpState = applyXpAndLevel(prev, won ? 120 : 35);

      return {
        coins,
        ...xpState,
        stats: { gamesPlayed, gamesWon, winStreak, bestWinStreak, totalWinnings }
      };
    });
  };

  const handleBottomTab = (tab) => {
    setActiveTab(tab);
    setShowFriends(false);
    if (tab === "Home") {
      setScreen("lobby");
    } else if (tab === "Friends") {
      setScreen("lobby");
      setShowFriends(true);
    } else if (tab === "Equipment") {
      setScreen("equipment");
    } else if (tab === "Events") {
      setScreen("arena");
    } else if (tab === "Shop") {
      setScreen("shop");
    }
  };

  return (
    <div className="phone-frame relative">
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-amber-300 text-[#2b0905] text-xs font-extrabold shadow-lg border border-[#451a03]">
          {toastMsg}
        </div>
      )}

      {screen === "auth" && (
        <SplashAndAuthScreen
          firebaseReady={firebaseReady}
          authUser={authUser}
          onEnterLobby={handleEnterLobby}
        />
      )}

      {screen === "lobby" && (
        <LobbyScreen
          player={player}
          onSelectMode={(mode) => {
            setSelectedMode(mode);
            setScreen("arena");
          }}
          onOpenProfile={() => setShowProfile(true)}
          onOpenShop={() => {
            setActiveTab("Shop");
            setScreen("shop");
          }}
          onLogout={handleLogout}
          onNotify={showToast}
          onClaimReward={(addCoins, addGems) => {
            persistUpdate((prev) => ({
              coins: (prev.coins || 0) + addCoins,
              gems: (prev.gems || 0) + addGems
            }));
            showToast(`+${formatSpaceNum(addCoins)} Coins • +${addGems} Gems`);
          }}
        />
      )}

      {screen === "arena" && (
        <ArenaSelectionScreen
          player={player}
          mode={selectedMode}
          onBack={() => {
            setActiveTab("Home");
            setScreen("lobby");
          }}
          onStartMatch={(arenaObj, modeName) => handleStartMatch(arenaObj, modeName, DEFAULT_OPPONENT)}
          onOpenShop={() => {
            setActiveTab("Shop");
            setScreen("shop");
          }}
          onOpenProfile={() => setShowProfile(true)}
          onLogout={handleLogout}
        />
      )}

      {screen === "equipment" && (
        <EquipmentScreen
          player={player}
          onEquipStriker={(id) => persistUpdate({ equippedStriker: id })}
          onEquipPuck={(id) => persistUpdate({ equippedPuck: id })}
          onBack={() => {
            setActiveTab("Home");
            setScreen("lobby");
          }}
        />
      )}

      {screen === "shop" && (
        <ShopScreen
          player={player}
          onBuyCoins={(amt) => {
            persistUpdate((prev) => ({ coins: (prev.coins || 0) + amt }));
            showToast(`+${formatSpaceNum(amt)} Coins added!`);
          }}
          onBuyGems={(amt) => {
            persistUpdate((prev) => ({ gems: (prev.gems || 0) + amt }));
            showToast(`+${amt} Gems added!`);
          }}
          onBack={() => {
            setActiveTab("Home");
            setScreen("lobby");
          }}
        />
      )}

      {screen === "gameplay" && (
        <GameplayScreen
          player={player}
          arena={selectedArena}
          mode={selectedMode}
          opponentInfo={opponentInfo}
          onMatchEnd={handleMatchEnd}
          onExitMatch={() => {
            setOpponentInfo(DEFAULT_OPPONENT);
            setActiveTab("Home");
            setScreen("lobby");
          }}
        />
      )}

      {screen !== "auth" && screen !== "gameplay" && (
        <div className="wood-header grid grid-cols-5 px-1 py-1.5 z-30">
          {[
            { id: "Home", icon: "🏠", badge: null },
            { id: "Friends", icon: "👥", badge: "2" },
            { id: "Equipment", icon: "🎯", badge: "27" },
            { id: "Events", icon: "🏆", badge: "8" },
            { id: "Shop", icon: "🛒", badge: null }
          ].map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleBottomTab(t.id)}
                className={`relative py-1 rounded-xl flex flex-col items-center justify-center transition ${
                  isActive
                    ? "bg-gradient-to-b from-[#fde047] to-[#eab308] border border-amber-100 shadow"
                    : "hover:bg-white/5"
                }`}
              >
                {t.badge && (
                  <span className="absolute -top-1 right-2 px-1 min-w-[15px] h-4 rounded-full bg-red-600 border border-white text-[9px] font-black text-white flex items-center justify-center">
                    {t.badge}
                  </span>
                )}
                <span className="text-base leading-none">{t.icon}</span>
                <span
                  className={`text-[10px] font-extrabold mt-0.5 leading-none ${
                    isActive ? "text-[#2b0905]" : "text-amber-100"
                  }`}
                >
                  {t.id}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {showProfile && (
        <ProfileModal
          player={player}
          onClose={() => setShowProfile(false)}
          onEquipStriker={(id) => persistUpdate({ equippedStriker: id })}
          onEquipPuck={(id) => persistUpdate({ equippedPuck: id })}
        />
      )}

      {showFriends && (
        <FriendsModal
          onClose={() => setShowFriends(false)}
          onClaimGift={(addCoins, addGems) => {
            persistUpdate((prev) => ({
              coins: (prev.coins || 0) + addCoins,
              gems: (prev.gems || 0) + addGems
            }));
            showToast(`+${formatSpaceNum(addCoins)} Coins • +${addGems} Gems`);
          }}
          onChallengeFriend={(f) => {
            setShowFriends(false);
            handleStartMatch(ARENAS[0], "disc", {
              name: f.name,
              level: f.level,
              country: f.country
            });
          }}
        />
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
