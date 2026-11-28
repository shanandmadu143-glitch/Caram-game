// ==========================================
// FIREBASE CONFIGURATION & HELPER (firebase.js)
// ==========================================
(function (global) {
  'use strict';

  const firebaseConfig = {
    apiKey: "AIzaSyDnC7N3Yl1_t1dvBLKawVND1-ZVozJxqX4",
    authDomain: "caram-game-d6a41.firebaseapp.com",
    projectId: "caram-game-d6a41",
    storageBucket: "caram-game-d6a41.firebasestorage.app",
    messagingSenderId: "350574889547",
    appId: "1:350574889547:web:32eb99da57bf9219a21bce",
    measurementId: "G-QE5F3VDLW1"
  };

  const DEFAULT_PLAYER_DATA = {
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

  const SDK_VERSION = "10.14.1";
  let appInstance = null;
  let analyticsInstance = null;
  let dbInstance = null;
  let authInstance = null;
  let readyPromise = null;
  const authListeners = new Set();

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "true") {
          resolve();
          return;
        }
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", (err) => reject(err), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = () => {
        s.dataset.loaded = "true";
        resolve();
      };
      s.onerror = (err) => reject(err);
      document.head.appendChild(s);
    });
  }

  function sanitizeUsername(raw) {
    return String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
  }

  function usernameToEmail(cleanUser) {
    return `${cleanUser || "player"}@carrompool.local`;
  }

  function notifyAuthListeners(user) {
    authListeners.forEach((cb) => {
      try {
        cb(user || null);
      } catch (_) {}
    });
  }

  async function initFirebase() {
    if (readyPromise) return readyPromise;

    readyPromise = (async () => {
      try {
        if (window.location.protocol === "file:") {
          console.info("CarromFirebase: Running on file:// protocol; using local fallback.");
          global.dispatchEvent(new Event("carrom-firebase-ready"));
          return { initialized: false, config: firebaseConfig };
        }

        await loadScript(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app-compat.js`);
        await Promise.all([
          loadScript(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-analytics-compat.js`),
          loadScript(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-auth-compat.js`),
          loadScript(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-database-compat.js`)
        ]);

        if (!global.firebase || !global.firebase.apps) {
          global.dispatchEvent(new Event("carrom-firebase-ready"));
          return { initialized: false, config: firebaseConfig };
        }

        appInstance = global.firebase.apps.length
          ? global.firebase.app()
          : global.firebase.initializeApp(firebaseConfig);

        try {
          if (global.firebase.analytics && (await global.firebase.analytics.isSupported())) {
            analyticsInstance = global.firebase.analytics(appInstance);
          }
        } catch (_) {}

        authInstance = global.firebase.auth(appInstance);
        dbInstance = global.firebase.database(appInstance);

        authInstance.onAuthStateChanged((user) => {
          notifyAuthListeners(user);
        });

        try {
          if (!authInstance.currentUser) {
            await authInstance.signInAnonymously();
          }
        } catch (authErr) {
          console.warn("CarromFirebase anonymous sign-in notice:", authErr && authErr.message);
        }

        global.dispatchEvent(new Event("carrom-firebase-ready"));

        return {
          initialized: true,
          app: appInstance,
          analytics: analyticsInstance,
          auth: authInstance,
          db: dbInstance
        };
      } catch (err) {
        console.warn("CarromFirebase init fallback:", err && err.message);
        global.dispatchEvent(new Event("carrom-firebase-ready"));
        return { initialized: false, config: firebaseConfig };
      }
    })();

    return readyPromise;
  }

  function subscribeToAuth(callback) {
    if (typeof callback !== "function") return () => {};
    authListeners.add(callback);
    if (authInstance) {
      try {
        callback(authInstance.currentUser || null);
      } catch (_) {}
    }
    return () => authListeners.delete(callback);
  }

  function logEvent(eventName, params = {}) {
    if (analyticsInstance && typeof analyticsInstance.logEvent === "function") {
      try {
        analyticsInstance.logEvent(eventName, params);
      } catch (_) {}
    }
  }

  async function savePlayerProgress(playerId, data) {
    try {
      const ctx = await initFirebase();
      const uid =
        (ctx.auth && ctx.auth.currentUser && ctx.auth.currentUser.uid) ||
        playerId ||
        DEFAULT_PLAYER_DATA.playerId;

      localStorage.setItem(`carrom_save_${uid}`, JSON.stringify({ ...data, updatedAt: Date.now() }));

      if (ctx.initialized && ctx.db) {
        await ctx.db.ref(`players/${uid}`).update({
          ...data,
          updatedAt: global.firebase.database.ServerValue.TIMESTAMP
        });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function loadPlayerProgress(playerId = DEFAULT_PLAYER_DATA.playerId) {
    try {
      const ctx = await initFirebase();
      const uid = (ctx.auth && ctx.auth.currentUser && ctx.auth.currentUser.uid) || playerId;

      if (ctx.initialized && ctx.db) {
        const snap = await ctx.db.ref(`players/${uid}`).get();
        if (snap && snap.exists()) {
          return snap.val();
        }
      }

      const localRaw = localStorage.getItem(`carrom_save_${uid}`);
      return localRaw ? JSON.parse(localRaw) : null;
    } catch (_) {
      return null;
    }
  }

  async function fetchPlayerProfile(uid) {
    if (!uid) return null;
    const saved = await loadPlayerProgress(uid);
    if (!saved) return null;
    return {
      ...DEFAULT_PLAYER_DATA,
      ...saved,
      uid,
      stats: {
        ...DEFAULT_PLAYER_DATA.stats,
        ...(saved.stats || {})
      }
    };
  }

  async function syncPlayerProfile(uid, data) {
    const targetId = uid || data?.uid || data?.playerId || DEFAULT_PLAYER_DATA.playerId;
    return savePlayerProgress(targetId, data);
  }

  async function createNewProfile(rawUsername, password) {
    const cleanUser = sanitizeUsername(rawUsername);
    const email = usernameToEmail(cleanUser);
    const ctx = await initFirebase();

    if (ctx.initialized && ctx.auth) {
      const cred = await ctx.auth.createUserWithEmailAndPassword(email, password);
      const uid = cred.user.uid;
      const profile = {
        ...DEFAULT_PLAYER_DATA,
        uid,
        username: rawUsername.trim(),
        playerId: `${cleanUser}_${Math.floor(10000 + Math.random() * 90000)}`
      };
      await syncPlayerProfile(uid, profile);
      logEvent("sign_up", { method: "username_password" });
      return profile;
    }

    const fallbackProfile = {
      ...DEFAULT_PLAYER_DATA,
      uid: `local_${cleanUser}`,
      username: rawUsername.trim(),
      playerId: cleanUser
    };
    localStorage.setItem(`carrom_save_${fallbackProfile.uid}`, JSON.stringify(fallbackProfile));
    return fallbackProfile;
  }

  async function loginWithUsernamePassword(rawUsername, password) {
    const cleanUser = sanitizeUsername(rawUsername);
    const email = usernameToEmail(cleanUser);
    const ctx = await initFirebase();

    if (ctx.initialized && ctx.auth) {
      const cred = await ctx.auth.signInWithEmailAndPassword(email, password);
      const uid = cred.user.uid;
      const existing = await fetchPlayerProfile(uid);
      const profile = existing || {
        ...DEFAULT_PLAYER_DATA,
        uid,
        username: rawUsername.trim(),
        playerId: cleanUser
      };
      logEvent("login", { method: "username_password" });
      return profile;
    }

    const localSaved = localStorage.getItem(`carrom_save_local_${cleanUser}`);
    if (localSaved) {
      return JSON.parse(localSaved);
    }

    return {
      ...DEFAULT_PLAYER_DATA,
      uid: `local_${cleanUser}`,
      username: rawUsername.trim(),
      playerId: cleanUser
    };
  }

  async function logoutPlayer() {
    try {
      const ctx = await initFirebase();
      if (ctx.initialized && ctx.auth && ctx.auth.currentUser) {
        await ctx.auth.signOut();
      }
    } catch (_) {}
  }

  initFirebase();

  global.firebaseConfig = firebaseConfig;
  global.CarromFirebase = {
    config: firebaseConfig,
    DEFAULT_PLAYER_DATA,
    init: initFirebase,
    subscribeToAuth,
    logEvent,
    savePlayerProgress,
    loadPlayerProgress,
    fetchPlayerProfile,
    syncPlayerProfile,
    createNewProfile,
    loginWithUsernamePassword,
    logoutPlayer
  };
})(window);
