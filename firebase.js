import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDnC7N3Yl1_t1dvBLKawVND1-ZVozJxqX4",
  authDomain: "caram-game-d6a41.firebaseapp.com",
  databaseURL: "https://caram-game-d6a41-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "caram-game-d6a41",
  storageBucket: "caram-game-d6a41.firebasestorage.app",
  messagingSenderId: "350574889547",
  appId: "1:350574889547:web:5991b5ae657b453da21bce",
  measurementId: "G-J8EYHQELLS"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
