import { supabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth-context";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ?? "Mahasiswa";
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;
  const [localAvatar, setLocalAvatar] = useState<string | undefined>(avatarUrl);

  async function handlePickAvatar() {
    const result = await DocumentPicker.getDocumentAsync({
      type: "image/*",
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const uri = result.assets[0].uri;
    setLocalAvatar(uri);
    await supabase.auth.updateUser({ data: { avatar_url: uri } });
  }

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [newName, setNewName] = useState(displayName);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  async function handleSaveAccount() {
    if (saving) return;
    const cleanName = newName.trim();
    if (!cleanName) {
      setFeedback({ type: "error", message: "Nama lengkap tidak boleh kosong." });
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setFeedback({
        type: "error",
        message: "Kata sandi baru minimal 6 karakter.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const updates: { data: { full_name: string }; password?: string } = {
        data: { full_name: cleanName },
      };
      if (newPassword) {
        updates.password = newPassword;
      }

      const { error } = await supabase.auth.updateUser(updates);
      if (error) {
        setFeedback({ type: "error", message: error.message });
        return;
      }

      setFeedback({
        type: "success",
        message: "Profil berhasil diperbarui.",
      });
      setNewPassword("");
      setTimeout(() => {
        setEditModalVisible(false);
        setFeedback(null);
      }, 800);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal memperbarui akun.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Avatar & User Info */}
      <View style={styles.header}>
        <Pressable style={styles.avatar} onPress={handlePickAvatar}>
          {localAvatar ? (
            <Image source={{ uri: localAvatar }} style={styles.avatarImage} />
          ) : (
            <Ionicons name="person" size={40} color="#1D61E7" />
          )}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={14} color="#FFFFFF" />
          </View>
        </Pressable>
        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.email}>{user?.email ?? "-"}</Text>
      </View>

      {/* Highlighted Account Card */}
      <Pressable
        style={styles.accountCard}
        onPress={() => {
          setNewName(displayName);
          setNewPassword("");
          setFeedback(null);
          setEditModalVisible(true);
        }}
      >
        <View style={styles.accountIconWrap}>
          <Ionicons name="person-circle-outline" size={26} color="#FFFFFF" />
        </View>
        <View style={styles.accountTextWrap}>
          <Text style={styles.accountTitle}>Akun Anda</Text>
          <Text style={styles.accountSubtitle}>
            Kelola profil dan keamanan akun
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
      </Pressable>

      {/* Menu List */}
      <View style={styles.menuCard}>
        <Pressable
          style={styles.menuItem}
          onPress={() => router.push("/notification-settings")}
        >
          <Ionicons name="notifications-outline" size={22} color="#0F254A" />
          <Text style={styles.menuLabel}>Notifikasi</Text>
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          style={styles.menuItem}
          onPress={() => router.push("/explore")}
        >
          <Ionicons
            name="information-circle-outline"
            size={22}
            color="#0F254A"
          />
          <Text style={styles.menuLabel}>Tentang CampusCare</Text>
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        </Pressable>

        <View style={styles.divider} />

        <Pressable style={styles.menuItem} onPress={signOut}>
          <Ionicons name="log-out-outline" size={22} color="#DC2626" />
          <Text style={[styles.menuLabel, styles.logoutText]}>Keluar</Text>
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        </Pressable>
      </View>

      {/* Modal Kelola Akun */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Kelola Akun</Text>

            <Text style={styles.inputLabel}>Nama Lengkap</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Nama lengkap"
              editable={!saving}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Kata Sandi Baru (opsional)
            </Text>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Minimal 6 karakter"
              secureTextEntry
              autoCapitalize="none"
              editable={!saving}
              style={styles.input}
            />

            {feedback ? (
              <Text
                style={
                  feedback.type === "error"
                    ? styles.errorText
                    : styles.successText
                }
              >
                {feedback.message}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setEditModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>

              <Pressable
                style={styles.saveBtn}
                onPress={handleSaveAccount}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Simpan</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F4F8FC" },
  content: { padding: 20, paddingTop: 24, paddingBottom: 36 },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    position: "relative",
  },
  avatarImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  cameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#1D61E7",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#F4F8FC",
  },
  name: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F254A",
  },
  email: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 4,
  },
  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1D61E7",
    borderRadius: 18,
    padding: 16,
    marginBottom: 18,
    gap: 12,
  },
  accountIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  accountTextWrap: {
    flex: 1,
  },
  accountTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  accountSubtitle: {
    fontSize: 12,
    color: "#DBEAFE",
    marginTop: 2,
  },
  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 14,
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#0F254A",
  },
  logoutText: {
    color: "#DC2626",
  },
  divider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginHorizontal: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 37, 74, 0.35)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F254A",
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    marginTop: 8,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0F172A",
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
    marginTop: 10,
  },
  successText: {
    color: "#15803D",
    fontSize: 13,
    marginTop: 10,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
  },
  cancelBtnText: {
    color: "#475569",
    fontWeight: "700",
  },
  saveBtn: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: "#1D61E7",
    minWidth: 90,
    alignItems: "center",
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
