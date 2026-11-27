import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp
} from "firebase/firestore";
import { auth, db } from "./firebaseConfig.js";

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

export function usernameToAuthEmail(username) {
  const cleaned = String(username || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  if (!cleaned || cleaned.length < 2) {
    throw new Error("Username අවම වශයෙන් අකුරු/ඉලක්කම් 2ක්වත් තිබිය යුතුය (a-z, 0-9).");
  }
  return `${cleaned}@carrompool.local`;
}

export function subscribeToAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function createNewProfile(username, password) {
  const cleanName = String(username || "").trim();
  const email = usernameToAuthEmail(cleanName);

  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const uid = credential.user.uid;
  const tagNum = Math.floor(10000 + Math.random() * 90000);

  const profileDoc = {
    uid,
    username: cleanName,
    playerId: `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "player"}_${tagNum}`,
    rank: "Guru",
    country: "LK",
    coins: 2500,
    gems: 50,
    level: 1,
    xp: 0,
    nextLevelXp: 1000,
    equippedStriker: "redline",
    equippedPuck: "candy",
    stats: {
      gamesWon: 0,
      gamesPlayed: 0,
      winStreak: 0,
      bestWinStreak: 0,
      totalWinnings: 0
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(doc(db, "players", uid), profileDoc);
  return { uid, ...profileDoc };
}

export async function loginWithUsernamePassword(username, password) {
  const cleanName = String(username || "").trim();
  const email = usernameToAuthEmail(cleanName);

  const credential = await signInWithEmailAndPassword(auth, email, password);
  const uid = credential.user.uid;
  const docRef = doc(db, "players", uid);
  const snap = await getDoc(docRef);

  if (snap.exists()) {
    await updateDoc(docRef, { updatedAt: serverTimestamp() });
    return { uid, ...snap.data() };
  }

  const fallbackDoc = {
    uid,
    username: cleanName,
    playerId: `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "player"}_${Math.floor(10000 + Math.random() * 90000)}`,
    rank: "Guru",
    country: "LK",
    coins: 2500,
    gems: 50,
    level: 1,
    xp: 0,
    nextLevelXp: 1000,
    equippedStriker: "redline",
    equippedPuck: "candy",
    stats: {
      gamesWon: 0,
      gamesPlayed: 0,
      winStreak: 0,
      bestWinStreak: 0,
      totalWinnings: 0
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(docRef, fallbackDoc);
  return { uid, ...fallbackDoc };
}

export async function fetchPlayerProfile(uid) {
  const snap = await getDoc(doc(db, "players", uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

export async function syncPlayerProfile(uid, patch) {
  if (!uid) return;
  await updateDoc(doc(db, "players", uid), {
    ...patch,
    updatedAt: serverTimestamp()
  });
}

export async function logoutPlayer() {
  await signOut(auth);
}
