import { auth, db, ref, set, get, update, onValue, onDisconnect } from "./firebase.js";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

export const STRIKERS = [
  { id: "redline", name: "Crimson Striker", rarity: "Starter", force: 78, aim: 76, color1: "#b71c1c", color2: "#ff5252" },
  { id: "sapphire", name: "Sapphire Pro", rarity: "Rare", force: 86, aim: 85, color1: "#0d47a1", color2: "#40c4ff" },
  { id: "royal", name: "Royal Sovereign", rarity: "Epic", force: 94, aim: 93, color1: "#7f4f00", color2: "#ffd54f" }
];

export const PUCKS = [
  { id: "candy", name: "Classic Carrom", rarity: "Starter", primary: "#f5deb3", secondary: "#263238" },
  { id: "neon", name: "Cyber Mint", rarity: "Rare", primary: "#64ffda", secondary: "#1a237e" },
  { id: "gold", name: "Imperial Gold", rarity: "Epic", primary: "#ffe082", secondary: "#4e260e" }
];

export const AVATAR_FRAMES = [
  { id: "frame-default", name: "Classic Gold", icon: "👑" },
  { id: "frame-emerald", name: "Emerald Arena", icon: "💎" },
  { id: "frame-crimson", name: "Crimson Striker", icon: "🔥" },
  { id: "frame-royal", name: "Royal Crown", icon: "⚡" }
];

