// lib/firebase.js
// Single source of truth for Firebase in the app

import { getApps, getApp, initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Auth with AsyncStorage persistence for React Native
import {
  initializeAuth,
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  getReactNativePersistence,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

// --- Your Firebase Web config (copy EXACTLY from Firebase console) ---
const firebaseConfig = {
  apiKey: "AIzaSyClET3PAyZwvIf9uFTzcuVB1wRI2jIbZoE",
  authDomain: "my-fashion-app-c339c.firebaseapp.com",
  projectId: "my-fashion-app-c339c",
  storageBucket: "my-fashion-app-c339c.firebasestorage.app",
  messagingSenderId: "949411152952",
  appId: "1:949411152952:web:eb0d679b0e0e945481d2cd",
  measurementId: "G-S1T705PG0W"
};

// Initialize (avoid re-initializing on Fast Refresh)
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Auth: prefer initializeAuth (once). If it was already created, fall back to getAuth.
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  // initializeAuth can only be called once; during refresh we just get the existing instance
  auth = getAuth(app);
}

// Core services
const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };

/**
 * Ensure we have an (anonymous) signed-in user so we can
 * scope saved outfits by UID without a full login flow.
 */
export async function ensureAnonAuth() {
  if (!auth.currentUser) {
    await signInAnonymously(auth);
  }
  if (!ensureAnonAuth._listening) {
    onAuthStateChanged(auth, () => {});
    ensureAnonAuth._listening = true;
  }
  return auth.currentUser;
}
