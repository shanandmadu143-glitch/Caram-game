const App = {
  currentTab: "lobby",
  audioCtx: null,
  soundEnabled: true,
  _toastTimer: null,

  init() {
    this.ensureGameData();
    this.updateCurrencyUI();
    this.updateTopbarAvatar();

    setTimeout(() => {
      const splash = document.getElementById("screen-splash");
      if (splash) {
        splash.style.opacity = "0";
        setTimeout(() => {
          splash.classList.add("hidden");
        }, 500);
      }

      const topbar = document.getElementById("global-topbar");
      const bottombar = document.getElementById("global-bottombar");
      if (topbar) topbar.classList.remove("hidden");
      if (bottombar) bottombar.classList.remove("hidden");

      this.navigate("lobby");

      const currentUser = window.firebase?.auth?.()?.currentUser;
      if (!currentUser && window.FirebaseGameAuth && typeof FirebaseGameAuth.showAuthModal === "function") {
        FirebaseGameAuth.showAuthModal();
      }
    }, 1300);
  },

  ensureGameData() {
    if (!window.GameData) {
      window.GameData = {
        arenas: [],
        strikers: [],
        friends: [],
        chests: []
      };
    }

    const defaults = {
      name: "wasana",
      id: "shan_40910",
      rank: "Guru",
      level: 23,
      xp: 9289,
      maxXp: 10623,
      coins: 2628279,
      gems: 2639,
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
      avatarSvg: ""
    };

    if (!window.GameData.player) {
      window.GameData.player = { ...defaults };
    } else {
      window.GameData.player = {
        ...defaults,
        ...window.GameData.player,
        coins: Number(window.GameData.player.coins ?? defaults.coins),
        gems: Number(window.GameData.player.gems ?? defaults.gems),
        gamesWon: Number(window.GameData.player.gamesWon ?? defaults.gamesWon),
        level: Number(window.GameData.player.level ?? defaults.level),
        xp: Number(window.GameData.player.xp ?? defaults.xp),
        maxXp: Number(window.GameData.player.maxXp ?? defaults.maxXp),
        name: window.GameData.player.name || defaults.name
      };
    }
  },

  setActiveTabUI(tab) {
    this.currentTab = tab;
    const tabs = document.querySelectorAll("#global-bottombar .nav-tab");
    tabs.forEach((btn) => {
      const btnTab = btn.getAttribute("data-tab");
      if (btnTab === tab) {
        btn.classList.add("active-tab");
      } else {
        btn.classList.remove("active-tab");
      }
    });
  },

  navigate(tab) {
    this.ensureGameData();
    this.setActiveTabUI(tab);
    this.updateCurrencyUI();
    this.updateTopbarAvatar();

    const viewport = document.getElementById("main-viewport");
    if (!viewport) return;

    if (tab === "lobby") {
      if (window.LobbyView && typeof LobbyView.renderHome === "function") {
        LobbyView.renderHome(viewport);
      } else {
        viewport.innerHTML = `
          <div class="flex-1 w-full flex flex-col items-center justify-center p-4 space-y-4 crimson-bg">
            <h2 class="font-lilita text-3xl text-amber-300">Carrom Lobby</h2>
            <button type="button" onclick="App.startMatch('paris', 'Carrom')"
              class="px-6 py-3 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#3b1c0b] font-black text-base shadow-lg active:scale-95">
              ▶ Play Match
            </button>
          </div>
        `;
      }
      return;
    }

    if (tab === "stages") {
      if (window.LobbyView && typeof LobbyView.renderStages === "function") {
        LobbyView.renderStages(viewport);
      }
      return;
    }

    if (tab === "friends") {
      if (window.ProfileViews && typeof ProfileViews.renderFriends === "function") {
        ProfileViews.renderFriends(viewport);
      } else {
        viewport.innerHTML = `<div class="p-4 text-center text-amber-200">Friends module loading...</div>`;
      }
      return;
    }

    if (tab === "profile") {
      if (window.ProfileViews && typeof ProfileViews.renderProfile === "function") {
        ProfileViews.renderProfile(viewport);
      } else {
        const p = window.GameData.player;
        viewport.innerHTML = `
          <div class="flex-1 w-full overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-[#3d160b] to-[#1e0803]">
            <div class="rounded-3xl bg-black/45 border-2 border-amber-400/50 p-5 text-center space-y-3">
              <div class="text-2xl font-black text-amber-300">${this.escapeHtml(p.name)}</div>
              <div class="text-xs text-amber-100/80">${p.isGuest ? "Guest Account" : (p.email || "Player Account")}</div>
            </div>
          </div>
        `;
      }
      return;
    }

    if (tab === "equipment") {
      if (window.ProfileViews && typeof ProfileViews.renderEquipment === "function") {
        ProfileViews.renderEquipment(viewport);
      }
      return;
    }

    if (tab === "events") {
      viewport.innerHTML = `
        <div class="flex-1 w-full overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#3d160b] to-[#1e0803]">
          <div class="w-full max-w-xl mx-auto space-y-3">
            <h2 class="font-lilita text-2xl text-amber-300">Tournaments & Events</h2>
            <div class="rounded-2xl bg-black/45 border border-amber-400/40 p-4 flex items-center justify-between gap-3">
              <div>
                <div class="text-sm font-black text-white">Championship Cup</div>
                <div class="text-xs text-amber-200/80">Win matches to boost your coins & wins!</div>
              </div>
              <button type="button" onclick="App.navigate('lobby')" class="px-3.5 py-2 rounded-xl bg-amber-400 text-[#3b1c0b] font-black text-xs shrink-0">
                Play
              </button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (tab === "shop") {
      if (window.ProfileViews && typeof ProfileViews.renderShop === "function") {
        ProfileViews.renderShop(viewport);
      }
    }
  },

  startMatch(arenaId, mode = "Disc Pool") {
    this.ensureGameData();
    const arena = (window.GameData.arenas || []).find((a) => a.id === arenaId) || {
      id: "paris",
      name: "PARIS",
      prizeCoins: 400,
      entryFee: 200,
      puckCount: 6,
      opponent: { name: "Assamese Ace", level: 26 }
    };

    const entryFee = Number(arena.entryFee || 0);
    if (Number(window.GameData.player.coins || 0) < entryFee) {
      this.showToast("Entry fee සඳහා ප්‍රමාණවත් Coins නැත!");
      return;
    }

    if (entryFee > 0) {
      window.GameData.player.coins = Number(window.GameData.player.coins) - entryFee;
      this.updateCurrencyUI();
    }

    const viewport = document.getElementById("main-viewport");
    if (viewport && window.CarromGame && typeof CarromGame.start === "function") {
      CarromGame.start(viewport, arena, mode);
    }
  },

  claimFreeReward() {
    this.addCurrency("coins", 2500);
    this.addCurrency("gems", 25);
    if (window.FirebaseGameAuth && window.GameData?.player) {
      FirebaseGameAuth.updateProfile({
        coins: window.GameData.player.coins,
        gems: window.GameData.player.gems
      });
    }
  },

  openChest(chestId) {
    const chest = (window.GameData?.chests || []).find((c) => c.id === chestId);
    const rewardCoins = chest?.type === "Silver" ? 5000 : 1500;
    this.addCurrency("coins", rewardCoins);
    this.showToast(`${chest?.type || "Wooden"} Chest Unlocked! +${this.formatSpacedNumber(rewardCoins)} Coins`);
  },

  buyItem(gemCost, label, bonusCoins = 0) {
    this.ensureGameData();
    const cost = Number(gemCost || 0);
    if (Number(window.GameData.player.gems || 0) < cost) {
      this.showToast("ප්‍රමාණවත් Gems නැත!");
      return;
    }
    window.GameData.player.gems = Number(window.GameData.player.gems) - cost;
    if (bonusCoins > 0) {
      window.GameData.player.coins = Number(window.GameData.player.coins || 0) + Number(bonusCoins);
    }
    this.updateCurrencyUI();
    this.showToast(`${label} මිලදී ගන්නා ලදී!`);
    if (window.FirebaseGameAuth && window.GameData?.player) {
      FirebaseGameAuth.updateProfile({
        coins: window.GameData.player.coins,
        gems: window.GameData.player.gems
      });
    }
  },

  formatSpacedNumber(num) {
    return Number(num || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  },

  updateCurrencyUI() {
    this.ensureGameData();
    const coinsEl = document.getElementById("ui-coins");
    const gemsEl = document.getElementById("ui-gems");
    const levelBadge = document.getElementById("topbar-level-badge");
    if (coinsEl) coinsEl.textContent = this.formatSpacedNumber(window.GameData.player.coins);
    if (gemsEl) gemsEl.textContent = this.formatSpacedNumber(window.GameData.player.gems);
    if (levelBadge) levelBadge.textContent = window.GameData.player.level;
  },

  addCurrency(type, amount) {
    this.ensureGameData();
    const addVal = Number(amount || 0);
    if (type === "coins") {
      window.GameData.player.coins = Math.max(0, Number(window.GameData.player.coins || 0) + addVal);
      this.showToast(`+${this.formatSpacedNumber(addVal)} Coins`);
    } else if (type === "gems") {
      window.GameData.player.gems = Math.max(0, Number(window.GameData.player.gems || 0) + addVal);
      this.showToast(`+${this.formatSpacedNumber(addVal)} Gems`);
    }
    this.updateCurrencyUI();
  },

  updateTopbarAvatar() {
    const img = document.getElementById("topbar-avatar-img");
    if (!img) return;
    if (typeof getSafeAvatarSrc === "function") {
      img.src = getSafeAvatarSrc(window.GameData?.player?.avatarSvg);
    } else if (window.GameData?.player?.avatarSvg) {
      img.src = window.GameData.player.avatarSvg;
    }
  },

  openModal(type) {
    if (type === "settings") {
      this.openModalHtml(`
        <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-5 text-white space-y-3 shadow-2xl">
          <h3 class="text-lg font-black text-amber-300 text-center">Settings</h3>
          <div class="flex items-center justify-between bg-black/35 px-3.5 py-2.5 rounded-xl border border-amber-400/25">
            <span class="text-xs font-bold">Sound Effects</span>
            <button type="button" onclick="App.toggleSound(); App.openModal('settings');" class="px-3 py-1 rounded-lg bg-amber-400 text-[#3b1c0b] font-extrabold text-xs">
              ${this.soundEnabled ? "ON" : "OFF"}
            </button>
          </div>
          <button type="button" onclick="App.closeModal(); if(window.FirebaseGameAuth) FirebaseGameAuth.openProfileEditorModal();" class="w-full py-2.5 rounded-xl bg-white/10 font-bold text-xs text-amber-200">
            Edit Profile Name
          </button>
          <button type="button" onclick="App.closeModal(); if(window.FirebaseGameAuth) FirebaseGameAuth.logout();" class="w-full py-2.5 rounded-xl bg-rose-600 font-bold text-xs text-white">
            Sign Out / Switch Account
          </button>
          <button type="button" onclick="App.closeModal()" class="w-full py-2 rounded-xl bg-emerald-600 font-extrabold text-xs text-white">
            Done
          </button>
        </div>
      `);
      return;
    }

    if (type === "luckyshot") {
      this.openModalHtml(`
        <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-5 text-white text-center space-y-3 shadow-2xl">
          <div class="text-4xl">🎯</div>
          <h3 class="text-lg font-black text-amber-300">Lucky Shot</h3>
          <p class="text-xs text-amber-100/80">Take a free shot to win bonus coins & gems!</p>
          <button type="button" onclick="App.closeModal(); App.addCurrency('coins', 3000);" class="w-full py-2.5 rounded-xl bg-amber-400 text-[#3b1c0b] font-black text-sm">
            Claim +3,000 Coins
          </button>
        </div>
      `);
      return;
    }

    if (type === "leaderboard") {
      this.openModalHtml(`
        <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-5 text-white space-y-3 shadow-2xl">
          <h3 class="text-lg font-black text-amber-300 text-center">🏆 Top Players</h3>
          <div class="space-y-2 text-xs">
            <div class="flex justify-between bg-black/35 px-3 py-2 rounded-xl"><span>1. hari</span><span class="text-amber-300 font-bold">9.2M</span></div>
            <div class="flex justify-between bg-black/35 px-3 py-2 rounded-xl"><span>2. Ramesh</span><span class="text-amber-300 font-bold">6.1M</span></div>
            <div class="flex justify-between bg-black/35 px-3 py-2 rounded-xl"><span>3. ${this.escapeHtml(window.GameData?.player?.name || "wasana")}</span><span class="text-amber-300 font-bold">${this.escapeHtml(window.GameData?.player?.totalWinnings || "5.4M")}</span></div>
          </div>
          <button type="button" onclick="App.closeModal()" class="w-full py-2 rounded-xl bg-emerald-600 font-extrabold text-xs">Close</button>
        </div>
      `);
      return;
    }

    if (type === "spin") {
      this.openModalHtml(`
        <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-5 text-white text-center space-y-3 shadow-2xl">
          <div class="text-4xl">🎡</div>
          <h3 class="text-lg font-black text-amber-300">Daily Spin</h3>
          <p class="text-xs text-amber-100/80">Spin the wheel for free Gems!</p>
          <button type="button" onclick="App.closeModal(); App.addCurrency('gems', 50);" class="w-full py-2.5 rounded-xl bg-amber-400 text-[#3b1c0b] font-black text-sm">
            Spin & Win +50 Gems
          </button>
        </div>
      `);
    }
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

  showToast(message) {
    const toast = document.getElementById("toast-box");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 2400);
  },

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    this.showToast(this.soundEnabled ? "Sound ON" : "Sound OFF");
  },

  playSound(kind = "hit") {
    if (!this.soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioContextClass();
      }
      if (this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      if (kind === "strike") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      } else if (kind === "pocket") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.16);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.05);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      }

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch (_) {}
  },

  escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
};

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => {
    App.init();
  });
}
