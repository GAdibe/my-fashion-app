// App.js — simplified, stable version that matches lib/storage.js

import * as React from "react";
import {
  View,
  Text,
  SafeAreaView,
  StatusBar,
  Pressable,
  FlatList,
  Image,
  TextInput,
  Alert,
  Share,
  StyleSheet,
  Animated,
} from "react-native";
import * as ImagePicker from "expo-image-picker";

// Storage helpers (local, from lib/storage.js)
import {
  loadWardrobe,
  addToWardrobe,
  removeFromWardrobe,
  clearWardrobe,
  loadOutfits,
  addOutfit,
  clearOutfits,
} from "./lib/storage";

/* =========================== constants =========================== */

const CATEGORIES = ["Top", "Bottom", "Shoes", "Outerwear", "Accessory"];

function pill(label, selected, onPress) {
  return (
    <Pressable
      key={label}
      onPress={onPress}
      style={[
        styles.pill,
        selected && styles.pillOn,
      ]}
    >
      <Text style={[styles.pillText, selected && styles.pillTextOn]}>
        {label}
      </Text>
    </Pressable>
  );
}

/* =============================== App ============================== */

export default function App() {
  const [tab, setTab] = React.useState("Wardrobe");

  // Wardrobe + saved outfits
  const [items, setItems] = React.useState([]);   // [{id, uri, category, note}]
  const [saved, setSaved] = React.useState([]);   // [{id, parts:[item], ts}]
  const [search, setSearch] = React.useState("");

  // Add item state
  const [category, setCategory] = React.useState("Top");

  // Suggestion state
  const [suggestion, setSuggestion] = React.useState([]);
  const scale = React.useRef(new Animated.Value(1)).current;

  // boot: load from AsyncStorage
  React.useEffect(() => {
    (async () => {
      const w = await loadWardrobe();
      setItems(w);
      const o = await loadOutfits();
      setSaved(o);
    })();
  }, []);

  /* ------------------------ derived: filtered ------------------------ */

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.category?.toLowerCase().includes(q) ||
        String(i.note || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  /* --------------------------- actions --------------------------- */

  async function pickImage(fromCamera = false) {
    try {
      const permission =
        fromCamera
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (permission.status !== "granted") {
        Alert.alert("Permission needed", "Please grant access to continue.");
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.9,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.9,
          });

      if (result.canceled) return;
      const uri = result.assets?.[0]?.uri;
      if (!uri) return;

      const newItem = await addToWardrobe({ uri, category, note: "" });
      setItems((prev) => [newItem, ...prev]);
      setTab("Wardrobe");
    } catch (err) {
      console.warn("pickImage failed:", err);
    }
  }

  function confirmDelete(item) {
    Alert.alert("Delete item?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await removeFromWardrobe(item.id);
          setItems((prev) => prev.filter((x) => x.id !== item.id));
        },
      },
    ]);
  }

  function confirmClearAll() {
    if (!items.length) return;
    Alert.alert("Clear all items?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          await clearWardrobe();
          setItems([]);
        },
      },
    ]);
  }

  async function shareWardrobe() {
    try {
      const count = items.length;
      const msg =
        count === 0
          ? "My wardrobe is empty in the app right now."
          : `My wardrobe currently has ${count} item${count === 1 ? "" : "s"}!`;
      await Share.share({ message: msg });
    } catch (e) {
      console.warn("share failed:", e);
    }
  }

  /* ----------------------- style me (suggest) ----------------------- */

  function randomPick(arr) {
    return arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  }

  function suggestOutfit() {
    if (!items.length) return [];
    // Simple: pick a single random item for now (screenshot showed a single Top)
    const pick = randomPick(items);
    return pick ? [pick] : [];
  }

  function spin() {
    const next = suggestOutfit(items);
    setSuggestion(next);

    // tiny bounce
    scale.setValue(0.98);
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      friction: 3,
      tension: 120,
    }).start();
  }

  async function saveCurrentOutfit() {
    if (!suggestion.length) return;
    const savedOutfit = await addOutfit(suggestion);
    setSaved((prev) => [savedOutfit, ...prev]);
    Alert.alert("Saved!", "This outfit was saved.");
  }

  function confirmClearOutfits() {
    if (!saved.length) return;
    Alert.alert("Clear all saved outfits?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          await clearOutfits();
          setSaved([]);
        },
      },
    ]);
  }

  /* ---------------------------- UI Parts --------------------------- */

  const HeaderTabs = (
    <View style={styles.tabs}>
      {["Wardrobe", "Add Item", "Style Me"].map((t) => (
        <Pressable
          key={t}
          onPress={() => setTab(t)}
          style={[styles.tab, tab === t && styles.tabOn]}
        >
          <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>
            {t}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  function WardrobeItem({ item }) {
    return (
      <Pressable onLongPress={() => confirmDelete(item)} style={styles.card}>
        <Image source={{ uri: item.uri }} style={styles.cardImage} />
        <Text style={styles.caption}>{item.category || "Item"}</Text>
      </Pressable>
    );
  }

  const WardrobeScreen = (
    <View style={styles.section}>
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Style Me</Text>
        <Text style={styles.panelSub}>Long-press an image to delete it.</Text>

        <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
          <Pressable style={styles.primaryBtn} onPress={shareWardrobe}>
            <Text style={styles.primaryBtnText}>Share</Text>
          </Pressable>
          <Pressable
            style={[styles.dangerBtn, !items.length && { opacity: 0.5 }]}
            onPress={confirmClearAll}
            disabled={!items.length}
          >
            <Text style={styles.dangerBtnText}>
              Clear All {items.length ? `(${items.length})` : ""}
            </Text>
          </Pressable>
        </View>
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search wardrobe..."
        placeholderTextColor="#888"
        style={styles.search}
      />

      <FlatList
        data={filteredItems}
        keyExtractor={(it) => it.id}
        renderItem={WardrobeItem}
        numColumns={1}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 120,
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>No items yet. Add one in “Add Item”.</Text>
        }
      />
    </View>
  );

  const AddItemScreen = (
    <View style={styles.section}>
      <Text style={styles.pageTitle}>Add Item</Text>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Choose category</Text>

        <View style={styles.pillRow}>
          {CATEGORIES.map((c) =>
            pill(c, c === category, () => setCategory(c))
          )}
        </View>

        <View style={{ flexDirection: "row", gap: 16, marginTop: 16 }}>
          <Pressable style={styles.primaryBtn} onPress={() => pickImage(false)}>
            <Text style={styles.primaryBtnText}>Pick from Library</Text>
          </Pressable>
          <Pressable style={styles.primaryBtn} onPress={() => pickImage(true)}>
            <Text style={styles.primaryBtnText}>Take a Photo</Text>
          </Pressable>
        </View>

        <Text style={styles.panelSub}>
          Items save to your device. Long-press to delete them later.
        </Text>
      </View>
    </View>
  );

  const StyleMeScreen = (
    <View style={styles.section}>
      <Text style={styles.pageTitle}>Style Me</Text>

      <View style={styles.suggestBox}>
        <Text style={styles.panelTitle}>Suggested Outfit</Text>

        <Animated.View style={{ transform: [{ scale }] }}>
          {suggestion.length ? (
            <View style={styles.soloCard}>
              <Image
                source={{ uri: suggestion[0].uri }}
                style={styles.soloImage}
              />
              <Text style={styles.caption}>{suggestion[0].category || "Item"}</Text>
            </View>
          ) : (
            <Text style={styles.empty}>Tap “Suggest Again”.</Text>
          )}
        </Animated.View>

        <Pressable
          style={[styles.primaryBtn, { marginTop: 12 }]}
          onPress={spin}
          disabled={!items.length}
        >
          <Text style={styles.primaryBtnText}>Suggest Again</Text>
        </Pressable>

        <Pressable
          style={[styles.secondaryBtn, { marginTop: 8 }]}
          onPress={saveCurrentOutfit}
          disabled={!suggestion.length}
        >
          <Text style={styles.secondaryBtnText}>Save Outfit</Text>
        </Pressable>
      </View>

      <Text style={[styles.panelTitle, { marginTop: 16, marginLeft: 16 }]}>
        Saved Outfits
      </Text>

      <FlatList
        data={saved}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 160 }}
        renderItem={({ item }) => (
          <View style={styles.savedRow}>
            <Image source={{ uri: item.parts?.[0]?.uri }} style={styles.savedImg} />
            <View style={{ flex: 1 }}>
              <Text style={styles.savedLabel}>
                {item.parts?.[0]?.category || "Outfit"}
              </Text>
              <Text style={styles.savedSub}>
                Saved {new Date(item.ts || Date.now()).toLocaleString()}
              </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptySmall}>No saved outfits yet.</Text>
        }
        ListFooterComponent={
          <Pressable
            style={[styles.dangerBtn, { marginTop: 12 }]}
            onPress={confirmClearOutfits}
            disabled={!saved.length}
          >
            <Text style={styles.dangerBtnText}>
              Clear Saved {saved.length ? `(${saved.length})` : ""}
            </Text>
          </Pressable>
        }
      />
    </View>
  );

  /* ------------------------------ render ------------------------------ */

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      {HeaderTabs}
      {tab === "Wardrobe" && WardrobeScreen}
      {tab === "Add Item" && AddItemScreen}
      {tab === "Style Me" && StyleMeScreen}
    </SafeAreaView>
  );
}