export function buildDefaultAvatarSvg(name = "Player") {
  const initial = String(name || "P").trim().charAt(0).toUpperCase() || "P";
  const palette = ["#e67e22", "#16a085", "#2980b9", "#8e44ad", "#c0392b", "#d35400"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % palette.length;
  }
  const bg = palette[Math.abs(hash) % palette.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="${bg}"/><circle cx="60" cy="46" r="22" fill="#ffe0bd"/><path d="M24 108c0-20 16-34 36-34s36 14 36 34" fill="#fff3e0"/><text x="96" y="26" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#fff" text-anchor="middle">${initial}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function getSafeAvatarSrc(avatarSvg, fallbackName = "Player") {
  if (typeof avatarSvg === "string" && avatarSvg.startsWith("data:image/svg+xml")) {
    return avatarSvg;
  }
  return buildDefaultAvatarSvg(fallbackName);
}

function withTimeout(promise, ms = 3500, fallbackValue = null) {
  return Promise.race([
    promise.catch(() => fallbackValue),
    new Promise((resolve) => setTimeout(() => resolve(fallbackValue), ms))
  ]);
}

class AuthManager {
  constructor() {
    this.user = null;
    this.profile = null;
    this.listeners = new Set();
    this.profileUnsub = null;
  }

  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  emit() {
    for (const cb of this.listeners) {
      try {
        cb(this.user, this.profile);
      } catch (_) {}
    }
  }

  buildPublicPayload(p) {
    return {
      uid: p.uid,
      name: p.name || "Player",
      handle: p.handle || `player_${String(p.uid || "").slice(0, 6)}`,
      level: Number(p.level || 1),
      avatarSvg: getSafeAvatarSrc(p.avatarSvg, p.name),
      avatarFrame: p.avatarFrame || "frame-default",
      online: true,
      lastSeen: Date.now()
    };
  }

  async syncPresence(p) {
    if (!p?.uid) return;
    const publicPayload = this.buildPublicPayload(p);
    await withTimeout(
      update(ref(db, `users/${p.uid}`), {
        online: true,
        lastSeen: Date.now()
      }),
      2500
    );

    await withTimeout(set(ref(db, `publicProfiles/${p.uid}`), publicPayload), 2500);

    try {
      onDisconnect(ref(db, `users/${p.uid}/online`)).set(false);
      onDisconnect(ref(db, `users/${p.uid}/lastSeen`)).set(Date.now());
      onDisconnect(ref(db, `publicProfiles/${p.uid}/online`)).set(false);
      onDisconnect(ref(db, `publicProfiles/${p.uid}/lastSeen`)).set(Date.now());
    } catch (_) {}
  }

  async ensureProfile(firebaseUser, preferredName = "") {
    const uid = firebaseUser.uid;
    const userRef = ref(db, `users/${uid}`);

    const baseName =
      preferredName.trim() ||
      firebaseUser.displayName?.trim() ||
      (firebaseUser.email ? firebaseUser.email.split("@")[0] : `Player_${uid.slice(0, 4)}`);

    const defaultProfile = {
      uid,
      name: baseName,
      handle: `${baseName.toLowerCase().replace(/[^a-z0-9]/g, "") || "player"}_${uid.slice(0, 5)}`,
      email: firebaseUser.email || "",
      isGuest: Boolean(firebaseUser.isAnonymous),
      coins: 5000,
      gems: 50,
      level: 1,
      xp: 0,
      nextLevelXp: 1000,
      gamesPlayed: 0,
      gamesWon: 0,
      winStreak: 0,
      avatarFrame: "frame-default",
      equippedStriker: "redline",
      equippedPuck: "candy",
      avatarSvg: buildDefaultAvatarSvg(baseName),
      online: true,
      lastSeen: Date.now(),
      createdAt: Date.now()
    };

    const snap = await withTimeout(get(userRef), 3500, null);

    if (!snap || !snap.exists()) {
      this.profile = defaultProfile;
      await withTimeout(set(userRef, defaultProfile), 3000);
    } else {
      const existing = snap.val() || {};
      const merged = {
        ...defaultProfile,
        ...existing,
        uid,
        coins: Math.max(0, Number(existing.coins ?? defaultProfile.coins)),
        gems: Math.max(0, Number(existing.gems ?? defaultProfile.gems)),
        name: preferredName.trim() || existing.name || defaultProfile.name,
        avatarSvg: getSafeAvatarSrc(existing.avatarSvg, preferredName.trim() || existing.name || baseName),
        online: true,
        lastSeen: Date.now()
      };
      this.profile = merged;
      await withTimeout(
        update(userRef, {
          name: merged.name,
          handle: merged.handle,
          avatarSvg: merged.avatarSvg,
          avatarFrame: merged.avatarFrame,
          online: true,
          lastSeen: Date.now()
        }),
        3000
      );
    }

    await this.syncPresence(this.profile);

    if (this.profileUnsub) {
      try {
        this.profileUnsub();
      } catch (_) {}
      this.profileUnsub = null;
    }

    try {
      this.profileUnsub = onValue(
        userRef,
        (liveSnap) => {
          if (liveSnap.exists()) {
            this.profile = { ...this.profile, ...liveSnap.val(), uid };
            withTimeout(set(ref(db, `publicProfiles/${uid}`), this.buildPublicPayload(this.profile)), 2500);
            this.emit();
          }
        },
        () => {}
      );
    } catch (_) {}

    return this.profile;
  }

  init() {
    return new Promise((resolve) => {
      let resolved = false;
      const finish = (payload) => {
        if (!resolved) {
          resolved = true;
          clearTimeout(safetyTimer);
          resolve(payload);
        }
      };

      const safetyTimer = setTimeout(() => {
        finish({ user: this.user || null, profile: this.profile || null });
      }, 4500);

      onAuthStateChanged(
        auth,
        async (user) => {
          this.user = user || null;
          if (user) {
            const profile = await withTimeout(
              this.ensureProfile(user),
              4000,
              this.profile || {
                uid: user.uid,
                name: user.displayName || (user.email ? user.email.split("@")[0] : `Player_${user.uid.slice(0, 4)}`),
                coins: 5000,
                gems: 50,
                level: 1,
                xp: 0,
                nextLevelXp: 1000,
                gamesPlayed: 0,
                gamesWon: 0,
                winStreak: 0,
                avatarFrame: "frame-default",
                equippedStriker: "redline",
                equippedPuck: "candy",
                avatarSvg: buildDefaultAvatarSvg(user.displayName || "Player")
              }
            );
            this.profile = profile;
            this.emit();
            finish({ user, profile });
          } else {
            if (this.profileUnsub) {
              try {
                this.profileUnsub();
              } catch (_) {}
              this.profileUnsub = null;
            }
            this.profile = null;
            this.emit();
            finish({ user: null, profile: null });
          }
        },
        () => {
          finish({ user: null, profile: null });
        }
      );
    });
  }

  async login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    this.user = cred.user;
    const profile = await this.ensureProfile(cred.user);
    this.emit();
    return profile;
  }

  async signUp(email, password, name) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    this.user = cred.user;
    const profile = await this.ensureProfile(cred.user, name);
    this.emit();
    return profile;
  }

  async playAsGuest() {
    const cred = await signInAnonymously(auth);
    this.user = cred.user;
    const guestName = `Guest_${cred.user.uid.slice(0, 4)}`;
    const profile = await this.ensureProfile(cred.user, guestName);
    this.emit();
    return profile;
  }

  async updateProfile(patch) {
    if (!this.user || !this.profile) return null;
    const next = {
      ...this.profile,
      ...patch,
      lastSeen: Date.now()
    };
    this.profile = next;
    await withTimeout(update(ref(db, `users/${this.user.uid}`), patch), 3000);
    await withTimeout(set(ref(db, `publicProfiles/${this.user.uid}`), this.buildPublicPayload(next)), 3000);
    this.emit();
    return this.profile;
  }

  async settleMatchOutcome({ won, prizeCoins = 0, xpEarned = 50 }) {
    if (!this.profile) return null;
    const p = this.profile;
    let xp = Number(p.xp || 0) + xpEarned;
    let level = Number(p.level || 1);
    let nextLevelXp = Number(p.nextLevelXp || 1000);

    while (xp >= nextLevelXp) {
      xp -= nextLevelXp;
      level += 1;
      nextLevelXp = Math.round(nextLevelXp * 1.25);
    }

    const patch = {
      coins: Math.max(0, won ? Number(p.coins || 0) + Number(prizeCoins || 0) : Number(p.coins || 0)),
      gamesPlayed: Number(p.gamesPlayed || 0) + 1,
      gamesWon: won ? Number(p.gamesWon || 0) + 1 : Number(p.gamesWon || 0),
      winStreak: won ? Number(p.winStreak || 0) + 1 : 0,
      xp,
      level,
      nextLevelXp
    };

    return this.updateProfile(patch);
  }

  async fetchUserPublicProfile(uid) {
    if (!uid) return null;
    const pubSnap = await withTimeout(get(ref(db, `publicProfiles/${uid}`)), 2500, null);
    if (pubSnap && pubSnap.exists()) return pubSnap.val();
    const snap = await withTimeout(get(ref(db, `users/${uid}`)), 2500, null);
    return snap && snap.exists() ? snap.val() : null;
  }

  async logout() {
    if (this.user?.uid) {
      await withTimeout(update(ref(db, `users/${this.user.uid}`), { online: false, lastSeen: Date.now() }), 2000);
      await withTimeout(update(ref(db, `publicProfiles/${this.user.uid}`), { online: false, lastSeen: Date.now() }), 2000);
    }
    if (this.profileUnsub) {
      try {
        this.profileUnsub();
      } catch (_) {}
      this.profileUnsub = null;
    }
    await signOut(auth).catch(() => {});
    this.user = null;
    this.profile = null;
    this.emit();
  }
}

export const AuthService = new AuthManager();
