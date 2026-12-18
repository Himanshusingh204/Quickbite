import React, { useState } from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { COLORS, CAT_EMOJI, SPICE_LABELS, formatCategory } from "../constants";
import { resolveImageUrl } from "../lib/api";

export default function DishCard({ dish, onPress }) {
  const [imgFailed, setImgFailed] = useState(false);
  const soldOut = dish.available === false;
  const spiceLabel = SPICE_LABELS[dish.spice ?? 1] || "Medium";
  const imageUri = !imgFailed ? resolveImageUrl(dish.image) : null;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={() => onPress?.(dish)}
      style={[styles.card, soldOut && styles.cardSoldOut]}
    >
      <View style={styles.topRow}>
        <View style={styles.emojiBox}>
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.thumb}
              onError={() => setImgFailed(true)}
            />
          ) : (
            <Text style={styles.emoji}>{CAT_EMOJI[dish.category] || "🍽️"}</Text>
          )}
        </View>

        <View style={styles.headerInfo}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.vegBox,
                { borderColor: dish.veg !== false ? COLORS.green : COLORS.red },
              ]}
            >
              <View
                style={[
                  styles.vegDot,
                  {
                    backgroundColor:
                      dish.veg !== false ? COLORS.green : COLORS.red,
                  },
                ]}
              />
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {dish.name}
            </Text>
          </View>

          <Text style={styles.meta}>
            {formatCategory(dish.category)} · {spiceLabel}
          </Text>
        </View>

        <Text style={styles.price}>₹{dish.price}</Text>
      </View>

      <Text style={styles.desc} numberOfLines={2}>
        {dish.description}
      </Text>

      <View style={styles.badges}>
        {dish.popular && (
          <View style={[styles.badge, styles.popularBadge]}>
            <Text style={styles.popularText}>★ Popular</Text>
          </View>
        )}
        {soldOut && (
          <View style={[styles.badge, styles.soldOutBadge]}>
            <Text style={styles.soldOutText}>Sold out today</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  cardSoldOut: {
    opacity: 0.6,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emojiBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: COLORS.surface2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumb: {
    width: "100%",
    height: "100%",
  },
  emoji: {
    fontSize: 22,
  },
  headerInfo: {
    flex: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  vegBox: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  vegDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  name: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },
  meta: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  price: {
    color: COLORS.orange,
    fontSize: 17,
    fontWeight: "800",
  },
  desc: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
  },
  badges: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  popularBadge: {
    backgroundColor: "rgba(255, 214, 10, 0.14)",
  },
  popularText: {
    color: COLORS.yellow,
    fontSize: 11,
    fontWeight: "700",
  },
  soldOutBadge: {
    backgroundColor: "rgba(255, 45, 45, 0.16)",
  },
  soldOutText: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: "700",
  },
});
