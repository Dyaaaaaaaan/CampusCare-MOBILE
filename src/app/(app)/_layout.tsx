import { Stack } from "expo-router";

export default function AppLayout() {
  // Listener tap notifikasi ditangani satu kali oleh NotificationObserver
  // di src/app/_layout.tsx agar tidak terjadi redirect ganda saat login/cold-start.
  return (
    <Stack
      screenOptions={{
        animation: "slide_from_right",
        animationDuration: 200,
        gestureEnabled: true,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="detail" options={{ title: "Detail Laporan" }} />
      <Stack.Screen name="profile" options={{ title: "Profil" }} />
      <Stack.Screen
        name="explore"
        options={{ title: "Tentang CampusCare" }}
      />
    </Stack>
  );
}
