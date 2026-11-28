const App = {
  currentTab: "lobby",
  audioCtx: null,
  soundEnabled: true,

  init() {
    this.ensureGameData();
    this.updateCurrencyUI();
    this.updateTopbarAvatar();
    this.bindNavTabs();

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
      window.GameData = {};
    }
    if (!window.GameData.player) {
      window.GameData.player = {
        name: "wasana",
        level: 23,
        coins: 2628279,
        gems: 2639,
        gamesWon: 0,
        avatarSvg: ""
      };
    } else {
      window.GameData.player.coins = Number(window.GameData.player.coins ?? 2628279);
      window.GameData.player.gems = Number(window.GameData.player.gems ?? 2639);
      window.GameData.player.gamesWon = Number(window.GameData.player.gamesWon ?? 0);
      window.GameData.player.name = window.GameData.player.name || "wasana";
    }
  },

  bindNavTabs() {
    const tabs = document.querySelectorAll("#global-bottombar .nav-tab");
    tabs.forEach((btn) => {
      const tabName = btn.getAttribute("data-tab");
      if (!tabName) return;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        this.navigate(tabName);
      });
    });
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
      if (window.LobbyScreen && typeof LobbyScreen.render === "function") {
        LobbyScreen.render(viewport);
      } else {
        viewport.innerHTML = `
          <div class="flex-1 w-full flex flex-col items-center justify-center p-4 space-y-4 crimson-bg">
            <h2 class="font-lilita text-3xl text-amber-300">Carrom Lobby</h2>
            <button type="button" onclick="CarromGame.start(document.getElementById('main-viewport'), { name: 'Quick Match', prizeCoins: 1000, puckCount: 6, opponent: { name: 'Bot Striker' } }, 'Carrom')"
              class="px-6 py-3 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#3b1c0b] font-black text-base shadow-lg active:scale-95">
              ▶ Play Match
            </button>
          </div>
        `;
      }
      return;
    }

    if (tab === "friends") {
      if (window.FirebaseFriendsMP && typeof FirebaseFriendsMP.renderFriendsUI === "function") {
        FirebaseFriendsMP.renderFriendsUI(viewport);
      } else {
        viewport.innerHTML = `<div class="p-4 text-center text-amber-200">Friends module loading...</div>`;
      }
      return;
    }

    if (tab === "profile") {
      if (window.ProfileScreen && typeof ProfileScreen.render === "function") {
        ProfileScreen.render(viewport);
      } else {
        const p = window.GameData.player;
        viewport.innerHTML = `
          <div class="flex-1 w-full overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-[#3d160b] to-[#1e0803]">
            <div class="rounded-3xl bg-black/45 border-2 border-amber-400/50 p-5 text-center space-y-3">
              <div class="text-2xl font-black text-amber-300">${this.escapeHtml(p.name)}</div>
              <div class="text-xs text-amber-100/80">${p.isGuest ? "Guest Account" : (p.email || "Player Account")}</div>
              <div class="grid grid-cols-3 gap-2 pt-2">
                <div class="bg-black/40 rounded-xl p-2.5 border border-amber-400/20">
                  <div class="text-[10px] text-amber-200/75">Coins</div>
                  <div class="text-sm font-black text-amber-300">${Number(p.coins || 0).toLocaleString()}</div>
                </div>
                <div class="bg-black/40 rounded-xl p-2.5 border border-amber-400/20">
                  <div class="text-[10px] text-amber-200/75">Gems</div>
                  <div class="text-sm font-black text-cyan-300">${Number(p.gems || 0).toLocaleString()}</div>
                </div>
                <div class="bg-black/40 rounded-xl p-2.5 border border-amber-400/20">
                  <div class="text-[10px] text-amber-200/75">Wins</div>
                  <div class="text-sm font-black text-emerald-300">${Number(p.gamesWon || 0)}</div>
                </div>
              </div>
              <div class="flex gap-2 pt-2">
                <button type="button" onclick="if(window.FirebaseGameAuth) FirebaseGameAuth.openProfileEditorModal();" class="flex-1 py-2.5 rounded-xl bg-amber-400 text-[#3b1c0b] font-black text-xs">
                  Edit Profile
                </button>
                <button type="button" onclick="if(window.FirebaseGameAuth) FirebaseGameAuth.logout();" class="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-black text-xs">
                  Logout / Switch
                </button>
              </div>
            </div>
          </div>
        `;
      }
      return;
    }

    if (tab === "equipment") {
      viewport.innerHTML = `
        <div class="flex-1 w-full overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#3d160b] to-[#1e0803]">
          <h2 class="font-lilita text-2xl text-amber-300">Strikers & Pucks</h2>
          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-2xl bg-black/45 border border-amber-400/40 p-3 space-y-1">
              <div class="text-2xl">🎯</div>
              <div class="text-sm font-extrabold text-white">Crimson Striker</div>
              <div class="text-[11px] text-emerald-400 font-bold">Equipped</div>
            </div>
            <div class="rounded-2xl bg-black/45 border border-amber-400/25 p-3 space-y-1">
              <div class="text-2xl">👑</div>
              <div class="text-sm font-extrabold text-white">Royal Queen Disc</div>
              <div class="text-[11px] text-amber-200/75">Active in Carrom Mode</div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (tab === "events") {
      viewport.innerHTML = `
        <div class="flex-1 w-full overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#3d160b] to-[#1e0803]">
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
      `;
      return;
    }

    if (tab === "shop") {
      viewport.innerHTML = `
        <div class="flex-1 w-full overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#3d160b] to-[#1e0803]">
          <h2 class="font-lilita text-2xl text-amber-300">Coin & Gem Shop</h2>
          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-2xl bg-black/45 border border-amber-400/35 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div class="text-2xl">🪙</div>
                <div class="text-sm font-black text-amber-300 mt-1">+10,000 Coins</div>
                <div class="text-[11px] text-amber-100/75">Free Bonus Pack</div>
              </div>
              <button type="button" onclick="App.addCurrency('coins', 10000); if(window.FirebaseGameAuth && window.GameData?.player) FirebaseGameAuth.updateProfile({ coins: GameData.player.coins });"
                class="w-full py-2 rounded-xl bg-emerald-500 text-white font-extrabold text-xs active:scale-95">
                Claim Free
              </button>
            </div>
            <div class="rounded-2xl bg-black/45 border border-amber-400/35 p-3.5 flex flex-col justify-between space-y-3">
              <div>
                <div class="text-2xl">💎</div>
                <div class="text-sm font-black text-cyan-300 mt-1">+250 Gems</div>
                <div class="text-[11px] text-amber-100/75">Free Gem Pack</div>
              </div>
              <button type="button" onclick="App.addCurrency('gems', 250); if(window.FirebaseGameAuth && window.GameData?.player) FirebaseGameAuth.updateProfile({ gems: GameData.player.gems });"
                class="w-full py-2 rounded-xl bg-emerald-500 text-white font-extrabold text-xs active:scale-95">
                Claim Free
              </button>
            </div>
          </div>
        </div>
      `;
    }
  },

  formatSpacedNumber(num) {
    return Number(num || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  },

  updateCurrencyUI() {
    this.ensureGameData();
    const coinsEl = document.getElementById("ui-coins");
    const gemsEl = document.getElementById("ui-gems");
    if (coinsEl) coinsEl.textContent = this.formatSpacedNumber(window.GameData.player.coins);
    if (gemsEl) gemsEl.textContent = this.formatSpacedNumber(window.GameData.player.gems);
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
            <button type="button" onclick="App.toggleSound()" class="px-3 py-1 rounded-lg bg-amber-400 text-[#3b1c0b] font-extrabold text-xs">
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
    } catch (e) {
      // Ignore WebAudio restrictions before user gesture
    }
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