/* ============================== styles ============================== */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },

  tabs: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#eee",
  },
  tabOn: { backgroundColor: "#111" },
  tabText: { color: "#111", fontWeight: "600" },
  tabTextOn: { color: "#fff" },

  section: { flex: 1 },

  pageTitle: {
    fontSize: 34,
    fontWeight: "800",
    marginTop: 8,
    marginLeft: 16,
    marginBottom: 6,
  },

  panel: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#f4f4f4",
  },
  panelTitle: { fontSize: 18, fontWeight: "800" },
  panelSub: { color: "#555", marginTop: 8 },

  search: {
    height: 44,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#ddd",
    paddingHorizontal: 12,
    color: "#111",
  },

  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 12 },
  pill: {
    backgroundColor: "#eee",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillOn: { backgroundColor: "#111" },
  pillText: { color: "#111", fontWeight: "700" },
  pillTextOn: { color: "#fff" },

  primaryBtn: {
    backgroundColor: "#111",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: { color: "#fff", fontWeight: "800" },

  secondaryBtn: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ddd",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryBtnText: { color: "#111", fontWeight: "800" },

  dangerBtn: {
    backgroundColor: "#c62828",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  dangerBtnText: { color: "#fff", fontWeight: "800" },

  card: {
    marginBottom: 14,
    borderRadius: 16,
    backgroundColor: "#fff",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#e8e8e8",
  },
  cardImage: { width: "100%", height: 360, backgroundColor: "#f0f0f0" },
  caption: {
    textAlign: "center",
    paddingVertical: 8,
    fontWeight: "700",
    color: "#111",
  },

  empty: {
    textAlign: "center",
    color: "#666",
    marginTop: 24,
    paddingHorizontal: 16,
  },
  emptySmall: {
    textAlign: "center",
    color: "#666",
    marginTop: 8,
  },

  suggestBox: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#f4f4f4",
  },
  soloCard: {
    marginTop: 12,
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#e8e8e8",
  },
  soloImage: {
    width: "100%",
    height: 320,
    backgroundColor: "#f0f0f0",
  },

  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "#eee",
  },
  savedImg: { width: 64, height: 64, borderRadius: 8, backgroundColor: "#eee" },
  savedLabel: { fontWeight: "800", color: "#111" },
  savedSub: { color: "#666", marginTop: 2 },
});