import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  ref,
  get,
  set,
  update,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { auth, db } from "./firebase.js";

export function createDefaultProfile(uid, customName = "wasana", country = "LK", avatar = "pirate") {
  const cleanName = (customName || "Player").trim().slice(0, 16) || "wasana";
  const randomNum = Math.floor(10000 + Math.random() * 89999);
  return {
    uid,
    name: cleanName,
    playerId: `${cleanName.replace(/\s+/g, "_")}_${randomNum}`,
    country,
    avatar,
    frame: "gold",
    rank: "Guru",
    level: 23,
    xp: 9289,
    xpMax: 10623,
    coins: 25000,
    gems: 2639,
    striker: "redline",
    pucks: "candy",
    totalWinnings: 5400000,
    dailyStreak: 7,
    gamesWon: 459,
    gamesPlayed: 784,
    winStreak: 7,
    bestStreak: 9,
    worldRank: "#674132",
    countryRank: "#11772",
    online: true,
    lastSeen: Date.now()
  };
}

export async function loadOrCreateProfile(user, extra = null) {
  const userRef = ref(db, `users/${user.uid}`);
  try {
    const snap = await get(userRef);
    if (snap.exists()) {
      const base = createDefaultProfile(user.uid);
      const merged = { ...base, ...snap.val(), uid: user.uid, online: true, lastSeen: Date.now() };
      await update(userRef, { online: true, lastSeen: Date.now() });
      onDisconnect(userRef).update({ online: false, lastSeen: Date.now() }).catch(() => {});
      return merged;
    }
    const defaultName = extra?.name || (user.email ? user.email.split("@")[0] : "wasana");
    const fresh = createDefaultProfile(
      user.uid,
      defaultName,
      extra?.country || "LK",
      extra?.avatar || "pirate"
    );
    await set(userRef, fresh);
    onDisconnect(userRef).update({ online: false, lastSeen: Date.now() }).catch(() => {});
    return fresh;
  } catch (err) {
    console.warn("Firebase DB fallback profile used:", err);
    return createDefaultProfile(
      user.uid,
      extra?.name || "wasana",
      extra?.country || "LK",
      extra?.avatar || "pirate"
    );
  }
}

export async function persistProfileUpdates(uid, updates) {
  if (!uid || !updates) return;
  try {
    await update(ref(db, `users/${uid}`), { ...updates, lastSeen: Date.now() });
  } catch (e) {
    console.warn("Profile sync warning:", e);
  }
}

export async function loginWithEmail(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signupWithEmail(email, password) {
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function loginAnonymously() {
  return signInAnonymously(auth);
}

export async function logoutUser() {
  return signOut(auth);
}
