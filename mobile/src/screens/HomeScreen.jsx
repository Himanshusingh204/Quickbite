import React from "react";
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from "react-native";
import { COLORS, RESTAURANT_INFO } from "../constants";
import { isOpenNow, to12h } from "../lib/hours";
import DishCard from "../components/DishCard";

export default function HomeScreen({
  items,
  settings,
  loading,
  error,
  onRefresh,
  onNavigate,
  onSelectDish,
}) {
  const popular = items.filter((d) => d.popular && d.available !== false);
  const special = settings?.special
    ? items.find((d) => d.id === settings.special)
    : null;
  const open = isOpenNow(settings?.open_time, settings?.close_time);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={onRefresh}
          tintColor={COLORS.orange}
        />
      }
    >
      <View style={styles.hero}>
        <View style={styles.badgeRow}>
          <View
            style={[
              styles.openBadge,
              {
                backgroundColor: open
                  ? "rgba(34,197,94,0.16)"
                  : "rgba(255,45,45,0.16)",
              },
            ]}
          >
            <Text
              style={[
                styles.openText,
                { color: open ? COLORS.green : COLORS.red },
              ]}
            >
              ● {open ? "Open Now" : "Closed"}
            </Text>
          </View>
          {settings?.open_time && settings?.close_time ? (
            <Text style={styles.hoursText}>
              {to12h(settings.open_time)} – {to12h(settings.close_time)}
            </Text>
          ) : null}
        </View>

        <Text style={styles.brand}>{RESTAURANT_INFO.name}</Text>
        <Text style={styles.tagline}>
          {settings?.tagline ||
            "Freshly prepared Indian, Chinese, South Indian & fast-food favourites."}
        </Text>

        <View style={styles.ctaRow}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => onNavigate("menu")}
          >
            <Text style={styles.primaryText}>Browse Menu</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => onNavigate("contact")}
          >
            <Text style={styles.secondaryText}>Reserve Table</Text>
          </TouchableOpacity>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={onRefresh} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {special ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Chef&apos;s Today&apos;s Special</Text>
          <DishCard dish={special} onPress={onSelectDish} />
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Popular Dishes</Text>
          <TouchableOpacity onPress={() => onNavigate("menu")}>
            <Text style={styles.seeAll}>See all →</Text>
          </TouchableOpacity>
        </View>

        {popular.length === 0 && !loading ? (
          <Text style={styles.empty}>No popular dishes listed right now.</Text>
        ) : (
          popular.map((dish) => (
            <DishCard key={dish.id} dish={dish} onPress={onSelectDish} />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 18, paddingBottom: 32 },
  hero: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  openBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  openText: { fontSize: 12, fontWeight: "700" },
  hoursText: { color: COLORS.muted, fontSize: 12 },
  brand: {
    color: COLORS.text,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  tagline: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  ctaRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: COLORS.orange,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  primaryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: COLORS.surface2,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryText: { color: COLORS.text, fontWeight: "700", fontSize: 14 },
  errorBox: {
    marginTop: 16,
    backgroundColor: "rgba(255,45,45,0.12)",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  section: { marginTop: 24 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
    marginBottom: 12,
  },
  seeAll: { color: COLORS.orange, fontWeight: "700", fontSize: 13 },
  empty: { color: COLORS.muted, fontSize: 14 },
});
