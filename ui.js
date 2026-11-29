import { STRIKERS, PUCKS, AVATAR_FRAMES, getSafeAvatarSrc } from "./auth.js";

export const ARENAS = [
  {
    id: "paris",
    name: "PARIS",
    subtitle: "Stage",
    theme: "from-[#d97724] via-[#a85214] to-[#6e3209]",
    border: "border-[#f6b93b]",
    badgeBg: "from-[#2758a8] to-[#132f63]",
    landmark: "🏛️",
    prizeCoins: 400,
    entry: 200,
    cp: 30,
    puckCount: 6
  },
  {
    id: "delhi",
    name: "DELHI",
    subtitle: "LOUNGE",
    theme: "from-[#9b27b0] via-[#6a1582] to-[#3f0952]",
    border: "border-[#e056fd]",
    badgeBg: "from-[#00a8ff] to-[#005a8d]",
    landmark: "🪷",
    prizeCoins: 1000,
    entry: 500,
    cp: 30,
    puckCount: 6
  },
  {
    id: "london",
    name: "LONDON",
    subtitle: "PARK",
    theme: "from-[#1e62b5] via-[#134282] to-[#09234a]",
    border: "border-[#70a1ff]",
    badgeBg: "from-[#c23616] to-[#711806]",
    landmark: "🌉",
    prizeCoins: 5000,
    entry: 2500,
    cp: 30,
    puckCount: 9
  }
];

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatSpacedNumber(num) {
  return Math.max(0, Math.floor(Number(num) || 0))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export class SoundEffects {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  play(kind = "hit") {
    if (!this.enabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === "suspended") this.ctx.resume();

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      if (kind === "strike") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(230, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      } else if (kind === "pocket") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(540, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(340 + Math.random() * 60, now);
        osc.frequency.exponentialRampToValueAtTime(135, now + 0.05);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      }

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch (_) {}
  }
}

export const SFX = new SoundEffects();

export const UI = {
  toastTimer: null,

  showToast(msg) {
    const el = document.getElementById("toast-box");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
  },

  openModalHtml(html) {
    const overlay = document.getElementById("modal-overlay");
    const content = document.getElementById("modal-content");
    if (!overlay || !content) return;
    content.innerHTML = html;
    overlay.classList.remove("hidden");
  },

  closeModal() {
    const overlay = document.getElementById("modal-overlay");
    const content = document.getElementById("modal-content");
    if (content) content.innerHTML = "";
    if (overlay) overlay.classList.add("hidden");
  },

  updateTopbar(profile) {
    if (!profile) return;
    const coinsEl = document.getElementById("ui-coins");
    const gemsEl = document.getElementById("ui-gems");
    const lvlEl = document.getElementById("topbar-level-badge");
    const avatarImg = document.getElementById("topbar-avatar-img");
    const frameIcon = document.getElementById("topbar-frame-icon");

    if (coinsEl) coinsEl.textContent = formatSpacedNumber(profile.coins);
    if (gemsEl) gemsEl.textContent = formatSpacedNumber(profile.gems);
    if (lvlEl) lvlEl.textContent = profile.level || 1;
    if (avatarImg) avatarImg.src = getSafeAvatarSrc(profile.avatarSvg, profile.name);

    const frameObj = AVATAR_FRAMES.find((f) => f.id === profile.avatarFrame) || AVATAR_FRAMES[0];
    if (frameIcon) frameIcon.textContent = frameObj.icon;
  },

  showInsufficientCoinsModal({ stage, currentCoins, onClaimFree, onOpenChest, onGoShop }) {
    this.openModalHtml(`
      <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#2e1206] border-[3px] border-amber-400 p-5 text-white text-center space-y-3.5 shadow-2xl">
        <div class="text-4xl">🪙⚠️</div>
        <h3 class="font-lilita text-2xl text-amber-300 tracking-wide">Not Enough Coins!</h3>
        <p class="text-xs text-amber-100/90 leading-relaxed">
          <span class="font-extrabold text-white">${escapeHtml(stage.name)}</span> requires
          <span class="font-extrabold text-amber-300">${formatSpacedNumber(stage.entry)} Coins</span> to enter.<br/>
          Your current balance: <span class="font-extrabold text-rose-300">${formatSpacedNumber(currentCoins)} Coins</span>.
        </p>

        <div class="space-y-2 pt-1">
          <button id="btn-insuff-free" type="button" class="w-full py-2.5 rounded-xl gold-banner-btn font-extrabold text-[#3b1907] text-xs active:scale-95 transition">
            🎁 Claim Free Rewards (+1,000 Coins)
          </button>
          <button id="btn-insuff-chest" type="button" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-700 border border-emerald-200 font-extrabold text-white text-xs active:scale-95 transition">
            🧰 Open Bonus Chest (+750 Coins)
          </button>
          <button id="btn-insuff-shop" type="button" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-sky-500 to-blue-800 border border-sky-300 font-extrabold text-white text-xs active:scale-95 transition">
            🛒 Visit Coin & Gem Shop
          </button>
          <button id="btn-insuff-close" type="button" class="w-full py-2 rounded-xl bg-white/10 text-gray-200 font-bold text-xs">
            Cancel
          </button>
        </div>
      </div>
    `);

    document.getElementById("btn-insuff-free")?.addEventListener("click", () => {
      this.closeModal();
      onClaimFree();
    });
    document.getElementById("btn-insuff-chest")?.addEventListener("click", () => {
      this.closeModal();
      onOpenChest();
    });
    document.getElementById("btn-insuff-shop")?.addEventListener("click", () => {
      this.closeModal();
      onGoShop();
    });
    document.getElementById("btn-insuff-close")?.addEventListener("click", () => this.closeModal());
  },

  renderAuthScreen(viewport, { onLogin, onSignUp, onGuest }) {
    let mode = "login";
    viewport.innerHTML = `
      <div class="flex-1 w-full splash-bg flex flex-col items-center justify-center p-4 overflow-y-auto no-scrollbar">
        <div class="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#2e1507] border-[3px] border-amber-400 p-5 text-white shadow-2xl space-y-4">
          <div class="text-center">
            <div class="text-3xl mb-1">🎯</div>
            <h2 class="font-lilita text-2xl text-amber-300 tracking-wide">Carrom Pool Online</h2>
            <p class="text-xs text-amber-100/80">Sign in to play real-time 1v1 multiplayer matches</p>
          </div>

          <div class="grid grid-cols-2 gap-2 bg-black/35 p-1 rounded-xl">
            <button id="auth-tab-login" type="button" class="py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 text-[#3b1c0b]">Login</button>
            <button id="auth-tab-signup" type="button" class="py-1.5 rounded-lg text-xs font-extrabold text-amber-200">Create Account</button>
          </div>

          <div id="auth-err-box" class="hidden text-xs font-bold text-rose-200 bg-rose-950/80 border border-rose-500/50 rounded-xl px-3 py-2"></div>

          <form id="auth-form" class="space-y-2.5">
            <div id="auth-name-group" class="hidden">
              <label class="block text-[11px] font-bold text-amber-200 mb-1">Player Name</label>
              <input id="auth-input-name" type="text" maxlength="20" placeholder="e.g. Wasana" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white focus:outline-none focus:border-amber-300" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-amber-200 mb-1">Email</label>
              <input id="auth-input-email" type="email" required placeholder="player@carrom.gg" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white focus:outline-none focus:border-amber-300" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-amber-200 mb-1">Password</label>
              <input id="auth-input-pass" type="password" required minlength="6" placeholder="Min 6 characters" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white focus:outline-none focus:border-amber-300" />
            </div>
            <button id="auth-btn-submit" type="submit" class="w-full py-2.5 rounded-xl gold-banner-btn text-[#3b1c0b] font-black text-sm active:scale-95 transition">
              Login & Enter Lobby
            </button>
          </form>

          <div class="pt-2 border-t border-amber-400/20">
            <button id="auth-btn-guest" type="button" class="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-amber-300/40 text-amber-200 font-extrabold text-xs active:scale-95 transition">
              👤 Instant Play as Guest
            </button>
          </div>
        </div>
      </div>
    `;

    const tabLogin = document.getElementById("auth-tab-login");
    const tabSignup = document.getElementById("auth-tab-signup");
    const nameGroup = document.getElementById("auth-name-group");
    const nameInput = document.getElementById("auth-input-name");
    const submitBtn = document.getElementById("auth-btn-submit");
    const errBox = document.getElementById("auth-err-box");

    const setErr = (msg) => {
      if (!msg) {
        errBox.classList.add("hidden");
        errBox.textContent = "";
      } else {
        errBox.textContent = msg;
        errBox.classList.remove("hidden");
      }
    };

    const switchMode = (next) => {
      mode = next;
      const isUp = mode === "signup";
      tabLogin.className = isUp
        ? "py-1.5 rounded-lg text-xs font-extrabold text-amber-200"
        : "py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 text-[#3b1c0b]";
      tabSignup.className = isUp
        ? "py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 text-[#3b1c0b]"
        : "py-1.5 rounded-lg text-xs font-extrabold text-amber-200";
      nameGroup.classList.toggle("hidden", !isUp);
      nameInput.required = isUp;
      submitBtn.textContent = isUp ? "Create Profile & Play" : "Login & Enter Lobby";
      setErr("");
    };

    tabLogin.addEventListener("click", () => switchMode("login"));
    tabSignup.addEventListener("click", () => switchMode("signup"));

    document.getElementById("auth-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      setErr("");
      submitBtn.disabled = true;
      try {
        const email = document.getElementById("auth-input-email").value.trim();
        const pass = document.getElementById("auth-input-pass").value;
        const name = nameInput.value.trim();
        if (mode === "signup") {
          await onSignUp(email, pass, name);
        } else {
          await onLogin(email, pass);
        }
      } catch (err) {
        setErr(err.message || "Authentication error.");
      } finally {
        submitBtn.disabled = false;
      }
    });

    document.getElementById("auth-btn-guest").addEventListener("click", async () => {
      setErr("");
      try {
        await onGuest();
      } catch (err) {
        setErr(err.message || "Guest login failed.");
      }
    });
  },

  renderLobby(viewport, { chests, onSelectMode, onClaimFree, onOpenChest, onNavigate }) {
    viewport.innerHTML = `
      <div class="relative flex-1 w-full skyline-bg flex flex-col justify-between px-3 py-2.5 overflow-y-auto no-scrollbar">
        <div class="relative z-10 w-full max-w-xl mx-auto grid grid-cols-3 gap-2">
          <button id="lobby-free-reward" type="button" class="wood-mini-card rounded-xl p-2 flex flex-col items-center justify-center relative active:scale-95 transition">
            <span class="absolute -top-1.5 -right-1 bg-[#e84118] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-white shadow">!</span>
            <div class="text-sm leading-none mb-0.5">🪙💎</div>
            <span class="text-[11px] font-bold text-[#ffeaa7] leading-tight text-center">Free Rewards</span>
            <span class="text-[10px] text-emerald-300 font-bold">Collect Now!</span>
          </button>

          <button id="lobby-quick-carrom" type="button" class="wood-mini-card rounded-xl p-2 flex flex-col items-center justify-center active:scale-95 transition">
            <div class="text-sm leading-none mb-0.5">🎯</div>
            <span class="text-[11px] font-bold text-[#ffeaa7] leading-tight text-center">Quick 1v1</span>
            <span class="text-[10px] text-white/90">Live / AI</span>
          </button>

          <button id="lobby-private-room" type="button" class="wood-mini-card rounded-xl p-2 flex flex-col items-center justify-center active:scale-95 transition">
            <div class="text-sm leading-none mb-0.5">🔑</div>
            <span class="text-[11px] font-bold text-[#ffeaa7] leading-tight text-center">Private Room</span>
            <span class="text-[10px] text-cyan-300 font-bold">Create / Join</span>
          </button>
        </div>

        <div class="relative z-10 w-full max-w-xl mx-auto flex items-center justify-between my-auto py-2 gap-1.5">
          <div class="flex flex-col space-y-2.5 w-14 sm:w-16 shrink-0">
            <button id="lobby-side-gift" type="button" class="relative flex flex-col items-center active:scale-90 transition">
              <span class="text-2xl drop-shadow">🎁</span>
              <span class="text-[9px] font-bold text-amber-200">Bonus</span>
            </button>
            <button id="lobby-side-events" type="button" class="flex flex-col items-center bg-[#5c1911]/85 border border-orange-400 rounded-lg py-1.5 px-1 active:scale-90">
              <span class="text-[8px] font-bold text-yellow-300 leading-tight text-center">STRIKERS<br>Fever</span>
            </button>
            <button id="lobby-side-equip" type="button" class="flex flex-col items-center bg-[#1e3799]/85 border border-cyan-400 rounded-lg py-1.5 px-1 active:scale-90">
              <span class="text-[8px] font-bold text-cyan-200 leading-tight text-center">GEAR<br>Upgrade</span>
            </button>
          </div>

          <div class="flex-1 max-w-sm px-1.5 sm:px-2.5 flex flex-col space-y-3 min-w-0">
            <button id="lobby-collect-banner" type="button" class="gold-banner-btn w-full py-2.5 px-3 rounded-xl flex items-center justify-center space-x-2 active:translate-y-0.5 transition">
              <span class="w-6 h-6 rounded-md bg-[#4834d4] border border-white flex items-center justify-center text-xs shadow shrink-0">🛡️</span>
              <span class="font-bold text-sm sm:text-base text-[#4a2305] truncate">Collect Daily Rewards</span>
            </button>

            <button data-mode="Disc Pool" type="button" class="lobby-mode-btn mode-btn-frame w-full text-left active:scale-95 transition">
              <div class="mode-btn-blue rounded-xl px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-sky-200 uppercase">1v1 Online</div>
                  <div class="text-lg sm:text-xl font-extrabold text-white drop-shadow leading-tight truncate">Play Disc Pool</div>
                </div>
                <div class="w-12 h-10 rounded-lg bg-[#d4a373] border-2 border-[#5c3219] transform -rotate-6 shadow-md flex items-center justify-center shrink-0">
                  <div class="w-3.5 h-3.5 rounded-full bg-blue-500 border border-white"></div>
                  <div class="w-3.5 h-3.5 rounded-full bg-slate-900 border border-white ml-1"></div>
                </div>
              </div>
            </button>

            <button data-mode="Carrom" type="button" class="lobby-mode-btn mode-btn-frame w-full text-left active:scale-95 transition">
              <div class="mode-btn-green rounded-xl px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-emerald-200 uppercase">Red Queen Rules</div>
                  <div class="text-lg sm:text-xl font-extrabold text-white drop-shadow leading-tight truncate">Play Carrom</div>
                </div>
                <div class="w-12 h-10 rounded-lg bg-[#d4a373] border-2 border-[#5c3219] transform -rotate-6 shadow-md flex items-center justify-center shrink-0">
                  <div class="w-3.5 h-3.5 rounded-full bg-rose-600 border border-amber-200"></div>
                </div>
              </div>
            </button>

            <button data-mode="Freestyle" type="button" class="lobby-mode-btn mode-btn-frame w-full text-left active:scale-95 transition">
              <div class="mode-btn-gold rounded-xl px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-amber-950 uppercase">Any Puck Points</div>
                  <div class="text-lg sm:text-xl font-extrabold text-white drop-shadow leading-tight truncate">Play Freestyle</div>
                </div>
                <div class="w-12 h-10 rounded-lg bg-[#d4a373] border-2 border-[#5c3219] transform -rotate-6 shadow-md flex items-center justify-center shrink-0">
                  <span class="bg-rose-600 text-white text-[9px] font-black px-1 rounded border border-white">+3</span>
                </div>
              </div>
            </button>
          </div>

          <div class="flex flex-col space-y-2.5 w-14 sm:w-16 shrink-0">
            <button id="lobby-side-shop" type="button" class="flex flex-col items-center bg-black/45 border border-amber-400/50 rounded-lg py-1.5 px-1 active:scale-90">
              <span class="text-sm">💠</span>
              <span class="text-[8px] font-bold text-amber-200 leading-tight text-center">ROYAL<br>SHOP</span>
            </button>
            <button id="lobby-side-friends" type="button" class="flex flex-col items-center bg-[#1e3799]/85 border border-amber-400 rounded-lg py-1.5 px-1 active:scale-90">
              <span class="text-sm">⚔️</span>
              <span class="text-[8px] font-black text-amber-200">1v1 DUEL</span>
            </button>
          </div>
        </div>

        <div class="relative z-10 w-full max-w-xl mx-auto grid grid-cols-4 gap-2 pt-1">
          ${chests
            .map(
              (c) => `
            <button data-chest="${c.id}" type="button" class="lobby-chest-btn chest-slot rounded-xl overflow-hidden flex flex-col items-center active:scale-95 transition">
              <div class="w-full bg-gradient-to-b ${c.opened ? "from-slate-600 to-slate-800" : "from-[#2980b9] to-[#1c5980]"} py-1 text-center border-b border-[#74b9ff]">
                <div class="text-[9px] font-extrabold text-white leading-tight">${c.opened ? "Opened" : "Tap to<br>Open"}</div>
              </div>
              <div class="py-2 flex items-center justify-center">
                <div class="w-11 h-8 rounded bg-gradient-to-b ${c.color} border-2 border-[#f6b93b] shadow-md flex items-center justify-center">
                  <span class="text-xs">${c.opened ? "✓" : "🧰"}</span>
                </div>
              </div>
              <div class="pb-1.5 text-[10px] font-bold text-gray-200">${c.type}</div>
            </button>
          `
            )
            .join("")}
        </div>
      </div>
    `;

    document.getElementById("lobby-free-reward")?.addEventListener("click", onClaimFree);
    document.getElementById("lobby-side-gift")?.addEventListener("click", onClaimFree);
    document.getElementById("lobby-collect-banner")?.addEventListener("click", onClaimFree);
    document.getElementById("lobby-quick-carrom")?.addEventListener("click", () => onSelectMode("Carrom"));
    document.getElementById("lobby-private-room")?.addEventListener("click", () => onNavigate("friends"));
    document.getElementById("lobby-side-events")?.addEventListener("click", () => onNavigate("events"));
    document.getElementById("lobby-side-equip")?.addEventListener("click", () => onNavigate("equipment"));
    document.getElementById("lobby-side-shop")?.addEventListener("click", () => onNavigate("shop"));
    document.getElementById("lobby-side-friends")?.addEventListener("click", () => onNavigate("friends"));

    viewport.querySelectorAll(".lobby-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => onSelectMode(btn.dataset.mode));
    });

    viewport.querySelectorAll(".lobby-chest-btn").forEach((btn) => {
      btn.addEventListener("click", () => onOpenChest(Number(btn.dataset.chest)));
    });
  },

  renderStages(viewport, { mode, onBack, onSelectStage }) {
    viewport.innerHTML = `
      <div class="relative flex-1 w-full crimson-bg flex flex-col justify-between py-3 overflow-hidden">
        <div class="px-4 w-full max-w-xl mx-auto">
          <div class="w-full rounded-2xl bg-gradient-to-r from-[#3c1e8c] via-[#5a28b8] to-[#3c1e8c] border-2 border-[#8c64e6] px-3 py-2 flex items-center justify-between shadow-lg">
            <div>
              <div class="text-xs font-extrabold text-amber-300 uppercase tracking-wider">${escapeHtml(mode)} Matchmaking</div>
              <div class="text-[11px] text-white/90">Select an arena to pair with an online player or AI</div>
            </div>
            <span class="px-2.5 py-1 rounded-xl bg-black/35 border border-amber-400/50 text-xs font-extrabold text-amber-300">LIVE 1v1</span>
          </div>
        </div>

        <div class="flex-1 flex items-center justify-start md:justify-center overflow-x-auto no-scrollbar px-6 space-x-4 snap-x snap-mandatory py-2">
          ${ARENAS.map(
            (arena) => `
            <div data-stage-id="${arena.id}" class="stage-card snap-center shrink-0 w-[275px] rounded-2xl bg-gradient-to-b ${arena.theme} border-[3px] ${arena.border} shadow-[0_12px_25px_rgba(0,0,0,0.75)] flex flex-col items-center pt-3 pb-0 relative cursor-pointer active:scale-95 transition">
              <div class="text-5xl -mt-7 mb-1 drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]">${arena.landmark}</div>
              <div class="px-6 py-1.5 rounded-xl bg-gradient-to-b ${arena.badgeBg} border-2 border-[#f6b93b] shadow-md text-center mb-2">
                <div class="font-lilita text-2xl tracking-wider text-white leading-none">${arena.name}</div>
                <div class="text-xs font-extrabold text-amber-300 uppercase tracking-widest">${arena.subtitle}</div>
              </div>
              <div class="w-full bg-black/30 py-1 text-center text-xs font-bold text-amber-200 border-y border-white/15">
                Winner Prize (${escapeHtml(mode)})
              </div>
              <div class="grid grid-cols-3 gap-2 w-full px-3 py-2.5 text-center">
                <div class="flex flex-col items-center">
                  <span class="text-base">🪙</span>
                  <span class="text-[11px] font-extrabold text-white">${formatSpacedNumber(arena.prizeCoins)}</span>
                </div>
                <div class="flex flex-col items-center">
                  <span class="text-base">🛡️</span>
                  <span class="text-[11px] font-extrabold text-white">+${arena.cp} CP</span>
                </div>
                <div class="flex flex-col items-center">
                  <span class="text-base">🎯</span>
                  <span class="text-[11px] font-extrabold text-white">${arena.puckCount} Pucks</span>
                </div>
              </div>
              <div class="w-full py-2.5 px-3 text-center bg-black/25 border-t border-white/10">
                <div class="text-sm font-extrabold text-white">Entry Fee: <span class="text-amber-300">${formatSpacedNumber(arena.entry)}</span> 🪙</div>
              </div>
              <div class="w-4/5 -mb-3 py-1.5 px-3 rounded-b-xl bg-gradient-to-b from-[#ffeaa7] to-[#f39c12] text-[#4a2305] text-center shadow-md border border-white">
                <div class="text-xs font-black">TAP TO FIND MATCH</div>
              </div>
            </div>
          `
          ).join("")}
        </div>

        <div class="px-4 pt-2 w-full max-w-xl mx-auto flex items-center justify-between">
          <button id="btn-stages-back" type="button" class="w-12 h-10 rounded-xl wood-circle-btn flex items-center justify-center text-white text-xl font-black shadow-lg active:scale-90 transition">
            ⬅
          </button>
          <span class="text-xs text-amber-200/80 font-semibold">Real-time Firebase RTDB + Smart AI</span>
        </div>
      </div>
    `;

    document.getElementById("btn-stages-back")?.addEventListener("click", onBack);
    viewport.querySelectorAll(".stage-card").forEach((card) => {
      card.addEventListener("click", () => {
        const stage = ARENAS.find((a) => a.id === card.dataset.stageId);
        if (stage) onSelectStage(stage);
      });
    });
  },

  renderMatchmakingOverlay({ stage, mode, statusText, roomCode = null, onCancel }) {
    this.openModalHtml(`
      <div class="rounded-3xl bg-gradient-to-b from-[#5e2912] to-[#260d04] border-[3px] border-amber-400 p-6 text-center space-y-4 shadow-2xl">
        <div class="relative w-16 h-16 mx-auto flex items-center justify-center">
          <div class="absolute inset-0 rounded-full border-4 border-transparent border-t-amber-300 border-r-amber-300 animate-spin"></div>
          <span class="text-2xl">🎯</span>
        </div>
        <div>
          <div class="font-lilita text-2xl text-amber-300">${escapeHtml(stage?.name || "ONLINE ARENA")}</div>
          <div class="text-xs font-bold text-amber-100/85 mt-0.5">${escapeHtml(mode)} • Prize: ${formatSpacedNumber(stage?.prizeCoins || 400)} 🪙</div>
        </div>
        ${
          roomCode
            ? `<div class="bg-black/45 border border-amber-400/50 rounded-2xl py-2.5 px-4">
                <div class="text-[10px] uppercase tracking-widest text-amber-200/80">Share Private Room Code</div>
                <div class="font-lilita text-2xl tracking-[0.25em] text-emerald-300 mt-0.5">${escapeHtml(roomCode)}</div>
              </div>`
            : ""
        }
        <p id="mm-status-text" class="text-xs font-bold text-white bg-black/35 py-2 px-3 rounded-xl border border-white/10">
          ${escapeHtml(statusText)}
        </p>
        <button id="btn-cancel-mm" type="button" class="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs active:scale-95 transition">
          Cancel Search
        </button>
      </div>
    `);

    document.getElementById("btn-cancel-mm")?.addEventListener("click", onCancel);
  },

  renderGameHud(viewport, { myMeta, oppMeta, mode, prizeCoins }) {
    const oppFrameClass = oppMeta?.avatarFrame || "frame-default";
    const myFrameClass = myMeta?.avatarFrame || "frame-default";

    viewport.innerHTML = `
      <div class="relative flex-1 w-full crimson-bg flex flex-col justify-between py-2.5 px-3 select-none overflow-hidden">
        <div class="w-full max-w-xl mx-auto flex items-center justify-between z-20 shrink-0 gap-1.5">
          <div class="flex items-center space-x-1.5 min-w-0 flex-1">
            <div id="hud-p1-frame" class="relative w-11 h-11 rounded-xl p-0.5 ${myFrameClass} ring-2 ring-emerald-400 shadow-lg shrink-0">
              <img id="hud-p1-avatar" src="${getSafeAvatarSrc(myMeta?.avatarSvg, myMeta?.name)}" alt="You" class="w-full h-full rounded-[10px] object-cover bg-amber-950" />
              <span id="queen-badge-me" class="hidden absolute -top-1.5 -right-1.5 px-1 rounded-full bg-rose-600 text-[9px] font-black text-white border border-amber-200 shadow">👑Q</span>
            </div>
            <div class="min-w-0">
              <div class="text-[11px] font-extrabold text-white drop-shadow truncate">${escapeHtml(myMeta?.name || "You")}</div>
              <div class="flex items-center space-x-1 mt-0.5">
                <span id="hud-my-score" class="text-base font-black text-white leading-none drop-shadow">0</span>
                <span class="w-3.5 h-3.5 rounded-full bg-gradient-to-r from-sky-500 via-amber-300 to-sky-500 border border-white inline-block shadow shrink-0"></span>
                <span id="hud-my-rem" class="text-[9px] font-bold text-amber-200/85 whitespace-nowrap"></span>
              </div>
            </div>
          </div>

          <div class="flex flex-col items-center shrink-0 bg-black/45 backdrop-blur-sm px-2.5 py-1 rounded-2xl border border-amber-400/35 shadow-inner">
            <div class="flex items-center space-x-1">
              <span class="text-base leading-none drop-shadow">🪙</span>
              <span class="text-sm font-black text-amber-300 tracking-wide drop-shadow whitespace-nowrap">${formatSpacedNumber(prizeCoins)}</span>
            </div>
            <div class="text-[9px] font-extrabold text-amber-100/90 uppercase tracking-wider whitespace-nowrap">${escapeHtml(mode)}</div>
          </div>

          <div class="flex items-center justify-end space-x-1.5 min-w-0 flex-1">
            <div class="text-right min-w-0">
              <div id="hud-p2-name" class="text-[11px] font-extrabold text-white drop-shadow truncate">${escapeHtml(oppMeta?.name || "Opponent")}</div>
              <div class="flex items-center justify-end space-x-1 mt-0.5">
                <span id="hud-opp-rem" class="text-[9px] font-bold text-amber-200/85 whitespace-nowrap"></span>
                <span class="w-3.5 h-3.5 rounded-full bg-gradient-to-b from-slate-600 to-slate-950 border border-slate-300 inline-block shadow shrink-0"></span>
                <span id="hud-opp-score" class="text-base font-black text-white leading-none drop-shadow">0</span>
              </div>
            </div>
            <div id="hud-p2-frame" class="relative w-11 h-11 rounded-xl p-0.5 ${oppFrameClass} shadow-lg shrink-0">
              <img id="hud-p2-avatar" src="${getSafeAvatarSrc(oppMeta?.avatarSvg, oppMeta?.name)}" alt="Opponent" class="w-full h-full rounded-[10px] object-cover bg-amber-950" />
              <span id="queen-badge-opp" class="hidden absolute -top-1.5 -left-1.5 px-1 rounded-full bg-rose-600 text-[9px] font-black text-white border border-amber-200 shadow">👑Q</span>
            </div>
          </div>
        </div>

        <div id="board-wrapper" class="relative mx-auto my-auto flex items-center justify-center w-full flex-1 min-h-0">
          <canvas id="carrom-canvas" class="rounded-[24px] shadow-[0_20px_42px_rgba(0,0,0,0.92)] touch-none max-w-full max-h-full aspect-square"></canvas>
          <div id="chat-bubble" class="hidden absolute top-2 left-4 bg-gradient-to-b from-white to-amber-50 text-gray-900 font-extrabold text-xs px-3.5 py-1.5 rounded-2xl shadow-xl border-2 border-amber-400 animate-bounce z-30"></div>
        </div>

        <div class="w-full max-w-[320px] mx-auto my-1.5 z-20 shrink-0">
          <div id="striker-slider-track" class="relative h-8 rounded-full bg-gradient-to-b from-[#3b1c0c] via-[#5c2f16] to-[#3b1c0c] border-2 border-amber-500/60 shadow-[inset_0_3px_8px_rgba(0,0,0,0.8)] flex items-center px-1 cursor-pointer touch-none">
            <div id="striker-slider-knob" class="w-7 h-7 rounded-full bg-gradient-to-tr from-[#ff2e4c] via-[#ff9f1a] to-[#fff5c0] border-2 border-white shadow-[0_0_10px_rgba(255,159,26,0.85)] flex items-center justify-center pointer-events-none transition-transform duration-75" style="transform: translateX(0px);">
              <div class="w-3.5 h-3.5 rounded-full bg-slate-900 border border-amber-200 flex items-center justify-center">
                <div class="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="w-full max-w-xl mx-auto flex items-center justify-between z-20 pt-1 shrink-0 gap-2">
          <button id="btn-game-chat" type="button" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#fff0b3] via-[#f6b93b] to-[#d97706] border-2 border-white shadow-[0_0_16px_rgba(246,185,59,0.65)] flex items-center justify-center text-[#4a2305] font-black text-lg active:scale-90 transition shrink-0">
            💬
          </button>

          <div id="turn-status-pill" class="bg-black/85 text-white text-xs font-bold px-4 py-2 rounded-full border border-white/15 shadow-lg text-center truncate">
            Preparing match...
          </div>

          <button id="btn-game-menu" type="button" class="w-12 h-12 rounded-full bg-gradient-to-b from-[#fff0b3] via-[#f6b93b] to-[#d97706] border-2 border-white shadow-[0_0_16px_rgba(246,185,59,0.65)] flex items-center justify-center text-[#4a2305] font-black text-xl active:scale-90 transition shrink-0">
            ≡
          </button>
        </div>

        <div id="chat-drawer" class="hidden absolute bottom-16 left-3 bg-[#3d1e0d]/95 backdrop-blur-md border-2 border-amber-400 rounded-2xl p-2.5 grid grid-cols-2 gap-1.5 z-30 shadow-2xl">
          ${["Well played!", "Nice shot! 🔥", "Oops! 😅", "Good luck!", "Cover Queen! 👑", "Thanks! 🙌"]
            .map(
              (msg) =>
                `<button type="button" data-chat="${escapeHtml(msg)}" class="quick-chat-item bg-[#5c3018] hover:bg-[#7a4222] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg text-left transition">${escapeHtml(msg)}</button>`
            )
            .join("")}
        </div>
      </div>
    `;
  },

  renderFriendsScreen(
    viewport,
    {
      allUsers,
      friendIds,
      friendRequests,
      invites,
      onCreateRoom,
      onJoinRoom,
      onSendFriendRequest,
      onAcceptFriendRequest,
      onDeclineFriendRequest,
      onRemoveFriend,
      onChallengeUser,
      onAcceptInvite,
      onDeclineInvite
    }
  ) {
    const friendSet = new Set(friendIds || []);
    const friendsList = (allUsers || []).filter((u) => friendSet.has(u.uid));
    const onlinePlayers = (allUsers || []).filter((u) => u.online);

    viewport.innerHTML = `
      <div class="flex-1 w-full overflow-y-auto no-scrollbar p-3.5 space-y-3 crimson-bg">
        <div class="w-full max-w-2xl mx-auto space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="font-lilita text-2xl text-amber-300">Friends & Private Rooms</h2>
            <span class="text-xs font-bold text-emerald-300">${friendsList.length} Friends • ${onlinePlayers.length} Online</span>
          </div>

          <!-- Private Room Card -->
          <div class="wood-mini-card rounded-2xl p-3 space-y-2.5">
            <div class="text-xs font-extrabold text-amber-200">Play 1v1 with a Friend via Room Code</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button id="btn-create-private" type="button" class="py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-700 border border-emerald-200 text-white font-black text-xs shadow active:scale-95">
                ➕ Create Room
              </button>
              <div class="flex gap-1.5">
                <input id="input-join-code" type="text" maxlength="6" placeholder="CODE" class="w-full px-2.5 py-2 rounded-xl bg-black/50 border border-amber-400/40 text-xs font-black uppercase text-center text-amber-200 focus:outline-none" />
                <button id="btn-join-private" type="button" class="px-4 rounded-xl gold-banner-btn text-[#3b1907] font-black text-xs active:scale-95 shrink-0">
                  Join
                </button>
              </div>
            </div>
          </div>

          <!-- Incoming Match Challenges -->
          ${
            invites.length > 0
              ? `<div class="space-y-2">
                  <div class="text-xs font-extrabold text-rose-300 uppercase tracking-wider">Incoming Match Challenges (${invites.length})</div>
                  ${invites
                    .map(
                      (inv) => `
                    <div class="rounded-2xl bg-black/55 border-2 border-amber-400 p-3 flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        <img src="${getSafeAvatarSrc(inv.fromAvatarSvg, inv.fromName)}" class="w-10 h-10 rounded-xl border border-amber-300 object-cover shrink-0" />
                        <div class="min-w-0">
                          <div class="text-xs font-extrabold text-white truncate">${escapeHtml(inv.fromName)} (Lv.${inv.fromLevel || 1})</div>
                          <div class="text-[10px] text-amber-300">${escapeHtml(inv.mode)} • ${escapeHtml(inv.stageName)}</div>
                        </div>
                      </div>
                      <div class="flex gap-1.5 shrink-0">
                        <button data-inv-id="${inv.inviteId}" type="button" class="btn-accept-inv px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-extrabold text-xs">Accept</button>
                        <button data-inv-id="${inv.inviteId}" type="button" class="btn-decline-inv px-2.5 py-1.5 rounded-xl bg-rose-600 text-white font-extrabold text-xs">✕</button>
                      </div>
                    </div>
                  `
                    )
                    .join("")}
                </div>`
              : ""
          }

          <!-- Incoming Friend Requests -->
          ${
            friendRequests.length > 0
              ? `<div class="space-y-2">
                  <div class="text-xs font-extrabold text-amber-300 uppercase tracking-wider">Friend Requests (${friendRequests.length})</div>
                  ${friendRequests
                    .map(
                      (req) => `
                    <div class="rounded-2xl bg-black/50 border border-amber-400/50 p-2.5 flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        <div class="w-9 h-9 rounded-xl p-0.5 ${req.fromFrame || "frame-default"} shrink-0">
                          <img src="${getSafeAvatarSrc(req.fromAvatarSvg, req.fromName)}" class="w-full h-full rounded-[9px] object-cover" />
                        </div>
                        <div class="min-w-0">
                          <div class="text-xs font-extrabold text-white truncate">${escapeHtml(req.fromName)}</div>
                          <div class="text-[10px] text-amber-200/80">Lv.${req.fromLevel || 1} • Wants to be friends</div>
                        </div>
                      </div>
                      <div class="flex gap-1.5 shrink-0">
                        <button data-from-uid="${req.fromUid}" type="button" class="btn-accept-freq px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-extrabold text-xs">Accept</button>
                        <button data-from-uid="${req.fromUid}" type="button" class="btn-decline-freq px-2.5 py-1.5 rounded-xl bg-rose-600 text-white font-extrabold text-xs">✕</button>
                      </div>
                    </div>
                  `
                    )
                    .join("")}
                </div>`
              : ""
          }

          <!-- Friends List -->
          <div class="space-y-2">
            <div class="text-xs font-extrabold text-amber-200 uppercase tracking-wider">My Friends (${friendsList.length})</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${
                friendsList
                  .map(
                    (f) => `
                  <div class="wood-mini-card rounded-2xl p-2.5 flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <div class="w-10 h-10 rounded-xl p-0.5 ${f.avatarFrame || "frame-default"} shrink-0">
                        <img src="${getSafeAvatarSrc(f.avatarSvg, f.name)}" class="w-full h-full rounded-[10px] object-cover" />
                      </div>
                      <div class="min-w-0">
                        <div class="text-xs font-extrabold text-white truncate">${escapeHtml(f.name)}</div>
                        <div class="text-[10px] text-amber-200/80">Lv.${f.level || 1} • ${f.online ? "🟢 Online" : "⚪ Offline"}</div>
                      </div>
                    </div>
                    <div class="flex gap-1 shrink-0">
                      <button data-uid="${f.uid}" type="button" class="btn-challenge-user px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-700 border border-emerald-200 text-white font-extrabold text-[11px] active:scale-95">
                        Duel
                      </button>
                      <button data-uid="${f.uid}" type="button" class="btn-remove-friend px-2 py-1.5 rounded-xl bg-white/10 text-rose-200 font-bold text-[11px] active:scale-95">
                        ✕
                      </button>
                    </div>
                  </div>
                `
                  )
                  .join("") || `<div class="col-span-full text-center text-xs text-amber-200/70 py-3 bg-black/25 rounded-xl">No friends added yet. Search players below and send a Friend Request!</div>`
              }
            </div>
          </div>

          <!-- Search & Discover Players -->
          <div class="space-y-2 pt-1">
            <div class="text-xs font-extrabold text-amber-200 uppercase tracking-wider">Discover & Search Players</div>
            <input id="friend-search-input" type="text" placeholder="Search by name or @handle..." class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-xs text-white focus:outline-none" />
            <div id="friends-player-list" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${
                (allUsers || [])
                  .map((u) => {
                    const isFriend = friendSet.has(u.uid);
                    return `
                  <div data-search="${escapeHtml(`${u.name} ${u.handle || ""}`.toLowerCase())}" class="friend-row wood-mini-card rounded-2xl p-2.5 flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <div class="w-10 h-10 rounded-xl p-0.5 ${u.avatarFrame || "frame-default"} shrink-0">
                        <img src="${getSafeAvatarSrc(u.avatarSvg, u.name)}" class="w-full h-full rounded-[10px] object-cover" />
                      </div>
                      <div class="min-w-0">
                        <div class="text-xs font-extrabold text-white truncate">${escapeHtml(u.name)}</div>
                        <div class="text-[10px] text-amber-200/80 truncate">Lv.${u.level || 1} • ${u.online ? "🟢 Online" : "⚪ Offline"}</div>
                      </div>
                    </div>
                    <div class="flex gap-1 shrink-0">
                      ${
                        isFriend
                          ? `<button data-uid="${u.uid}" type="button" class="btn-challenge-user px-3 py-1.5 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-700 text-white font-extrabold text-[11px] active:scale-95">Challenge</button>`
                          : `<button data-uid="${u.uid}" type="button" class="btn-add-friend px-3 py-1.5 rounded-xl gold-banner-btn text-[#3b1907] font-extrabold text-[11px] active:scale-95">+ Add</button>`
                      }
                    </div>
                  </div>
                `;
                  })
                  .join("") || `<div class="col-span-full text-center text-xs text-amber-200/70 py-4">No other players found.</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-create-private")?.addEventListener("click", onCreateRoom);
    document.getElementById("btn-join-private")?.addEventListener("click", () => {
      const code = document.getElementById("input-join-code")?.value || "";
      onJoinRoom(code);
    });

    document.getElementById("friend-search-input")?.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      viewport.querySelectorAll(".friend-row").forEach((row) => {
        row.classList.toggle("hidden", q && !row.dataset.search.includes(q));
      });
    });

    viewport.querySelectorAll(".btn-add-friend").forEach((btn) => {
      btn.addEventListener("click", () => onSendFriendRequest(btn.dataset.uid));
    });

    viewport.querySelectorAll(".btn-accept-freq").forEach((btn) => {
      btn.addEventListener("click", () => onAcceptFriendRequest(btn.dataset.fromUid));
    });

    viewport.querySelectorAll(".btn-decline-freq").forEach((btn) => {
      btn.addEventListener("click", () => onDeclineFriendRequest(btn.dataset.fromUid));
    });

    viewport.querySelectorAll(".btn-remove-friend").forEach((btn) => {
      btn.addEventListener("click", () => onRemoveFriend(btn.dataset.uid));
    });

    viewport.querySelectorAll(".btn-challenge-user").forEach((btn) => {
      btn.addEventListener("click", () => onChallengeUser(btn.dataset.uid));
    });

    viewport.querySelectorAll(".btn-accept-inv").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inv = invites.find((i) => i.inviteId === btn.dataset.invId);
        if (inv) onAcceptInvite(inv);
      });
    });

    viewport.querySelectorAll(".btn-decline-inv").forEach((btn) => {
      btn.addEventListener("click", () => onDeclineInvite(btn.dataset.invId));
    });
  },

  renderProfileScreen(viewport, { profile, onEditProfile, onSelectFrame, onLogout }) {
    const winRate =
      profile.gamesPlayed > 0 ? Math.round((profile.gamesWon / profile.gamesPlayed) * 100) : 0;
    const xpPct = Math.min(100, Math.round(((profile.xp || 0) / (profile.nextLevelXp || 1000)) * 100));

    viewport.innerHTML = `
      <div class="flex-1 w-full overflow-y-auto no-scrollbar p-4 crimson-bg">
        <div class="w-full max-w-xl mx-auto space-y-3.5">
          <div class="rounded-3xl bg-black/45 border-2 border-amber-400/60 p-4 space-y-3">
            <div class="flex items-center gap-3">
              <div class="w-16 h-16 rounded-2xl p-0.5 ${profile.avatarFrame || "frame-default"} shrink-0">
                <img src="${getSafeAvatarSrc(profile.avatarSvg, profile.name)}" class="w-full h-full rounded-[14px] object-cover" />
              </div>
              <div class="flex-1 min-w-0">
                <div class="text-lg font-black text-amber-300 truncate">${escapeHtml(profile.name)}</div>
                <div class="text-[11px] text-amber-100/75 truncate">ID: ${escapeHtml(profile.handle || profile.uid?.slice(0, 8))} • Level ${profile.level}</div>
                <div class="mt-1.5 w-full h-3 rounded-full bg-black/60 border border-amber-400/40 overflow-hidden relative">
                  <div class="h-full bg-gradient-to-r from-amber-400 to-yellow-300" style="width: ${xpPct}%"></div>
                  <span class="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white">${profile.xp} / ${profile.nextLevelXp} XP</span>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="bg-black/40 rounded-xl p-2 border border-amber-400/20">
                <div class="text-[10px] text-amber-200/75">Games Won</div>
                <div class="text-sm font-black text-emerald-300">${profile.gamesWon} / ${profile.gamesPlayed}</div>
              </div>
              <div class="bg-black/40 rounded-xl p-2 border border-amber-400/20">
                <div class="text-[10px] text-amber-200/75">Win Rate</div>
                <div class="text-sm font-black text-amber-300">${winRate}%</div>
              </div>
              <div class="bg-black/40 rounded-xl p-2 border border-amber-400/20">
                <div class="text-[10px] text-amber-200/75">Win Streak</div>
                <div class="text-sm font-black text-cyan-300">${profile.winStreak} 🔥</div>
              </div>
            </div>
          </div>

          <div class="wood-mini-card rounded-2xl p-3 space-y-2">
            <div class="text-xs font-extrabold text-amber-300">Avatar Frames</div>
            <div class="grid grid-cols-2 gap-2">
              ${AVATAR_FRAMES.map(
                (f) => `
                <button data-frame="${f.id}" type="button" class="btn-select-frame p-2 rounded-xl border ${profile.avatarFrame === f.id ? "border-amber-300 bg-amber-400/20" : "border-white/15 bg-black/30"} flex items-center gap-2 text-left">
                  <span class="w-7 h-7 rounded-lg ${f.id} flex items-center justify-center text-xs shrink-0">${f.icon}</span>
                  <span class="text-xs font-bold text-white truncate">${escapeHtml(f.name)}</span>
                </button>
              `
              ).join("")}
            </div>
          </div>

          <div class="flex gap-2">
            <button id="btn-prof-edit" type="button" class="flex-1 py-2.5 rounded-xl gold-banner-btn text-[#3b1c0b] font-black text-xs">
              Edit Display Name
            </button>
            <button id="btn-prof-logout" type="button" class="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs">
              Logout / Switch
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-prof-edit")?.addEventListener("click", onEditProfile);
    document.getElementById("btn-prof-logout")?.addEventListener("click", onLogout);
    viewport.querySelectorAll(".btn-select-frame").forEach((btn) => {
      btn.addEventListener("click", () => onSelectFrame(btn.dataset.frame));
    });
  },

  renderEquipmentScreen(viewport, { profile, onEquipStriker, onEquipPuck }) {
    viewport.innerHTML = `
      <div class="flex-1 w-full overflow-y-auto no-scrollbar p-4 crimson-bg">
        <div class="w-full max-w-2xl mx-auto space-y-3">
          <h2 class="font-lilita text-2xl text-amber-300">Strikers & Pucks</h2>
          <div class="space-y-2">
            <div class="text-xs font-extrabold text-amber-200 uppercase">Strikers</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              ${STRIKERS.map((s) => {
                const equipped = profile.equippedStriker === s.id;
                return `
                  <div class="wood-mini-card rounded-2xl p-3 flex sm:flex-col items-center sm:items-stretch justify-between gap-2">
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-full border-2 border-white flex items-center justify-center shrink-0" style="background: radial-gradient(circle, ${s.color2}, ${s.color1})">🎯</div>
                      <div class="min-w-0">
                        <div class="text-sm font-extrabold text-white truncate">${escapeHtml(s.name)}</div>
                        <div class="text-[10px] text-amber-300 font-bold">${s.rarity} • F:${s.force} A:${s.aim}</div>
                      </div>
                    </div>
                    <button data-striker="${s.id}" type="button" class="btn-equip-striker px-3.5 py-1.5 rounded-xl text-xs font-black shrink-0 ${equipped ? "gold-banner-btn text-[#3b1907]" : "bg-emerald-600 text-white"}">
                      ${equipped ? "Equipped" : "Equip"}
                    </button>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="space-y-2 pt-2">
            <div class="text-xs font-extrabold text-amber-200 uppercase">Puck Themes</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              ${PUCKS.map((p) => {
                const equipped = profile.equippedPuck === p.id;
                return `
                  <div class="wood-mini-card rounded-2xl p-3 flex sm:flex-col items-center sm:items-stretch justify-between gap-2">
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-full border-2 border-white shrink-0" style="background: linear-gradient(135deg, ${p.primary} 50%, ${p.secondary} 50%)"></div>
                      <div class="min-w-0">
                        <div class="text-sm font-extrabold text-white truncate">${escapeHtml(p.name)}</div>
                        <div class="text-[10px] text-cyan-300 font-bold">${p.rarity}</div>
                      </div>
                    </div>
                    <button data-puck="${p.id}" type="button" class="btn-equip-puck px-3.5 py-1.5 rounded-xl text-xs font-black shrink-0 ${equipped ? "gold-banner-btn text-[#3b1907]" : "bg-emerald-600 text-white"}">
                      ${equipped ? "Equipped" : "Equip"}
                    </button>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      </div>
    `;

    viewport.querySelectorAll(".btn-equip-striker").forEach((btn) => {
      btn.addEventListener("click", () => onEquipStriker(btn.dataset.striker));
    });
    viewport.querySelectorAll(".btn-equip-puck").forEach((btn) => {
      btn.addEventListener("click", () => onEquipPuck(btn.dataset.puck));
    });
  },

  renderEventsScreen(viewport, { onPlayEvent }) {
    viewport.innerHTML = `
      <div class="flex-1 w-full overflow-y-auto no-scrollbar p-4 crimson-bg">
        <div class="w-full max-w-xl mx-auto space-y-3">
          <h2 class="font-lilita text-2xl text-amber-300">Live Tournaments & Events</h2>
          <div class="wood-mini-card rounded-2xl p-4 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-base font-black text-amber-300">👑 Royal Queen Championship</span>
              <span class="px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-400 text-[10px] font-bold text-emerald-300 shrink-0">LIVE</span>
            </div>
            <p class="text-xs text-amber-100/85">Win 1v1 Carrom matches with Queen covers to climb the seasonal leaderboard and win up to 5,000 Coins.</p>
            <button id="btn-event-play" type="button" class="w-full py-2.5 rounded-xl gold-banner-btn text-[#3b1907] font-black text-xs active:scale-95">
              Enter Championship Match
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-event-play")?.addEventListener("click", onPlayEvent);
  },

  renderShopScreen(viewport, { onAddCoins, onAddGems }) {
    viewport.innerHTML = `
      <div class="flex-1 w-full overflow-y-auto no-scrollbar p-4 crimson-bg">
        <div class="w-full max-w-xl mx-auto space-y-3">
          <h2 class="font-lilita text-2xl text-amber-300">Coin & Gem Shop</h2>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div class="wood-mini-card rounded-2xl p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div class="text-2xl">🪙</div>
                <div class="text-sm font-black text-amber-300 mt-1">+2,500 Coins</div>
                <div class="text-[11px] text-amber-100/75">Starter Refill Pack</div>
              </div>
              <button data-coins="2500" type="button" class="btn-shop-coins w-full py-2 rounded-xl bg-emerald-500 text-white font-extrabold text-xs active:scale-95">
                Claim Pack
              </button>
            </div>
            <div class="wood-mini-card rounded-2xl p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div class="text-2xl">💰</div>
                <div class="text-sm font-black text-amber-300 mt-1">+10,000 Coins</div>
                <div class="text-[11px] text-amber-100/75">High Roller Chest</div>
              </div>
              <button data-coins="10000" type="button" class="btn-shop-coins w-full py-2 rounded-xl gold-banner-btn text-[#3b1907] font-extrabold text-xs active:scale-95">
                Claim Pack
              </button>
            </div>
            <div class="wood-mini-card rounded-2xl p-3.5 flex flex-col justify-between space-y-3 col-span-2 sm:col-span-1">
              <div>
                <div class="text-2xl">💎</div>
                <div class="text-sm font-black text-cyan-300 mt-1">+150 Gems</div>
                <div class="text-[11px] text-amber-100/75">Royal Gem Pouch</div>
              </div>
              <button data-gems="150" type="button" class="btn-shop-gems w-full py-2 rounded-xl bg-sky-500 text-white font-extrabold text-xs active:scale-95">
                Claim Gems
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    viewport.querySelectorAll(".btn-shop-coins").forEach((btn) => {
      btn.addEventListener("click", () => onAddCoins(Number(btn.dataset.coins)));
    });
    viewport.querySelectorAll(".btn-shop-gems").forEach((btn) => {
      btn.addEventListener("click", () => onAddGems(Number(btn.dataset.gems)));
    });
  }
};
