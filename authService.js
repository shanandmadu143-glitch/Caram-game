import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebaseConfig.js";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export const DEFAULT_PLAYER_DATA = {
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

function usernameToEmail(username) {
  const clean = String(username || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  return `${clean || "player"}@carrompool.local`;
}

export async function createNewProfile(username, password) {
  const cleanName = String(username || "").trim();
  const email = usernameToEmail(cleanName);
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const uid = cred.user.uid;

  const profile = {
    ...DEFAULT_PLAYER_DATA,
    uid,
    username: cleanName,
    playerId: `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "user"}_${Math.floor(10000 + Math.random() * 90000)}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(doc(db, "players", uid), profile);
  return profile;
}

export async function loginWithUsernamePassword(username, password) {
  const cleanName = String(username || "").trim();
  const email = usernameToEmail(cleanName);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const uid = cred.user.uid;

  const snap = await getDoc(doc(db, "players", uid));
  if (snap.exists()) {
    return { uid, ...DEFAULT_PLAYER_DATA, ...snap.data() };
  }

  const fallbackProfile = {
    ...DEFAULT_PLAYER_DATA,
    uid,
    username: cleanName || DEFAULT_PLAYER_DATA.username,
    updatedAt: serverTimestamp()
  };
  await setDoc(doc(db, "players", uid), fallbackProfile, { merge: true });
  return fallbackProfile;
}

export async function fetchPlayerProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, "players", uid));
  if (!snap.exists()) return null;
  return { uid, ...DEFAULT_PLAYER_DATA, ...snap.data() };
}

export async function syncPlayerProfile(uid, data) {
  if (!uid) return;
  const { createdAt, ...rest } = data || {};
  await updateDoc(doc(db, "players", uid), {
    ...rest,
    updatedAt: serverTimestamp()
  }).catch(async () => {
    await setDoc(doc(db, "players", uid), {
      ...rest,
      updatedAt: serverTimestamp()
    }, { merge: true });
  });
}

export async function logoutPlayer() {
  await signOut(auth);
}

export function subscribeToAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

window.CarromFirebase = {
  DEFAULT_PLAYER_DATA,
  createNewProfile,
  loginWithUsernamePassword,
  fetchPlayerProfile,
  syncPlayerProfile,
  logoutPlayer,
  subscribeToAuth
};

window.dispatchEvent(new Event("carrom-firebase-ready"));
