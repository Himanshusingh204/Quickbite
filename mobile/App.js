import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { COLORS } from "./src/constants";
import { fetchMenu, fetchSettings } from "./src/lib/api";
import HomeScreen from "./src/screens/HomeScreen";
import MenuScreen from "./src/screens/MenuScreen";
import ContactScreen from "./src/screens/ContactScreen";
import DishModal from "./src/components/DishModal";

const TABS = [
  { id: "home", label: "Home", icon: "🏠" },
  { id: "menu", label: "Menu", icon: "📖" },
  { id: "contact", label: "Reserve", icon: "📅" },
];

export default function App() {
  const [tab, setTab] = useState("home");
  const [items, setItems] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDish, setSelectedDish] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [menuData, siteData] = await Promise.all([
        fetchMenu(),
        fetchSettings(),
      ]);
      setItems(Array.isArray(menuData) ? menuData : []);
      setSettings(siteData || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <StatusBar style="light" />

        <View style={styles.body}>
          {tab === "home" && (
            <HomeScreen
              items={items}
              settings={settings}
              loading={loading}
              error={error}
              onRefresh={load}
              onNavigate={setTab}
              onSelectDish={setSelectedDish}
            />
          )}
          {tab === "menu" && (
            <MenuScreen
              items={items}
              loading={loading}
              error={error}
              onRefresh={load}
              onSelectDish={setSelectedDish}
            />
          )}
          {tab === "contact" && <ContactScreen settings={settings} />}
        </View>

        <View style={styles.tabBar}>
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setTab(t.id)}
                style={styles.tabItem}
              >
                <Text style={styles.tabIcon}>{t.icon}</Text>
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? COLORS.orange : COLORS.muted },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <DishModal
          dish={selectedDish}
          onClose={() => setSelectedDish(null)}
          onReserve={() => setTab("contact")}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  body: { flex: 1 },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  tabIcon: { fontSize: 18 },
  tabLabel: { fontSize: 11, fontWeight: "700" },
});
