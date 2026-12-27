import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Feedback = { type: "error" | "success"; message: string } | null;

let hasPlayedSplash = false;

export default function LoginScreen() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const shouldAnimateSplash = useRef(!hasPlayedSplash).current;

  const logoOpacity = useRef(
    new Animated.Value(shouldAnimateSplash ? 0 : 1)
  ).current;
  const logoScale = useRef(
    new Animated.Value(shouldAnimateSplash ? 1.35 : 1)
  ).current;
  const textOpacity = useRef(
    new Animated.Value(shouldAnimateSplash ? 0 : 1)
  ).current;
  const headerTranslateY = useRef(
    new Animated.Value(shouldAnimateSplash ? 150 : 0)
  ).current;
  const formOpacity = useRef(
    new Animated.Value(shouldAnimateSplash ? 0 : 1)
  ).current;
  const formTranslateY = useRef(
    new Animated.Value(shouldAnimateSplash ? 28 : 0)
  ).current;

  useEffect(() => {
    if (!shouldAnimateSplash) return;
    hasPlayedSplash = true;

    Animated.sequence([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 550,
        useNativeDriver: true,
      }),
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.delay(700),
      Animated.parallel([
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(headerTranslateY, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(formOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(formTranslateY, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [
    shouldAnimateSplash,
    logoOpacity,
    logoScale,
    textOpacity,
    headerTranslateY,
    formOpacity,
    formTranslateY,
  ]);

  async function handleAuth() {
    // Cegah multiple submission.
    if (loading) return;

    // Sanitasi input: kill the invisible spaces.
    const cleanEmail = email.trim();
    const cleanName = fullName.trim();

    if (!cleanEmail || !password) {
      setFeedback({ type: "error", message: "Email dan password wajib diisi." });
      return;
    }
    if (password.length < 6) {
      setFeedback({ type: "error", message: "Password minimal 6 karakter." });
      return;
    }
    if (isRegistering && !cleanName) {
      setFeedback({ type: "error", message: "Nama lengkap wajib diisi." });
      return;
    }
    if (!isSupabaseConfigured) {
      setFeedback({
        type: "error",
        message:
          "Konfigurasi Supabase belum dimuat (EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY kosong). Pastikan variabel environment terpasang saat build.",
      });
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      if (isRegistering) {
        // REGISTER: sign-up + metadata (nama & role).
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: cleanName, role: "mahasiswa" } },
        });

        if (error) {
          setFeedback({ type: "error", message: error.message });
          return;
        }

        if (data.session) {
          // Confirm email nonaktif -> langsung punya sesi; arahkan ke tab Beranda.
          router.replace("/(app)/(tabs)");
        } else {
          // Confirm email aktif -> user harus verifikasi lewat email dulu.
          setFeedback({
            type: "success",
            message: "Pendaftaran berhasil. Cek email untuk verifikasi, lalu masuk.",
          });
          setIsRegistering(false);
        }
      } else {
        // LOGIN: sign-in dengan email & password.
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          setFeedback({ type: "error", message: error.message });
          return;
        }

        router.replace("/(app)/(tabs)");
      }
    } catch (error) {
      // Error jaringan / tak terduga: tampilkan pesan, jangan crash.
      const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
      setFeedback({ type: "error", message });
    } finally {
      setLoading(false);
    }
  }

  function toggleMode() {
    if (loading) return;
    setIsRegistering((value) => !value);
    setFeedback(null);
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View
          style={[
            styles.brandHeader,
            {
              transform: [{ translateY: headerTranslateY }],
            },
          ]}
        >
          <Animated.Image
            source={require("../../../assets/images/campuscare-logo.png")}
            style={[
              styles.brandLogo,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          />
          <Animated.Text style={[styles.brandName, { opacity: textOpacity }]}>
            CampusCare
          </Animated.Text>
          <Animated.Text style={[styles.brandSubtitle, { opacity: formOpacity }]}>
            {isRegistering
              ? "Daftar akun untuk melanjutkan"
              : "Masuk untuk melanjutkan"}
          </Animated.Text>
        </Animated.View>

        <Animated.View
          style={[
            styles.form,
            {
              opacity: formOpacity,
              transform: [{ translateY: formTranslateY }],
            },
          ]}
        >
          {!isSupabaseConfigured ? (
            <Text style={styles.warning}>
              Supabase belum dikonfigurasi. Isi EXPO_PUBLIC_SUPABASE_URL dan
              EXPO_PUBLIC_SUPABASE_ANON_KEY di file .env.
            </Text>
          ) : null}

          {isRegistering ? (
            <View style={styles.inputGroup}>
              <Ionicons
                name="person-outline"
                size={20}
                color="#64748B"
                style={styles.inputIcon}
              />
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Nama lengkap"
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
                editable={!loading}
                style={styles.input}
              />
            </View>
          ) : null}

          <View style={styles.inputGroup}>
            <Ionicons
              name="mail-outline"
              size={20}
              color="#64748B"
              style={styles.inputIcon}
            />
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email kampus"
              placeholderTextColor="#94A3B8"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              style={styles.input}
            />
          </View>

          <View style={styles.inputGroup}>
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color="#64748B"
              style={styles.inputIcon}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={isRegistering ? "Password (min. 6 karakter)" : "Password"}
              placeholderTextColor="#94A3B8"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              editable={!loading}
              onSubmitEditing={handleAuth}
              style={styles.input}
            />
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              hitSlop={8}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={20}
                color="#64748B"
              />
            </Pressable>
          </View>

          {feedback ? (
            <Text
              style={feedback.type === "error" ? styles.error : styles.success}
            >
              {feedback.message}
            </Text>
          ) : null}

          <Pressable
            style={[styles.submit, loading && styles.submitDisabled]}
            onPress={handleAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.submitText}>
                {isRegistering ? "Daftar" : "Masuk"}
              </Text>
            )}
          </Pressable>

          <Pressable style={styles.toggle} onPress={toggleMode}>
            <Text style={styles.toggleText}>
              {isRegistering ? "Sudah punya akun? " : "Belum punya akun? "}
              <Text style={styles.toggleLink}>
                {isRegistering ? "Masuk" : "Daftar"}
              </Text>
            </Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: "#F4F8FC" },
  content: { flexGrow: 1, justifyContent: "center", padding: 28 },
  brandHeader: {
    alignItems: "center",
    marginBottom: 28,
  },
  brandLogo: {
    width: 72,
    height: 72,
    borderRadius: 18,
    resizeMode: "contain",
    marginBottom: 14,
  },
  brandName: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F254A",
  },
  brandSubtitle: {
    fontSize: 15,
    color: "#475569",
    marginTop: 6,
  },
  form: {
    width: "100%",
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 14,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: "#0F172A",
    fontSize: 15,
    paddingVertical: 2,
  },
  warning: {
    backgroundColor: "#fef3c7",
    color: "#92400e",
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    marginBottom: 12,
  },
  error: { color: "#dc2626", marginBottom: 10, textAlign: "center" },
  success: { color: "#15803d", marginBottom: 10, textAlign: "center" },
  submit: {
    backgroundColor: "#1D61E7",
    borderRadius: 24,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 8,
  },
  submitDisabled: { opacity: 0.7 },
  submitText: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  toggle: { paddingTop: 20, alignItems: "center" },
  toggleText: { color: "#475569", fontSize: 14 },
  toggleLink: { color: "#1D61E7", fontWeight: "700" },
});
