// auth.js
import {
  auth,
  db,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  EmailAuthProvider,
  linkWithCredential,
  signOut,
  ref,
  get,
  set,
  update,
  onDisconnect,
  serverTimestamp
} from "./firebase.js";

export const STRIKERS = [
  { id: "redline", name: "Redline", rarity: "LEGENDARY", force: 9, aim: 9, time: 9, color1: "#ff4757", color2: "#ffa502" },
  { id: "astro", name: "Astro", rarity: "MYTHIC", force: 10, aim: 9, time: 10, color1: "#8c7ae6", color2: "#e84118" },
  { id: "vortex", name: "Vortex", rarity: "EPIC", force: 8, aim: 8, time: 8, color1: "#00a8ff", color2: "#0097e6" }
];

export const PUCKS = [
  { id: "candy", name: "Candy", rarity: "EPIC", primary: "#1e90ff", secondary: "#fde047" },
  { id: "indigo", name: "Indigo", rarity: "RARE", primary: "#3b82f6", secondary: "#93c5fd" },
  { id: "crimson", name: "Crimson", rarity: "LEGENDARY", primary: "#ef4444", secondary: "#fca5a5" }
];

export const AVATAR_FRAMES = [
  { id: "frame-default", name: "Golden Crest", icon: "👑" },
  { id: "frame-royal", name: "Royal Ruby", icon: "💎" },
  { id: "frame-emerald", name: "Jade Master", icon: "🏆" },
  { id: "frame-mythic", name: "Astral Prism", icon: "✨" }
];

