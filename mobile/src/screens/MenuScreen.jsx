import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from "react-native";
import {
  COLORS,
  CATEGORIES,
  CAT_EMOJI,
  formatCategory,
} from "../constants";
import DishCard from "../components/DishCard";

export default function MenuScreen({
  items,
  loading,
  error,
  onRefresh,
  onSelectDish,
}) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (vegOnly && item.veg === false) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, category, query, vegOnly]);

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search dishes..."
          placeholderTextColor={COLORS.muted}
          style={styles.search}
          clearButtonMode="while-editing"
        />

        <View style={styles.filterRow}>
          <TouchableOpacity
            onPress={() => setVegOnly((v) => !v)}
            style={[styles.vegPill, vegOnly && styles.vegPillActive]}
          >
            <Text style={[styles.vegText, vegOnly && styles.vegTextActive]}>
              ● Veg Only
            </Text>
          </TouchableOpacity>
          <Text style={styles.countText}>{filtered.length} dishes</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cats}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.catChip, active && styles.catChipActive]}
              >
                <Text style={styles.catText}>
                  {CAT_EMOJI[cat]} {formatCategory(cat)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={onRefresh} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={onRefresh}
            tintColor={COLORS.orange}
          />
        }
        renderItem={({ item }) => (
          <DishCard dish={item} onPress={onSelectDish} />
        )}
        ListEmptyComponent={
          !loading ? (
            <Text style={styles.empty}>
              No dishes match your current filters.
            </Text>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  controls: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  search: {
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  vegPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  vegPillActive: {
    backgroundColor: "rgba(34,197,94,0.16)",
    borderColor: COLORS.green,
  },
  vegText: { color: COLORS.muted, fontSize: 12, fontWeight: "700" },
  vegTextActive: { color: COLORS.green },
  countText: { color: COLORS.muted, fontSize: 12 },
  cats: { gap: 8, paddingVertical: 10 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: {
    backgroundColor: COLORS.orange,
    borderColor: COLORS.orange,
  },
  catText: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  list: { padding: 18, paddingBottom: 32 },
  empty: {
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 40,
    fontSize: 14,
  },
  errorBox: {
    margin: 18,
    marginBottom: 0,
    backgroundColor: "rgba(255,45,45,0.12)",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  errorText: { color: COLORS.red, flex: 1, fontSize: 13 },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.red,
    marginLeft: 10,
  },
  retryText: { color: "#FFF", fontWeight: "700", fontSize: 12 },
});
