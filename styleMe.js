// styleMe.js

// Categories we support
export const CATEGORIES = ["Top", "Bottom", "Shoes", "Outerwear", "Accessory"];

/**
 * Pick a simple outfit from saved items.
 * Prefers Top + Bottom (+ Shoes if available),
 * otherwise returns up to 3 random unique items.
 */
export function suggestOutfit(items = []) {
  // Bucket items by category
  const byCat = Object.fromEntries(CATEGORIES.map(c => [c, []]));
  for (const it of items || []) {
    const c = (it.category || "").trim();
    if (byCat[c]) byCat[c].push(it);
  }

  // helper to pick a random item from an array
  const pick = (arr) =>
    arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;

  const outfit = [];

  // Preferred combo: Top + Bottom (+ Shoes)
  const top = pick(byCat.Top);
  const bottom = pick(byCat.Bottom);
  const shoes = pick(byCat.Shoes);

  if (top && bottom) {
    outfit.push(top, bottom);
    if (shoes) outfit.push(shoes);
  } else {
    // Fallback: up to 3 random, non-duplicate items
    const shuffled = [...(items || [])].sort(() => Math.random() - 0.5);
    for (const it of shuffled) {
      if (!outfit.find(o => o?.id === it.id)) outfit.push(it);
      if (outfit.length >= 3) break;
    }
  }

  return outfit.filter(Boolean);
}