export function buildDefaultAvatarSvg(seed = "Player") {
  const hue = [...String(seed)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 360;
  return (
    "data:image/svg+xml;utf8," +
    encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="hsl(${hue}, 45%, 18%)"/>
        <circle cx="50" cy="54" r="26" fill="#f5cd79"/>
        <path d="M18 36 Q50 12 82 36 L75 44 Q50 28 25 44 Z" fill="#1e272e" stroke="#f6b93b" stroke-width="3"/>
        <circle cx="50" cy="27" r="5" fill="#f6b93b"/>
        <path d="M26 46 Q20 75 28 90 L38 85 Q32 65 34 48 Z" fill="#c44569"/>
        <path d="M74 46 Q80 75 72 90 L62 85 Q68 65 66 48 Z" fill="#c44569"/>
        <circle cx="41" cy="53" r="3" fill="#2d3436"/>
        <circle cx="59" cy="53" r="3" fill="#2d3436"/>
        <path d="M44 66 Q50 71 56 66" stroke="#b33939" stroke-width="3" fill="none" stroke-linecap="round"/>
      </svg>
    `)
  );
}

export function getSafeAvatarSrc(avatarValue, fallbackName = "Player") {
  if (!avatarValue) return buildDefaultAvatarSvg(fallbackName);
  const trimmed = String(avatarValue).trim();
  if (trimmed.startsWith("<svg")) {
    return "data:image/svg+xml;utf8," + encodeURIComponent(trimmed);
  }
  return trimmed;
}

function withTimeout(promise, ms = 6000, fallbackValue = null) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallbackValue), ms))
  ]);
}

class AuthManager {
  constructor() {
    this.user = null;
    this.profile = null;
    this.listeners = new Set();
    this.initialized = false;
  }

  onChange(cb) {
    this.listeners.add(cb);
    if (this.profile) cb(this.user, this.profile);
    return () => this.listeners.delete(cb);
  }

  notify() {
    for (const cb of this.listeners) {
      try {
        cb(this.user, this.profile);
      } catch (_) {}
    }
  }

  init() {
    if (this.initialized) {
      return Promise.resolve({ user: this.user, profile: this.profile });
    }

    return new Promise((resolve) => {
      let resolved = false;
      const done = () => {
        if (!resolved) {
          resolved = true;
          this.initialized = true;
          resolve({ user: this.user, profile: this.profile });
        }
      };

      const safetyTimer = setTimeout(done, 4500);

      try {
        onAuthStateChanged(
          auth,
          async (user) => {
            this.user = user || null;
            if (user) {
              const fallback = this.buildFallbackProfile(user);
              if (!this.profile || this.profile.uid !== user.uid) {
                this.profile = fallback;
              }
              try {
                await withTimeout(this.loadOrCreateProfile(user), 3500, this.profile);
                this.registerPresence(user.uid);
              } catch (_) {
                this.profile = this.profile || fallback;
              }
            } else {
              this.profile = null;
            }
            this.notify();
            clearTimeout(safetyTimer);
            done();
          },
          () => {
            this.user = null;
            this.profile = null;
            this.notify();
            clearTimeout(safetyTimer);
            done();
          }
        );
      } catch (_) {
        clearTimeout(safetyTimer);
        done();
      }
    });
  }

  buildFallbackProfile(user) {
    const defaultName = user.isAnonymous
      ? `Guest_${user.uid.slice(0, 4)}`
      : (user.displayName || user.email?.split("@")[0] || "Striker");
    return {
      uid: user.uid,
      name: defaultName,
      handle: `${defaultName.toLowerCase().replace(/[^a-z0-9]/g, "")}_${user.uid.slice(0, 5)}`,
      email: user.email || "",
      isGuest: Boolean(user.isAnonymous),
      country: "LK",
      rank: "Challenger",
      level: 1,
      xp: 0,
      nextLevelXp: 1000,
      coins: 2500,
      gems: 120,
      gamesWon: 0,
      gamesPlayed: 0,
      winStreak: 0,
      bestWinStreak: 0,
      totalWinnings: 0,
      equippedStriker: "redline",
      equippedPuck: "candy",
      avatarFrame: "frame-default",
      avatarSvg: buildDefaultAvatarSvg(defaultName),
      online: true
    };
  }

  registerPresence(uid) {
    if (!uid) return;
    try {
      const onlineRef = ref(db, `users/${uid}/online`);
      const lastSeenRef = ref(db, `users/${uid}/lastSeen`);
      set(onlineRef, true).catch(() => {});
      onDisconnect(onlineRef).set(false).catch(() => {});
      onDisconnect(lastSeenRef).set(serverTimestamp()).catch(() => {});
    } catch (_) {}
  }

  async loadOrCreateProfile(user) {
    const fallback = this.buildFallbackProfile(user);
    try {
      const userRef = ref(db, `users/${user.uid}`);
      const snap = await get(userRef);

      if (snap.exists()) {
        const data = snap.val() || {};
        this.profile = {
          ...fallback,
          name: data.name || fallback.name,
          handle: data.handle || fallback.handle,
          email: user.email || data.email || "",
          isGuest: Boolean(user.isAnonymous),
          country: data.country || "LK",
          rank: data.rank || "Guru",
          level: Number(data.level ?? 1),
          xp: Number(data.xp ?? 0),
          nextLevelXp: Number(data.nextLevelXp ?? 1000),
          coins: Number(data.coins ?? 2500),
          gems: Number(data.gems ?? 120),
          gamesWon: Number(data.gamesWon ?? 0),
          gamesPlayed: Number(data.gamesPlayed ?? 0),
          winStreak: Number(data.winStreak ?? 0),
          bestWinStreak: Number(data.bestWinStreak ?? 0),
          totalWinnings: Number(data.totalWinnings ?? 0),
          equippedStriker: data.equippedStriker || "redline",
          equippedPuck: data.equippedPuck || "candy",
          avatarFrame: data.avatarFrame || "frame-default",
          avatarSvg: data.avatarSvg || buildDefaultAvatarSvg(data.name || fallback.name),
          online: true
        };
        update(userRef, {
          online: true,
          name: this.profile.name,
          avatarFrame: this.profile.avatarFrame,
          level: this.profile.level
        }).catch(() => {});
      } else {
        const newProfile = {
          ...fallback,
          createdAt: serverTimestamp()
        };
        set(userRef, newProfile).catch(() => {});
        this.profile = { uid: user.uid, ...newProfile };
      }
    } catch (_) {
      this.profile = this.profile || fallback;
    }
    return this.profile;
  }

  async signUp(email, password, displayName) {
    const cleanName = String(displayName || "").trim();
    if (cleanName.length < 2) {
      throw new Error("Display name must be at least 2 characters.");
    }

    if (this.user && this.user.isAnonymous) {
      const cred = EmailAuthProvider.credential(email, password);
      await linkWithCredential(this.user, cred);
      await this.updateProfile({
        name: cleanName,
        isGuest: false,
        email,
        avatarSvg: buildDefaultAvatarSvg(cleanName)
      });
      return this.profile;
    }

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    this.user = cred.user;
    const base = this.buildFallbackProfile(cred.user);
    const profile = {
      ...base,
      name: cleanName,
      handle: `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")}_${cred.user.uid.slice(0, 5)}`,
      email,
      isGuest: false,
      avatarSvg: buildDefaultAvatarSvg(cleanName),
      createdAt: serverTimestamp()
    };
    this.profile = { uid: cred.user.uid, ...profile };
    set(ref(db, `users/${cred.user.uid}`), profile).catch(() => {});
    this.registerPresence(cred.user.uid);
    this.notify();
    return this.profile;
  }

  async login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    this.user = cred.user;
    this.profile = this.buildFallbackProfile(cred.user);
    await withTimeout(this.loadOrCreateProfile(cred.user), 3000, this.profile);
    this.registerPresence(cred.user.uid);
    this.notify();
    return this.profile;
  }

  async playAsGuest() {
    const cred = await signInAnonymously(auth);
    this.user = cred.user;
    this.profile = this.buildFallbackProfile(cred.user);
    await withTimeout(this.loadOrCreateProfile(cred.user), 3000, this.profile);
    this.registerPresence(cred.user.uid);
    this.notify();
    return this.profile;
  }

  async updateProfile(patch) {
    if (!this.user) return null;
    if (!this.profile) {
      this.profile = this.buildFallbackProfile(this.user);
    }
    const next = { ...this.profile, ...patch };
    const { uid, createdAt, ...dbPayload } = next;
    dbPayload.updatedAt = serverTimestamp();
    this.profile = next;
    this.notify();
    await update(ref(db, `users/${this.user.uid}`), dbPayload).catch(() => {});
    return this.profile;
  }

  async settleMatchOutcome({ won, prizeCoins = 0, xpEarned = 50 }) {
    if (!this.user) return null;
    const p = this.profile || this.buildFallbackProfile(this.user);
    let level = Number(p.level || 1);
    let xp = Number(p.xp || 0) + Number(xpEarned || 0);
    let nextLevelXp = Number(p.nextLevelXp || 1000);

    while (xp >= nextLevelXp) {
      xp -= nextLevelXp;
      level += 1;
      nextLevelXp = Math.round(nextLevelXp * 1.2);
    }

    const winStreak = won ? Number(p.winStreak || 0) + 1 : 0;
    const bestWinStreak = Math.max(Number(p.bestWinStreak || 0), winStreak);
    const gamesPlayed = Number(p.gamesPlayed || 0) + 1;
    const gamesWon = Number(p.gamesWon || 0) + (won ? 1 : 0);
    const coins = Number(p.coins || 0) + (won ? Number(prizeCoins || 0) : 0);
    const totalWinnings = Number(p.totalWinnings || 0) + (won ? Number(prizeCoins || 0) : 0);

    return this.updateProfile({
      level,
      xp,
      nextLevelXp,
      coins,
      gamesPlayed,
      gamesWon,
      winStreak,
      bestWinStreak,
      totalWinnings
    });
  }

  async fetchUserPublicProfile(uid) {
    if (!uid) return null;
    try {
      const snap = await get(ref(db, `users/${uid}`));
      if (!snap.exists()) return null;
      const d = snap.val();
      return {
        uid,
        name: d.name || "Opponent",
        level: Number(d.level ?? 1),
        rank: d.rank || "Challenger",
        country: d.country || "LK",
        avatarSvg: d.avatarSvg || buildDefaultAvatarSvg(d.name || "Opponent"),
        avatarFrame: d.avatarFrame || "frame-default",
        equippedStriker: d.equippedStriker || "redline",
        equippedPuck: d.equippedPuck || "candy",
        online: Boolean(d.online)
      };
    } catch (_) {
      return null;
    }
  }

  async logout() {
    if (this.user) {
      await update(ref(db, `users/${this.user.uid}`), { online: false }).catch(() => {});
    }
    await signOut(auth).catch(() => {});
    this.user = null;
    this.profile = null;
    this.notify();
  }
}

export const AuthService = new AuthManager();
