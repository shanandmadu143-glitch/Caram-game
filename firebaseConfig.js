import { initializeApp, getApps, getApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyDnC7N3Yl1_t1dvBLKawVND1-ZVozJxqX4",
  authDomain: "caram-game-d6a41.firebaseapp.com",
  projectId: "caram-game-d6a41",
  storageBucket: "caram-game-d6a41.firebasestorage.app",
  messagingSenderId: "350574889547",
  appId: "1:350574889547:web:32eb99da57bf9219a21bce",
  measurementId: "G-QE5F3VDLW1"
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export let analytics = null;
if (typeof window !== "undefined") {
  isSupported()
    .then((ok) => {
      if (ok) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {});
}
