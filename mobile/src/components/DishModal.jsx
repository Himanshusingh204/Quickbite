import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { COLORS, CAT_EMOJI, SPICE_LABELS, formatCategory } from "../constants";
import { resolveImageUrl } from "../lib/api";

export default function DishModal({ dish, onClose, onReserve }) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => { setImgFailed(false); }, [dish?.id]);
  if (!dish) return null;
  const soldOut = dish.available === false;
  const spiceLabel = SPICE_LABELS[dish.spice ?? 1] || "Medium";
  const imageUri = !imgFailed ? resolveImageUrl(dish.image) : null;

  return (
    <Modal
      visible={Boolean(dish)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.heroPhoto}
              onError={() => setImgFailed(true)}
            />
          ) : null}

          <View style={styles.header}>
            <View style={styles.emojiBox}>
              <Text style={styles.emoji}>
                {CAT_EMOJI[dish.category] || "🍽️"}
              </Text>
            </View>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>{dish.name}</Text>
              <Text style={styles.sub}>
                {formatCategory(dish.category)} ·{" "}
                {dish.veg !== false ? "Vegetarian" : "Non-Vegetarian"} ·{" "}
                {spiceLabel}
              </Text>
            </View>
            <Text style={styles.price}>₹{dish.price}</Text>
          </View>

          <Text style={styles.desc}>{dish.description}</Text>

          <View style={styles.statusRow}>
            <Text
              style={[
                styles.statusText,
                { color: soldOut ? COLORS.red : COLORS.green },
              ]}
            >
              {soldOut ? "● Sold out today" : "● Available for dine-in"}
            </Text>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={onClose}>
              <Text style={styles.secondaryText}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => {
                onClose?.();
                onReserve?.();
              }}
            >
              <Text style={styles.primaryText}>Reserve a Table</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.surface2,
    alignSelf: "center",
    marginBottom: 18,
  },
  heroPhoto: {
    width: "100%",
    height: 180,
    borderRadius: 16,
    marginBottom: 16,
    backgroundColor: COLORS.surface2,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emojiBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: { fontSize: 26 },
  titleBlock: { flex: 1 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  sub: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  price: { color: COLORS.orange, fontSize: 20, fontWeight: "800" },
  desc: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 16,
  },
  statusRow: { marginTop: 14 },
  statusText: { fontSize: 13, fontWeight: "700" },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 22,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.surface2,
    alignItems: "center",
  },
  secondaryText: { color: COLORS.text, fontWeight: "700" },
  primaryBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.orange,
    alignItems: "center",
  },
  primaryText: { color: "#FFFFFF", fontWeight: "800" },
});
