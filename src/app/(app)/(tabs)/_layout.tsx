import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export const unstable_settings = {
  initialRouteName: "index",
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        animation: "shift",
        tabBarActiveTintColor: "#1D61E7",
        tabBarInactiveTintColor: "#64748B",
        tabBarStyle: {
          position: "absolute",
          bottom: 18,
          left: 16,
          right: 16,
          backgroundColor: "#FFFFFF",
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: "#E2E8F0",
          borderRadius: 28,
          height: 60,
          paddingBottom: 6,
          paddingTop: 6,
          elevation: 6,
          shadowColor: "#0F254A",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Beranda",
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={22}
              color={typeof color === "string" ? color : "#64748B"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="create-report"
        options={{
          title: "Laporan",
          headerTitle: "Buat Laporan",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "document-text" : "document-text-outline"}
              size={22}
              color={typeof color === "string" ? color : "#64748B"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="weather"
        options={{
          title: "Cuaca",
          headerTitle: "Cuaca Area Kampus",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "partly-sunny" : "partly-sunny-outline"}
              size={22}
              color={typeof color === "string" ? color : "#64748B"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="notification-settings"
        options={{
          title: "Notifikasi",
          headerTitle: "Pengaturan Notifikasi",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "notifications" : "notifications-outline"}
              size={22}
              color={typeof color === "string" ? color : "#64748B"}
            />
          ),
        }}
      />
    </Tabs>
  );
}
