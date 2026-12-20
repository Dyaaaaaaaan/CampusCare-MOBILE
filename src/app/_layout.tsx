import { AuthProvider, useAuth } from "@/store/auth-context";
import NotificationObserver from "@/components/notification-observer";
import { ReportProvider } from "@/store/reports-store";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRouter,
  useSegments,
} from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  useColorScheme,
  View,
} from "react-native";

// Navigation guard: memeriksa route aktif lewat useSegments()
// lalu mengarahkan user sesuai status autentikasi.
function RootNavigator() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [showSplash, setShowSplash] = useState(false);

  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.5)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const splashOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 5,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.delay(800),
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowSplash(false);
    });
  }, [logoOpacity, logoScale, textOpacity, splashOpacity]);

  useEffect(() => {
    // RULE 1: selama sesi masih dipulihkan dari vault, jangan redirect.
    if (isLoading) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!user && !inAuthGroup) {
      // RULE 2 & 4: belum login / sudah logout -> ke halaman login.
      router.replace("/login");
    } else if (user && inAuthGroup) {
      // RULE 3: sudah login tapi masih di halaman login -> ke aplikasi.
      router.replace("/");
    }
  }, [user, isLoading, segments, router]);

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          animationDuration: 200,
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
      </Stack>

      <NotificationObserver />

      {/* Smooth loading shield: mencegah layout flickering saat startup. */}
      {isLoading ? (
        <View style={[StyleSheet.absoluteFill, styles.loading]} />
      ) : null}

      {/* Splash screen hanya muncul sekali saat awal membuka aplikasi */}
      {showSplash ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.splash,
            { opacity: splashOpacity },
          ]}
        >
          <Animated.Image
            source={require("../../assets/images/campuscare-logo.png")}
            style={[
              styles.splashLogo,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          />
          <Animated.Text style={[styles.splashTitle, { opacity: textOpacity }]}>
            CampusCare
          </Animated.Text>
        </Animated.View>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={DefaultTheme}>
      <AuthProvider>
        <ReportProvider>
          <RootNavigator />
        </ReportProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F4F8FC",
  },
  splash: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F4F8FC",
    zIndex: 99,
  },
  splashLogo: {
    width: 100,
    height: 100,
    resizeMode: "contain",
  },
  splashTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#172B4D",
    marginTop: 10,
  },
});
