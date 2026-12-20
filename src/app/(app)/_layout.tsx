import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import { useEffect, useRef } from "react";

export default function AppLayout() {
  const router = useRouter();
  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null,
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  const routeToScreen = (
    response: Notifications.NotificationResponse | null,
  ) => {
    if (!response) return;
    const data = response.notification.request.content.data;
    console.log("Notification tapped with payload:", data);

    if (data?.reportId && typeof data.reportId === "string") {
      router.push({ pathname: "/detail", params: { id: data.reportId } });
    } else if (data?.screen && typeof data.screen === "string") {
      router.push(data.screen as any);
    } else {
      router.push("/");
    }
  };

  useEffect(() => {
    // 1. Cold-Start Handler (saat app dibuka dari kondisi mati total)
    Notifications.getLastNotificationResponseAsync().then((response) => {
      routeToScreen(response);
    });

    // 2. Foreground Arrival Listener (saat notifikasi masuk ketika app terbuka)
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log(
          "Foreground notification received:",
          notification.request.content,
        );
      });

    // 3. Tray Tap Response Listener (saat user tap notifikasi di system tray)
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        routeToScreen(response);
      });

    // 4. Cleanup listeners saat unmount
    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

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
