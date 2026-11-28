const App = {
  currentScreen: "splash",
  audioCtx: null,

  init() {
    document.getElementById("topbar-avatar-img").src = GameData.player.avatarSvg;
    this.updateCurrencyUI();

    // Auto transition from Splash Screen after 2.5 seconds
    setTimeout(() => {
      const splash = document.getElementById("screen-splash");
      splash.style.opacity = "0";
      setTimeout(() => {
        splash.classList.add("hidden");
        this.navigate("lobby");
      }, 450);
    }, 2500);
  },

  navigate(screen) {
    this.currentScreen = screen;
    const topbar = document.getElementById("global-topbar");
    const bottombar = document.getElementById("global-bottombar");
    const viewport = document.getElementById("main-viewport");

    if (CarromGame.animId) {
      cancelAnimationFrame(CarromGame.animId);
      CarromGame.animId = null;
    }

    // Show/Hide Top & Bottom Bars per Screen
    if (screen === "game") {
      topbar.classList.add("hidden");
      bottombar.classList.add("hidden");
    } else if (screen === "profile") {
      topbar.classList.add("hidden");
      bottombar.classList.add("hidden");
    } else if (screen === "stages") {
      topbar.classList.remove("hidden");
      bottombar.classList.add("hidden");
    } else {
      topbar.classList.remove("hidden");
      bottombar.classList.remove("hidden");
    }

    // Highlight active tab on bottom bar
    document.querySelectorAll(".nav-tab").forEach(btn => {
      btn.classList.remove("active-tab");
      if (btn.dataset.tab === screen || (screen === "lobby" && btn.dataset.tab === "events")) {
        btn.classList.add("active-tab");
      }
    });

    // Route to Screen Renderers
    if (screen === "lobby" || screen === "events") {
      LobbyView.renderHome(viewport);
    } else if (screen === "stages") {
      LobbyView.renderStages(viewport);
    } else if (screen === "profile") {
      ProfileViews.renderProfile(viewport);
    } else if (screen === "friends") {
      ProfileViews.renderFriends(viewport);
    } else if (screen === "equipment") {
      ProfileViews.renderEquipment(viewport);
    } else if (screen === "shop") {
      ProfileViews.renderShop(viewport);
    }
  },

  startMatch(arenaId, mode) {
    const arena = GameData.arenas.find(a => a.id === arenaId);
    if (!arena) return;

    if (GameData.player.coins < arena.entryFee) {
      this.showToast("Not enough coins!");
      return;
    }

    GameData.player.coins -= arena.entryFee;
    this.updateCurrencyUI();
    this.navigate("game");
    CarromGame.start(document.getElementById("main-viewport"), arena, mode);
  },

  updateCurrencyUI() {
    document.getElementById("ui-gems").textContent = GameData.player.gems.toLocaleString().replace(/,/g, " ");
    document.getElementById("ui-coins").textContent = GameData.player.coins.toLocaleString().replace(/,/g, " ");
  },

  addCurrency(type, amount) {
    GameData.player[type] += amount;
    this.updateCurrencyUI();
    this.showToast(`+${amount.toLocaleString()} ${type.toUpperCase()} added!`);
  },

  claimFreeReward() {
    GameData.player.coins += 500;
    this.updateCurrencyUI();
    this.showToast("Collected +500 Free Coins! 🪙");
  },

  openChest(id) {
    const chest = GameData.chests[id];
    if (!chest) return;
    GameData.player.coins += 350;
    GameData.player.gems += 5;
    this.updateCurrencyUI();
    this.showToast(`${chest.type} Chest Opened: +350 🪙 & +5 💎`);
  },

  buyItem(gemCost, label, bonusCoins = 0) {
    if (GameData.player.gems < gemCost) {
      this.showToast("Not enough Gems!");
      return;
    }
    GameData.player.gems -= gemCost;
    if (bonusCoins) GameData.player.coins += bonusCoins;
    this.updateCurrencyUI();
    this.showToast(`Purchased ${label}!`);
  },

  openModal(type) {
    if (type === "settings") {
      this.openModalHtml(`
        <div class="rounded-2xl bg-[#4a2511] border-2 border-amber-400 p-5 text-center space-y-3">
          <h3 class="text-lg font-extrabold text-amber-300">Settings</h3>
          <div class="flex justify-between items-center bg-black/30 px-4 py-2 rounded-xl text-sm">
            <span>Sound Effects</span>
            <span class="text-green-400 font-bold">ON</span>
          </div>
          <div class="flex justify-between items-center bg-black/30 px-4 py-2 rounded-xl text-sm">
            <span>Vibration</span>
            <span class="text-green-400 font-bold">ON</span>
          </div>
          <button onclick="App.closeModal()" class="w-full py-2.5 rounded-xl gold-banner-btn font-extrabold text-[#4a2305]">Close</button>
        </div>
      `);
    } else if (type === "spin") {
      this.openModalHtml(`
        <div class="rounded-2xl bg-[#4a2511] border-2 border-amber-400 p-5 text-center space-y-3">
          <div class="text-5xl animate-spin">🎡</div>
          <h3 class="text-lg font-extrabold text-amber-300">Lucky Spin</h3>
          <button onclick="App.addCurrency('coins', 2500); App.closeModal();" class="w-full py-2.5 rounded-xl gold-banner-btn font-extrabold text-[#4a2305]">Spin & Claim 2,500 🪙</button>
        </div>
      `);
    } else {
      this.showToast("Feature Ready!");
    }
  },

  openModalHtml(html) {
    const overlay = document.getElementById("modal-overlay");
    const content = document.getElementById("modal-content");
    content.innerHTML = html;
    overlay.classList.remove("hidden");
  },

  closeModal() {
    document.getElementById("modal-overlay").classList.add("hidden");
  },

  showToast(message) {
    const toast = document.getElementById("toast-box");
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.add("hidden"), 2400);
  },

  playSound(type) {
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      if (type === "strike") {
        osc.frequency.setValueAtTime(220, this.audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(90, this.audioCtx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.25, this.audioCtx.currentTime);
      } else if (type === "hit") {
        osc.frequency.setValueAtTime(540, this.audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(260, this.audioCtx.currentTime + 0.06);
        gain.gain.setValueAtTime(0.15, this.audioCtx.currentTime);
      } else if (type === "pocket") {
        osc.frequency.setValueAtTime(440, this.audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(780, this.audioCtx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.25, this.audioCtx.currentTime);
      }

      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.18);
    } catch (e) {}
  }
};

window.addEventListener("DOMContentLoaded", () => App.init());
