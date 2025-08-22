// lib/storage.js
// Local data layer for the app (AsyncStorage only).
// Stores three buckets:
// - Wardrobe items     -> WARDROBE_KEY
// - Saved outfits      -> OUTFITS_KEY
// - Favorite item IDs  -> FAVORITES_KEY

import AsyncStorage from "@react-native-async-storage/async-storage";

/* ---------------------------- constants/keys ---------------------------- */

const WARDROBE_KEY = "@mf_wardrobe_v1";
const OUTFITS_KEY = "@mf_outfits_v1";
const FAVORITES_KEY = "@mf_favorites_v1";

/* -------------------------------- utils -------------------------------- */

function safeParse(json, fallback) {
  try {
    const v = JSON.parse(json);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

async function getJSON(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return fallback;
    return safeParse(raw, fallback);
  } catch {
    return fallback;
  }
}

async function setJSON(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`setJSON failed for ${key}:`, err);
  }
}

function uid() {
  return (
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 8)
  );
}

function isRemoteUri(uri = "") {
  return typeof uri === "string" && /^https?:\/\//i.test(uri);
}

function normalizeItem(partial = {}) {
  const item = {
    id: partial.id || uid(),
    uri: partial.uri || "",
    category: (partial.category || "").toLowerCase(), // "top" | "bottom" | ...
    note: partial.note || "",
    // keep any future props without crashing
    ...partial,
  };
  return item;
}

/* ------------------------------- wardrobe ------------------------------- */

export async function loadWardrobe() {
  return await getJSON(WARDROBE_KEY, []);
}

export async function saveWardrobe(items = []) {
  await setJSON(WARDROBE_KEY, items);
  return items;
}

export async function addItem(partial) {
  const items = await loadWardrobe();
  const item = normalizeItem(partial);
  items.push(item);
  await saveWardrobe(items);
  return item;
}

export async function removeItem(id) {
  const items = await loadWardrobe();
  const next = items.filter((i) => i.id !== id);
  await saveWardrobe(next);
  // also remove from favorites if present
  await unfavoriteItem(id);
  return next;
}

export async function clearWardrobe() {
  await setJSON(WARDROBE_KEY, []);
  // clearing wardrobe does not clear outfits/favorites automatically
  return [];
}

/* -------------------------------- outfits -------------------------------- */

export async function loadOutfits() {
  return await getJSON(OUTFITS_KEY, []);
}

export async function saveOutfits(outfits = []) {
  await setJSON(OUTFITS_KEY, outfits);
  return outfits;
}

/**
 * Outfit shape (suggested):
 * { id, items: [itemId, ...], createdAt }
 */
export async function addOutfit(outfit) {
  const outfits = await loadOutfits();
  const withId = {
    id: outfit?.id || uid(),
    items: Array.isArray(outfit?.items) ? outfit.items : [],
    createdAt: outfit?.createdAt || Date.now(),
    ...outfit,
  };
  outfits.unshift(withId);
  await saveOutfits(outfits);
  return withId;
}

export async function removeOutfit(id) {
  const outfits = await loadOutfits();
  const next = outfits.filter((o) => o.id !== id);
  await saveOutfits(next);
  return next;
}

export async function clearOutfits() {
  await setJSON(OUTFITS_KEY, []);
  return [];
}

/* ------------------------------- favorites ------------------------------- */

export async function loadFavorites() {
  // returns array of item ids
  return await getJSON(FAVORITES_KEY, []);
}

export async function saveFavorites(ids = []) {
  await setJSON(FAVORITES_KEY, ids);
  return ids;
}

export async function favoriteItem(id) {
  if (!id) return await loadFavorites();
  const ids = await loadFavorites();
  if (!ids.includes(id)) {
    ids.push(id);
    await saveFavorites(ids);
  }
  return ids;
}

export async function unfavoriteItem(id) {
  if (!id) return await loadFavorites();
  const ids = await loadFavorites();
  const next = ids.filter((x) => x !== id);
  await saveFavorites(next);
  return next;
}

export async function toggleFavorite(id) {
  const ids = await loadFavorites();
  if (ids.includes(id)) {
    return await unfavoriteItem(id);
  } else {
    return await favoriteItem(id);
  }
}

/* ----------------------------- convenience ------------------------------ */

/**
 * Load wardrobe items with an `isFavorite` flag merged in.
 * Useful for rendering lists.
 */
export async function loadWardrobeWithFavorites() {
  const [items, favs] = await Promise.all([
    loadWardrobe(),
    loadFavorites(),
  ]);
  const set = new Set(favs);
  return items.map((i) => ({ ...i, isFavorite: set.has(i.id) }));
}

/**
 * Replace an existing item by id (e.g., after editing).
 */
export async function upsertItem(updated) {
  const items = await loadWardrobe();
  const idx = items.findIndex((i) => i.id === updated.id);
  const normalized = normalizeItem(updated);
  if (idx === -1) {
    items.push(normalized);
  } else {
    items[idx] = { ...items[idx], ...normalized };
  }
  await saveWardrobe(items);
  return normalized;
}

/* ----------------------------- export default --------------------------- */

export default {
  // wardrobe
  loadWardrobe,
  saveWardrobe,
  addItem,
  removeItem,
  clearWardrobe,
  upsertItem,
  loadWardrobeWithFavorites,

  // outfits
  loadOutfits,
  saveOutfits,
  addOutfit,
  removeOutfit,
  clearOutfits,

  // favorites
  loadFavorites,
  saveFavorites,
  favoriteItem,
  unfavoriteItem,
  toggleFavorite,

  // helpers
  isRemoteUri,
  uid,
};