import { getWeatherWithPromise } from "@/services/weatherService";
import { useAuth } from "@/store/auth-context";
import { Report, useReports } from "@/store/reports-store";
import { getDeadlineInfo } from "@/utils/deadline";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Image,
  LayoutAnimation,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

function MorphPressable({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: any;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={{ width: "100%", alignItems: "center" }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

function statusBadgeStyle(status: Report["status"]) {
  switch (status) {
    case "Selesai":
      return { bg: "#DCFCE7", text: "#15803D" };
    case "Diproses":
      return { bg: "#FEF3C7", text: "#B45309" };
    default:
      return { bg: "#F1F5F9", text: "#475569" };
  }
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { reports, isLoading, isRefreshing, error, refresh } = useReports();

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "";
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;
  const initial = (displayName.trim()[0] ?? "U").toUpperCase();
  const [accountMenuVisible, setAccountMenuVisible] = useState(false);
  const [showAllReports, setShowAllReports] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Semua" | Report["status"]>(
    "Semua",
  );

  const filteredReports = reports.filter((r) => {
    const matchesStatus = statusFilter === "Semua" || r.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const [displayTemp, setDisplayTemp] = useState(28);
  const [weatherDesc, setWeatherDesc] = useState("Memuat cuaca...");
  const weatherAnim = useRef(new Animated.Value(0)).current;
  const gridAnim = useRef(new Animated.Value(0)).current;
  const tempValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    const listener = tempValue.addListener(({ value }) => {
      if (mounted) setDisplayTemp(Math.round(value));
    });

    getWeatherWithPromise()
      .then((data) => {
        if (!mounted) return;
        const targetTemp = Math.round(data.temperature);
        setWeatherDesc(
          data.weatherCode === 0
            ? "Cerah"
            : data.weatherCode <= 3
              ? "Cerah Berawan"
              : data.weatherCode >= 51
                ? "Hujan"
                : "Berawan"
        );
        AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
          if (!mounted) return;
          if (reduceMotion) {
            setDisplayTemp(targetTemp);
            return;
          }
          Animated.timing(tempValue, {
            toValue: targetTemp,
            duration: 300,
            useNativeDriver: false,
          }).start();
        });
      })
      .catch(() => {
        if (mounted) setWeatherDesc("Cerah Berawan");
      });

    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!mounted) return;
      if (reduceMotion) {
        weatherAnim.setValue(1);
        gridAnim.setValue(1);
        return;
      }

      Animated.stagger(60, [
        Animated.spring(weatherAnim, {
          toValue: 1,
          friction: 7,
          tension: 50,
          useNativeDriver: true,
        }),
        Animated.spring(gridAnim, {
          toValue: 1,
          friction: 7,
          tension: 50,
          useNativeDriver: true,
        }),
      ]).start();
    });

    return () => {
      mounted = false;
      tempValue.removeListener(listener);
    };
  }, [weatherAnim, gridAnim, tempValue]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!reduceMotion) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
    });
  }, [reports.length]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={refresh} />
      }
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image
            source={require("../../../../assets/images/campuscare-logo.png")}
            style={styles.brandLogo}
          />
          <Text style={styles.brandTitle}>CampusCare</Text>
        </View>

        <View style={styles.topPill}>
          <Pressable
            style={styles.pillIconBtn}
            onPress={() => router.push("/notification-settings")}
            hitSlop={8}
          >
            <Ionicons name="notifications-outline" size={22} color="#0F254A" />
            <View style={styles.notifDot} />
          </Pressable>

          <Pressable
            style={styles.avatarCircle}
            onPress={() => setAccountMenuVisible(true)}
            hitSlop={8}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: 34, height: 34, borderRadius: 17 }}
              />
            ) : (
              <Text style={styles.avatarText}>{initial}</Text>
            )}
          </Pressable>
        </View>
      </View>

      {/* Account Dropdown Modal */}
      <Modal
        visible={accountMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAccountMenuVisible(false)}
      >
        <BlurView
          intensity={25}
          tint="light"
          style={styles.modalBackdrop}
        >
          <Pressable
            style={{ flex: 1 }}
            onPress={() => setAccountMenuVisible(false)}
          >
            <View style={styles.accountModal}>
            <Text style={styles.modalHeader}>Akun</Text>
            <Pressable
              style={styles.modalUserRow}
              onPress={() => {
                setAccountMenuVisible(false);
                router.push("/profile");
              }}
            >
              <View style={styles.modalAvatar}>
                {avatarUrl ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    style={{ width: 40, height: 40, borderRadius: 20 }}
                  />
                ) : (
                  <Text style={styles.modalAvatarText}>{initial}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalUserName} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={styles.modalUserEmail} numberOfLines={1}>
                  {user?.email ?? "-"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </Pressable>

            <View style={styles.modalDivider} />

            <Pressable
              style={styles.modalItem}
              onPress={() => {
                setAccountMenuVisible(false);
                router.push("/notification-settings");
              }}
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color="#0F254A"
              />
              <Text style={styles.modalItemText}>Notifikasi</Text>
            </Pressable>

            <Pressable
              style={styles.modalItem}
              onPress={() => {
                setAccountMenuVisible(false);
                router.push("/explore");
              }}
            >
              <Ionicons
                name="information-circle-outline"
                size={20}
                color="#0F254A"
              />
              <Text style={styles.modalItemText}>Tentang CampusCare</Text>
            </Pressable>

            <Pressable
              style={styles.modalItem}
              onPress={() => {
                setAccountMenuVisible(false);
                signOut();
              }}
            >
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
              <Text style={[styles.modalItemText, { color: "#DC2626" }]}>
                Keluar
              </Text>
            </Pressable>
            </View>
          </Pressable>
        </BlurView>
      </Modal>

      {/* Weather Hero Card */}
      <Animated.View
        style={{
          opacity: weatherAnim,
          transform: [
            {
              translateY: weatherAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [18, 0],
              }),
            },
          ],
        }}
      >
        <Pressable
          style={styles.weatherCard}
          onPress={() => router.push("/weather")}
        >
          <View style={styles.weatherLeft}>
            <Ionicons name="partly-sunny" size={52} color="#FACC15" />
          </View>
          <View style={styles.weatherRight}>
            <Text style={styles.weatherTemp}>{displayTemp}°C</Text>
            <Text style={styles.weatherDesc}>{weatherDesc}</Text>
            <View style={styles.weatherLocRow}>
              <Ionicons name="location-outline" size={13} color="#DBEAFE" />
              <Text style={styles.weatherLoc}>Area Kampus UMM</Text>
            </View>
          </View>
        </Pressable>
      </Animated.View>

      {/* Quick Action Grid */}
      <Animated.View
        style={[
          styles.grid,
          {
            opacity: gridAnim,
            transform: [
              {
                translateY: gridAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0],
                }),
              },
            ],
          },
        ]}
      >
        <MorphPressable
          style={[styles.gridCard, styles.gridCardFull]}
          onPress={() => router.push("/create-report")}
        >
          <View style={[styles.gridIconWrap, { backgroundColor: "#FEF3C7" }]}>
            <Ionicons name="create-outline" size={24} color="#D97706" />
          </View>
          <Text style={styles.gridLabel}>Buat Laporan Baru</Text>
        </MorphPressable>

        <MorphPressable
          style={styles.gridCard}
          onPress={() => router.push("/weather")}
        >
          <View style={styles.gridIconWrap}>
            <Ionicons name="partly-sunny" size={24} color="#F59E0B" />
          </View>
          <Text style={styles.gridLabel}>Cuaca</Text>
        </MorphPressable>

        <MorphPressable
          style={styles.gridCard}
          onPress={() => router.push("/notification-settings")}
        >
          <View style={styles.gridIconWrap}>
            <Ionicons name="notifications" size={24} color="#1D61E7" />
          </View>
          <Text style={styles.gridLabel}>Notifikasi</Text>
        </MorphPressable>
      </Animated.View>

      {/* Laporan Terbaru */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Laporan Terbaru</Text>
        {filteredReports.length > 3 ? (
          <Pressable
            onPress={() => setShowAllReports((prev) => !prev)}
            hitSlop={8}
          >
            <Text style={styles.count}>
              {showAllReports ? "Tampilkan Sedikit" : "Lihat Semua ›"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Search & Status Filter */}
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color="#64748B" />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Cari judul atau lokasi..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />
        {searchQuery ? (
          <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color="#94A3B8" />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {(["Semua", "Menunggu", "Diproses", "Selesai"] as const).map(
          (status) => (
            <Pressable
              key={status}
              style={[
                styles.filterChip,
                statusFilter === status && styles.filterChipActive,
              ]}
              onPress={() => setStatusFilter(status)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  statusFilter === status && styles.filterChipTextActive,
                ]}
              >
                {status}
              </Text>
            </Pressable>
          ),
        )}
      </ScrollView>

      {isLoading && reports.length === 0 ? (
        <View style={{ gap: 12 }}>
          {[1, 2, 3].map((item) => (
            <View key={item} style={styles.skeletonCard}>
              <View style={styles.skeletonThumb} />
              <View style={{ flex: 1, gap: 8 }}>
                <View style={styles.skeletonLineWide} />
                <View style={styles.skeletonLineShort} />
                <View style={styles.skeletonBadge} />
              </View>
            </View>
          ))}
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Text style={styles.errorTitle}>Gagal memuat laporan</Text>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable style={styles.retry} onPress={refresh}>
            <Text style={styles.retryText}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : filteredReports.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.empty}>
            {reports.length === 0
              ? "Belum ada laporan fasilitas."
              : "Tidak ada laporan yang cocok."}
          </Text>
          {reports.length === 0 ? (
            <Pressable
              style={styles.retry}
              onPress={() => router.push("/create-report")}
            >
              <Text style={styles.retryText}>Buat Laporan Pertama</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        (showAllReports ? filteredReports : filteredReports.slice(0, 3)).map(
          (report) => {
            const badge = statusBadgeStyle(report.status);
            const deadlineInfo = getDeadlineInfo(
              report.deadline_at,
              report.status,
            );
            return (
              <Pressable
                key={report.id}
                style={styles.reportCard}
                onPress={() =>
                  router.push({
                    pathname: "/detail",
                    params: { id: report.id },
                  })
                }
              >
                <View style={styles.reportThumb}>
                  {(report.photoUri ?? report.photo_uri) ? (
                    <Image
                      source={{ uri: (report.photoUri ?? report.photo_uri)! }}
                      style={styles.thumbImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons
                      name="business-outline"
                      size={24}
                      color="#1D61E7"
                    />
                  )}
                </View>

                <View style={styles.reportInfo}>
                  <Text style={styles.reportTitle} numberOfLines={1}>
                    {report.title}
                  </Text>
                  <Text style={styles.location} numberOfLines={1}>
                    {report.location}
                  </Text>
                  <View style={styles.badgeRow}>
                    <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.badgeText, { color: badge.text }]}>
                        {report.status}
                      </Text>
                    </View>
                    {deadlineInfo ? (
                      <View
                        style={[
                          styles.badge,
                          styles.deadlineBadge,
                          {
                            backgroundColor: deadlineInfo.bgColor,
                            borderColor: deadlineInfo.borderColor,
                          },
                        ]}
                      >
                        <Ionicons
                          name="time-outline"
                          size={11}
                          color={deadlineInfo.textColor}
                        />
                        <Text
                          style={[
                            styles.badgeText,
                            { color: deadlineInfo.textColor },
                          ]}
                          numberOfLines={1}
                        >
                          {deadlineInfo.badgeText}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </Pressable>
            );
          },
        )
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F4F8FC" },
  content: { padding: 20, paddingTop: 54, paddingBottom: 100 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandLogo: {
    width: 30,
    height: 30,
    borderRadius: 8,
    resizeMode: "contain",
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F254A",
  },
  topPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 12,
  },
  pillIconBtn: {
    padding: 4,
    position: "relative",
  },
  notifDot: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#1D61E7",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 37, 74, 0.25)",
    justifyContent: "flex-start",
    paddingTop: 16,
    paddingHorizontal: 20,
  },
  accountModal: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  modalHeader: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F254A",
    marginBottom: 14,
  },
  modalUserRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  modalAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1D61E7",
    alignItems: "center",
    justifyContent: "center",
  },
  modalAvatarText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  modalUserName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F254A",
  },
  modalUserEmail: {
    fontSize: 12,
    color: "#64748B",
  },
  modalDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginBottom: 8,
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  modalItemText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F254A",
  },
  weatherCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0EA5E9",
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
    gap: 18,
  },
  weatherLeft: {
    width: 64,
    alignItems: "center",
    justifyContent: "center",
  },
  weatherRight: {
    flex: 1,
  },
  weatherTemp: {
    fontSize: 32,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  weatherDesc: {
    fontSize: 15,
    fontWeight: "600",
    color: "#EFF6FF",
    marginTop: 2,
  },
  weatherLocRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  weatherLoc: {
    fontSize: 12,
    color: "#DBEAFE",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 8,
    marginBottom: 24,
  },
  gridCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  gridCardFull: {
    width: "100%",
  },
  gridIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  gridLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F254A",
    textAlign: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F254A",
  },
  count: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1D61E7",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#0F172A",
    paddingVertical: 0,
  },
  filterRow: {
    gap: 8,
    marginBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  filterChipActive: {
    backgroundColor: "#1D61E7",
    borderColor: "#1D61E7",
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  filterChipTextActive: {
    color: "#FFFFFF",
  },
  stateCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  stateText: {
    color: "#64748B",
    marginTop: 8,
    fontSize: 14,
  },
  errorTitle: {
    color: "#DC2626",
    fontWeight: "700",
    fontSize: 15,
  },
  retry: {
    marginTop: 12,
    backgroundColor: "#1D61E7",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  empty: {
    color: "#64748B",
    fontSize: 14,
  },
  reportCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 12,
  },
  reportThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  reportInfo: {
    flex: 1,
    gap: 4,
  },
  reportTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F254A",
  },
  location: {
    fontSize: 13,
    color: "#64748B",
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  deadlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  skeletonCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 12,
  },
  skeletonThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: "#E2E8F0",
  },
  skeletonLineWide: {
    height: 14,
    width: "75%",
    borderRadius: 6,
    backgroundColor: "#E2E8F0",
  },
  skeletonLineShort: {
    height: 12,
    width: "50%",
    borderRadius: 6,
    backgroundColor: "#F1F5F9",
  },
  skeletonBadge: {
    height: 18,
    width: 68,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
  },
});
