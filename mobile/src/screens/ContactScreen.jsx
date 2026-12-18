import React, { useState } from "react";
import {
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Linking,
  StyleSheet,
} from "react-native";
import { COLORS, RESTAURANT_INFO } from "../constants";
import { sendContact, sendReservation } from "../lib/api";

export default function ContactScreen({ settings }) {
  const [mode, setMode] = useState("reserve"); // "reserve" | "message"
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:30");
  const [guests, setGuests] = useState("2");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function handleSubmit() {
    setFeedback(null);
    setSubmitting(true);
    try {
      if (mode === "reserve") {
        await sendReservation({
          name,
          phone,
          date,
          time,
          guests: Number(guests),
          note,
        });
        setFeedback({
          ok: true,
          text: "Reservation request sent! We will confirm by phone.",
        });
        setNote("");
      } else {
        await sendContact({ name, phone, message });
        setFeedback({
          ok: true,
          text: "Message sent! Thank you for reaching out.",
        });
        setMessage("");
      }
    } catch (err) {
      setFeedback({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.infoCard}>
        <Text style={styles.heading}>Visit Us</Text>
        <Text style={styles.infoLine}>
          📍 {settings?.address || "Sardarpura, Jodhpur"}
        </Text>
        <Text style={styles.infoLine}>
          🕒 {settings?.hours || "Daily: 10:00 AM – 11:00 PM"}
        </Text>
        <Text style={styles.infoLine}>📞 {RESTAURANT_INFO.phone}</Text>

        <View style={styles.quickActions}>
          {RESTAURANT_INFO.tel ? (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => Linking.openURL(`tel:${RESTAURANT_INFO.tel}`)}
            >
              <Text style={styles.actionText}>Call Restaurant</Text>
            </TouchableOpacity>
          ) : null}
          {settings?.whatsapp ? (
            <TouchableOpacity
              style={[styles.actionBtn, styles.waBtn]}
              onPress={() =>
                Linking.openURL(`https://wa.me/${settings.whatsapp}`)
              }
            >
              <Text style={styles.actionText}>WhatsApp</Text>
            </TouchableOpacity>
          ) : null}
          {settings?.review_url ? (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => Linking.openURL(settings.review_url)}
            >
              <Text style={styles.actionText}>Leave Review</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          onPress={() => {
            setMode("reserve");
            setFeedback(null);
          }}
          style={[styles.tab, mode === "reserve" && styles.tabActive]}
        >
          <Text style={styles.tabText}>Reserve a Table</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            setMode("message");
            setFeedback(null);
          }}
          style={[styles.tab, mode === "message" && styles.tabActive]}
        >
          <Text style={styles.tabText}>Send Message</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.form}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={COLORS.muted}
          style={styles.input}
        />
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="Phone (e.g. +91 98765 43210)"
          placeholderTextColor={COLORS.muted}
          keyboardType="phone-pad"
          style={styles.input}
        />

        {mode === "reserve" ? (
          <>
            <View style={styles.row}>
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder="Date (YYYY-MM-DD)"
                placeholderTextColor={COLORS.muted}
                style={[styles.input, styles.half]}
              />
              <TextInput
                value={time}
                onChangeText={setTime}
                placeholder="Time (HH:MM)"
                placeholderTextColor={COLORS.muted}
                style={[styles.input, styles.half]}
              />
            </View>
            <TextInput
              value={guests}
              onChangeText={setGuests}
              placeholder="Number of guests (1–50)"
              placeholderTextColor={COLORS.muted}
              keyboardType="number-pad"
              style={styles.input}
            />
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Special request (optional)"
              placeholderTextColor={COLORS.muted}
              style={styles.input}
            />
          </>
        ) : (
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Your message..."
            placeholderTextColor={COLORS.muted}
            multiline
            numberOfLines={4}
            style={[styles.input, styles.textarea]}
          />
        )}

        {feedback ? (
          <Text
            style={[
              styles.feedback,
              { color: feedback.ok ? COLORS.green : COLORS.red },
            ]}
          >
            {feedback.text}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          disabled={submitting}
          onPress={handleSubmit}
        >
          <Text style={styles.submitText}>
            {submitting
              ? "Sending..."
              : mode === "reserve"
              ? "Request Reservation"
              : "Send Message"}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 18, paddingBottom: 36 },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heading: { color: COLORS.text, fontSize: 19, fontWeight: "800", marginBottom: 10 },
  infoLine: { color: COLORS.muted, fontSize: 14, marginBottom: 6 },
  quickActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  actionBtn: {
    backgroundColor: COLORS.surface2,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  waBtn: { backgroundColor: "rgba(34,197,94,0.18)", borderColor: COLORS.green },
  actionText: { color: COLORS.text, fontWeight: "700", fontSize: 13 },
  tabs: { flexDirection: "row", gap: 8, marginTop: 20, marginBottom: 14 },
  tab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: { backgroundColor: COLORS.orange, borderColor: COLORS.orange },
  tabText: { color: COLORS.text, fontWeight: "700", fontSize: 14 },
  form: { gap: 10 },
  input: {
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textarea: { minHeight: 96, textAlignVertical: "top" },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  feedback: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  submitBtn: {
    backgroundColor: COLORS.orange,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  submitText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
});
