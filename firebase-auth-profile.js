function escapeAuthHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const FirebaseGameAuth = {
  auth: null,
  db: null,
  analytics: null,
  currentUser: null,
  _authMode: "login",
  _initialized: false,

  init(customConfig = null) {
    if (this._initialized) return;
    const config = customConfig || window.firebaseConfig;

    if (typeof firebase === "undefined") {
      console.warn("Firebase SDK is not loaded.");
      return;
    }

    if (!config || !config.apiKey) {
      console.warn("Firebase config missing.");
      return;
    }

    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(config);
      }

      this.auth = firebase.auth();
      this.db = firebase.database();
      this._initialized = true;

      if (typeof firebase.analytics === "function") {
        try {
          this.analytics = firebase.analytics();
        } catch (_) {}
      }

      if (typeof App !== "undefined" && typeof App.ensureGameData === "function") {
        App.ensureGameData();
      }

      this.auth.onAuthStateChanged(async (user) => {
        this.currentUser = user;
        if (user) {
          await this.loadOrCreateProfile(user);
          this.hideAuthModal();
        }
      });
    } catch (err) {
      console.warn("Firebase init error:", err?.message || err);
    }
  },

  async loadOrCreateProfile(user) {
    if (!this.db || !user) return;
    const userRef = this.db.ref(`users/${user.uid}`);
    const snap = await userRef.once("value");

    if (snap.exists()) {
      const data = snap.val();
      window.GameData.player = {
        ...window.GameData.player,
        uid: user.uid,
        isGuest: Boolean(user.isAnonymous),
        email: user.email || data.email || "",
        name: data.name || (user.isAnonymous ? `Guest_${user.uid.slice(0, 4)}` : "Player"),
        avatarSvg: data.avatarSvg || window.GameData.player.avatarSvg || "",
        coins: Number(data.coins ?? window.GameData.player.coins ?? 1000),
        gems: Number(data.gems ?? window.GameData.player.gems ?? 2639),
        gamesWon: Number(data.gamesWon ?? window.GameData.player.gamesWon ?? 0)
      };
    } else {
      const defaultProfile = {
        name: user.isAnonymous ? `Guest_${user.uid.slice(0, 4)}` : (user.email?.split("@")[0] || "Player"),
        isGuest: Boolean(user.isAnonymous),
        email: user.email || "",
        avatarSvg: window.GameData.player.avatarSvg || "",
        coins: Number(window.GameData.player.coins ?? 1000),
        gems: Number(window.GameData.player.gems ?? 2639),
        gamesWon: Number(window.GameData.player.gamesWon ?? 0),
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
      await userRef.set(defaultProfile);
      window.GameData.player = {
        ...window.GameData.player,
        uid: user.uid,
        ...defaultProfile
      };
    }

    if (typeof App !== "undefined") {
      App.updateCurrencyUI();
      App.updateTopbarAvatar();
    }
  },

  async signUp(email, password, displayName) {
    const cleanName = String(displayName || "").trim();
    if (cleanName.length < 2) {
      throw new Error("Profile නම අවම වශයෙන් අකුරු 2ක් වත් විය යුතුය.");
    }

    if (this.currentUser && this.currentUser.isAnonymous) {
      const cred = firebase.auth.EmailAuthProvider.credential(email, password);
      const linked = await this.currentUser.linkWithCredential(cred);
      await this.updateProfile({ name: cleanName, isGuest: false, email });
      return linked.user;
    }

    const res = await this.auth.createUserWithEmailAndPassword(email, password);
    const profileData = {
      name: cleanName,
      isGuest: false,
      email,
      avatarSvg: window.GameData?.player?.avatarSvg || "",
      coins: 1000,
      gems: 2639,
      gamesWon: 0,
      createdAt: firebase.database.ServerValue.TIMESTAMP
    };
    await this.db.ref(`users/${res.user.uid}`).set(profileData);
    window.GameData.player = { ...window.GameData.player, uid: res.user.uid, ...profileData };

    if (typeof App !== "undefined") {
      App.updateCurrencyUI();
      App.updateTopbarAvatar();
    }
    return res.user;
  },

  async login(email, password) {
    const res = await this.auth.signInWithEmailAndPassword(email, password);
    await this.loadOrCreateProfile(res.user);
    return res.user;
  },

  async playAsGuest() {
    const res = await this.auth.signInAnonymously();
    await this.loadOrCreateProfile(res.user);
    return res.user;
  },

  async updateProfile(partialData = {}) {
    const user = this.auth?.currentUser;
    if (!user || !this.db) return;

    const nextName = partialData.name !== undefined
      ? String(partialData.name).trim()
      : (window.GameData?.player?.name || "Player");

    const payload = {
      name: nextName || "Player",
      isGuest: partialData.isGuest !== undefined ? Boolean(partialData.isGuest) : Boolean(user.isAnonymous),
      email: partialData.email !== undefined ? partialData.email : (user.email || ""),
      avatarSvg: partialData.avatarSvg !== undefined ? partialData.avatarSvg : (window.GameData?.player?.avatarSvg || ""),
      coins: Number(partialData.coins !== undefined ? partialData.coins : (window.GameData?.player?.coins ?? 0)),
      gems: Number(partialData.gems !== undefined ? partialData.gems : (window.GameData?.player?.gems ?? 0)),
      gamesWon: Number(partialData.gamesWon !== undefined ? partialData.gamesWon : (window.GameData?.player?.gamesWon ?? 0)),
      updatedAt: firebase.database.ServerValue.TIMESTAMP
    };

    await this.db.ref(`users/${user.uid}`).update(payload);
    window.GameData.player = { ...window.GameData.player, uid: user.uid, ...payload };

    if (typeof App !== "undefined") {
      App.updateCurrencyUI();
      App.updateTopbarAvatar();
    }
  },

  async logout() {
    if (this.auth) {
      await this.auth.signOut();
    }
    this.showAuthModal();
  },

  showAuthModal() {
    if (document.getElementById("game-auth-overlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "game-auth-overlay";
    overlay.className = "fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4";
    overlay.innerHTML = `
      <div class="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#2e1507] border-2 border-amber-400 p-5 text-white shadow-2xl space-y-4">
        <div class="text-center">
          <div class="text-3xl mb-1">🎯</div>
          <h2 class="text-xl font-black text-amber-300">Carrom Arena</h2>
          <p class="text-xs text-amber-100/80">Login වන්න, Sign Up කර Profile සාදන්න හෝ Guest ලෙස සෙල්ලම් කරන්න</p>
        </div>

        <div class="grid grid-cols-2 gap-2 bg-black/35 p-1 rounded-xl">
          <button id="tab-login" type="button" onclick="FirebaseGameAuth.switchTab('login')" class="py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 text-[#3b1c0b]">Login</button>
          <button id="tab-signup" type="button" onclick="FirebaseGameAuth.switchTab('signup')" class="py-1.5 rounded-lg text-xs font-extrabold text-amber-200">Sign Up</button>
        </div>

        <div id="auth-error" class="hidden text-xs font-bold text-rose-300 bg-rose-950/70 border border-rose-500/40 rounded-xl px-3 py-2"></div>

        <form id="auth-form" onsubmit="FirebaseGameAuth.handleSubmit(event)" class="space-y-2.5">
          <div id="signup-name-wrap" class="hidden">
            <label class="block text-[11px] font-bold text-amber-200 mb-1">Profile Name</label>
            <input id="auth-name" type="text" placeholder="ඔබගේ නම" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white focus:outline-none" />
          </div>

          <div>
            <label class="block text-[11px] font-bold text-amber-200 mb-1">Email</label>
            <input id="auth-email" type="email" required placeholder="you@example.com" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white focus:outline-none" />
          </div>

          <div>
            <label class="block text-[11px] font-bold text-amber-200 mb-1">Password</label>
            <input id="auth-password" type="password" required minlength="6" placeholder="අවම අකුරු 6ක්" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white focus:outline-none" />
          </div>

          <button id="auth-submit-btn" type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#3b1c0b] font-black text-sm shadow-lg active:scale-95 transition">
            Login
          </button>
        </form>

        <div class="pt-1 border-t border-amber-400/20">
          <button type="button" onclick="FirebaseGameAuth.handleGuest()" class="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-amber-300/40 text-amber-200 font-extrabold text-xs active:scale-95 transition">
            👤 Play as Guest
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    this._authMode = "login";
  },

  hideAuthModal() {
    const el = document.getElementById("game-auth-overlay");
    if (el) el.remove();
  },

  switchTab(mode) {
    this._authMode = mode;
    const isSignup = mode === "signup";
    const tabLogin = document.getElementById("tab-login");
    const tabSignup = document.getElementById("tab-signup");
    const nameWrap = document.getElementById("signup-name-wrap");
    const nameInput = document.getElementById("auth-name");
    const submitBtn = document.getElementById("auth-submit-btn");

    if (tabLogin && tabSignup) {
      tabLogin.className = isSignup
        ? "py-1.5 rounded-lg text-xs font-extrabold text-amber-200"
        : "py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 text-[#3b1c0b]";
      tabSignup.className = isSignup
        ? "py-1.5 rounded-lg text-xs font-extrabold bg-amber-400 text-[#3b1c0b]"
        : "py-1.5 rounded-lg text-xs font-extrabold text-amber-200";
    }
    if (nameWrap) nameWrap.classList.toggle("hidden", !isSignup);
    if (nameInput) nameInput.required = isSignup;
    if (submitBtn) submitBtn.textContent = isSignup ? "Create Profile & Sign Up" : "Login";
  },

  setAuthError(msg) {
    const errEl = document.getElementById("auth-error");
    if (!errEl) return;
    if (!msg) {
      errEl.classList.add("hidden");
      errEl.textContent = "";
      return;
    }
    errEl.textContent = msg;
    errEl.classList.remove("hidden");
  },

  async handleSubmit(e) {
    e.preventDefault();
    this.setAuthError("");
    const email = document.getElementById("auth-email")?.value.trim();
    const password = document.getElementById("auth-password")?.value;
    const name = document.getElementById("auth-name")?.value.trim();

    try {
      if (this._authMode === "signup") {
        await this.signUp(email, password, name);
      } else {
        await this.login(email, password);
      }
    } catch (err) {
      this.setAuthError(err.message || "Authentication failed.");
    }
  },

  async handleGuest() {
    this.setAuthError("");
    try {
      await this.playAsGuest();
    } catch (err) {
      this.setAuthError(err.message || "Guest login failed.");
    }
  },

  openProfileEditorModal() {
    const currentName = escapeAuthHtml(window.GameData?.player?.name || "Player");
    App.openModalHtml(`
      <div class="rounded-3xl bg-gradient-to-b from-[#6e3b1e] to-[#3b1c0b] border-[3px] border-amber-400 p-5 text-white space-y-3 shadow-2xl">
        <h3 class="text-lg font-black text-amber-300 text-center">Edit Player Profile</h3>
        <div>
          <label class="block text-xs font-bold text-amber-200 mb-1">Display Name</label>
          <input id="edit-profile-name" type="text" value="${currentName}" maxlength="24" class="w-full px-3 py-2 rounded-xl bg-black/45 border border-amber-400/40 text-sm text-white" />
        </div>
        <button type="button" onclick="FirebaseGameAuth.saveProfileFromModal()" class="w-full py-2.5 rounded-xl bg-amber-400 text-[#3b1c0b] font-black text-sm">
          Save Profile
        </button>
        <button type="button" onclick="App.closeModal()" class="w-full py-2 rounded-xl bg-white/10 text-xs font-bold text-gray-200">
          Cancel
        </button>
      </div>
    `);
  },

  async saveProfileFromModal() {
    const input = document.getElementById("edit-profile-name");
    const name = input ? input.value.trim() : "";
    if (name.length < 2) {
      App.showToast("නම අවම අකුරු 2ක් විය යුතුය.");
      return;
    }
    await this.updateProfile({ name });
    App.closeModal();
    if (App.currentTab === "profile") {
      App.navigate("profile");
    }
    App.showToast("Profile යාවත්කාලීන කරන ලදී!");
  }
};

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => {
    FirebaseGameAuth.init(window.firebaseConfig);
  });
}
