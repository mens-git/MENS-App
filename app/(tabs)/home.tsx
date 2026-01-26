import { useFocusEffect } from "@react-navigation/native";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { Dumbbell, Flame, Moon, Plus } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AnimatedCard,
  AnimatedSection,
  AnimatedSlideIn
} from "../../src/components/common/Animations";
import { CalorieResultsModal } from "../../src/components/home/CalorieResultsModal";
import { RecentWorkouts } from "../../src/components/home/RecentWorkouts";
import { DaySelectorSheet } from "../../src/components/specific/DaySelectorSheet";
import { RoutineCard } from "../../src/components/specific/RoutineCard";
import { useRoutines } from "../../src/hooks/useRoutines";
import { useTabBarInset } from "../../src/hooks/useTabBarInset";
import { auth, db } from "../../src/services/firebaseConfig";
import { RoutineService } from "../../src/services/routineService";
import { WorkoutService } from "../../src/services/workoutService";
import { useWorkoutStore } from "../../src/store/workoutStore";
import { COLORS, FONT_SIZE, TYPOGRAPHY } from "../../src/theme/theme";
import { Routine } from "../../src/types/routine";
import { calculateAge, calculateBMI, calculateBMR, calculateTDEE, getWeightClass, HealthMetrics } from "../../src/utils/healthUtils";

type UserData = {
  email?: string;
  displayName?: string;
  objective?: string | null;
  daysPerWeek?: number | null;
  level?: string | null;
  isPremium?: boolean;
};

type UserMetrics = {
  streak: number;
  totalVolume7d: number;
};

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_GAP = 12;
const PADDING_H = 24;
const STAT_CARD_HEIGHT = 100;

const HomeScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const AnyFlashList = FlashList as any;
  const { t } = useTranslation();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const { routines: userRoutines, loading: routinesLoading } = useRoutines();
  const [communityRoutines, setCommunityRoutines] = useState<Routine[]>([]);
  const [selectedRoutineForTraining, setSelectedRoutineForTraining] = useState<Routine | null>(null);
  const [metrics, setMetrics] = useState<UserMetrics | null>(null);
  const [nextWorkout, setNextWorkout] = useState<{ routineId: string; dayIndex: number; isRestDay: boolean } | null>(null);

  // New: Health metrics modal state
  const [showHealthModal, setShowHealthModal] = useState(false);
  const [healthMetrics, setHealthMetrics] = useState<HealthMetrics | null>(null);

  const startWorkout = useWorkoutStore(s => s.startWorkout);
  // Optimized selector: stable boolean, no re-renders on logs
  const hasActiveWorkout = useWorkoutStore(s => !!s.activeWorkout);

  // Reset button animation when screen is focused
  const loadData = useCallback(async (isInitial = false) => {
    const user = auth.currentUser;
    if (!user) {
      if (isInitial) setLoading(false);
      return;
    }

    try {
      const userRef = doc(db, "users", user.uid);

      // Parallelize independent requests for maximum speed
      const [userSnap, community, workout] = await Promise.all([
        getDoc(userRef),
        RoutineService.getCommunityRoutines(),
        WorkoutService.getWorkoutForToday(user.uid)
      ]);

      if (userSnap.exists()) {
        setUserData(userSnap.data() as UserData);
      }

      setCommunityRoutines(community);
      setNextWorkout(workout);

    } catch (e) {
      console.error("[Home] Error loading data:", e);
      // In Phase 3 we will add a Toast or specific error UI here
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // PHASE 1: Initial load
  useEffect(() => {
    loadData(true);
  }, [loadData]);

  // New: Check for new user and show health metrics modal
  useEffect(() => {
    if (loading || !userData) return;

    const checkNewUser = async () => {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) return;

        const data = snap.data();
        if (data.hasSeenHealthModal) return;

        const biometrics = data.biometrics;
        if (!biometrics || !biometrics.weight || !biometrics.height || !biometrics.birthDate || !biometrics.gender) {
          return;
        }

        let trainingDays = data.daysPerWeek;

        if (!trainingDays && userRoutines.length > 0) {
          const activeRoutine = userRoutines[0];
          trainingDays = activeRoutine.days?.filter((day: any) => !day.isRestDay).length || 3;
          await updateDoc(userRef, { daysPerWeek: trainingDays });
        }

        if (!trainingDays) return;

        const age = calculateAge(biometrics.birthDate?.replace(/ \/ /g, '-') || null);
        const bmi = calculateBMI(biometrics.weight, biometrics.height);
        const bmr = calculateBMR(biometrics.weight, biometrics.height, age, biometrics.gender);
        const tdee = calculateTDEE(bmr, trainingDays);
        const weightClass = getWeightClass(bmi);

        setHealthMetrics({ bmi, bmr, tdee, weightClass });

        setTimeout(() => {
          setShowHealthModal(true);
        }, 1500);

        await updateDoc(userRef, { hasSeenHealthModal: true });
      } catch (e) {
        console.log('Error checking new user health modal', e);
      }
    };

    checkNewUser();
  }, [loading, userData, userRoutines]);

  // PHASE 2: Lazy load metrics AFTER initial paint
  useEffect(() => {
    if (loading) return;

    const loadMetrics = async () => {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const userMetrics = await WorkoutService.calculateUserMetrics(user.uid);
        setMetrics(userMetrics);
      } catch (e) {
        console.log("Error loading metrics", e);
      }
    };

    const timeoutId = setTimeout(loadMetrics, 100);
    return () => clearTimeout(timeoutId);
  }, [loading]);

  const handleViewHistory = useCallback(() => {
    router.push("/workout-history" as any);
  }, [router]);

  const handleSelectDay = useCallback((dayIndex: number) => {
    if (selectedRoutineForTraining) {
      startWorkout(selectedRoutineForTraining, dayIndex);
      setSelectedRoutineForTraining(null);
      router.push(`../routines/${selectedRoutineForTraining.id}/train?dayIndex=${dayIndex}` as any);
    }
  }, [selectedRoutineForTraining, startWorkout, router]);

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ color: COLORS.textSecondary, marginTop: 12, fontSize: 12 }}>Cargando...</Text>
      </View>
    );
  }

  const displayName =
    userData?.displayName && userData.displayName.trim() !== ""
      ? userData.displayName
      : (auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || "Atleta");

  const isTodayRestDay = nextWorkout?.isRestDay ?? false;

  return (
    <>
      <View style={styles.container}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.content,
            { paddingTop: 80 + insets.top, paddingBottom: tabBarInset },
          ]}
        >
          {/* Greeting */}
          <Text style={styles.greeting}>{t('home.greeting', { name: displayName })}</Text>

          {/* No Routine Reminder Card */}
          {(userRoutines?.length === 0 || !Array.isArray(userRoutines)) && !hasActiveWorkout && (
            <AnimatedSection delay={50} style={styles.heroSection}>
              <TouchableOpacity
                style={styles.noRoutineCard}
                onPress={() => router.push('/routines/create' as any)}
                activeOpacity={0.8}
              >
                <View style={styles.noRoutineIcon}>
                  <Plus size={28} color={COLORS.primary} />
                </View>
                <View style={styles.noRoutineContent}>
                  <Text style={styles.noRoutineTitle}>Creá tu primera rutina</Text>
                  <Text style={styles.noRoutineMessage}>
                    Para empezar a entrenar, necesitás una rutina. ¡Creá la tuya ahora!
                  </Text>
                </View>
              </TouchableOpacity>
            </AnimatedSection>
          )}

          {/* Rest Day Message */}
          {isTodayRestDay && (
            <AnimatedSection delay={50} style={styles.heroSection}>
              <View style={styles.restDayCard}>
                <View style={styles.restDayIcon}>
                  <Moon size={28} color={COLORS.success} />
                </View>
                <View style={styles.restDayContent}>
                  <Text style={styles.restDayTitle}>{t('home.rest_day_title')}</Text>
                  <Text style={styles.restDayMessage}>{t('home.rest_day_message')}</Text>
                </View>
              </View>
            </AnimatedSection>
          )}

          {/* Stats Dashboard */}
          {metrics && (
            <AnimatedSection delay={50} style={styles.statsSection}>
              <View style={styles.statsGrid}>
                <AnimatedCard index={0} delay={100} style={styles.statCardWrapper}>
                  <View style={styles.statCard}>
                    <View style={styles.statContent}>
                      <Text style={styles.statLabel}>{t('home.streak')}</Text>
                      <View style={styles.statValueRow}>
                        <Flame size={24} color={COLORS.primary} style={styles.statIcon} />
                        <Text style={styles.statValue}>{metrics.streak}</Text>
                      </View>
                      <Text style={styles.statUnit}>{t('home.days')}</Text>
                    </View>
                  </View>
                </AnimatedCard>

                <AnimatedCard index={1} delay={150} style={styles.statCardWrapper}>
                  <View style={styles.statCard}>
                    <View style={styles.statContent}>
                      <Text style={styles.statLabel}>{t('home.volume_7d')}</Text>
                      <View style={styles.statValueRow}>
                        <Dumbbell size={24} color={COLORS.primary} style={styles.statIcon} />
                        <Text style={styles.statValue}>
                          {(metrics.totalVolume7d / 1000).toFixed(1)}k
                        </Text>
                      </View>
                      <Text style={styles.statUnit}>{t('home.kg_lifted')}</Text>
                    </View>
                  </View>
                </AnimatedCard>
              </View>
            </AnimatedSection>
          )}

          {/* Recent Workouts Section */}
          <RecentWorkouts onViewAll={handleViewHistory} />

          {/* Community Routines Section */}
          <AnimatedSection delay={300} style={styles.section}>
            <Text style={styles.sectionTitle}>{t('home.community_routines')}</Text>

            {communityRoutines.length === 0 ? (
              <AnimatedCard index={0} delay={350}>
                <Text style={styles.emptyText}>{t('home.no_community_routines')}</Text>
              </AnimatedCard>
            ) : (
              <View style={{ height: 180 }}>
                <AnyFlashList
                  data={communityRoutines}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  estimatedItemSize={280}
                  contentContainerStyle={{ paddingHorizontal: 24 }}
                  renderItem={({ item, index }: any) => {
                    const routine = item as Routine;
                    const exerciseCount = routine.days.reduce((total, day) => total + day.exercises.length, 0);
                    return (
                      <AnimatedSlideIn key={routine.id} direction="right" index={index} delay={350}>
                        <View style={styles.communityCard}>
                          <RoutineCard
                            name={routine.name}
                            days={routine.daysPerWeek}
                            exerciseCount={exerciseCount}
                            variant="community"
                            onPress={() => console.log("Start:", routine.name)}
                          />
                        </View>
                      </AnimatedSlideIn>
                    );
                  }}
                />
              </View>
            )}

            <AnimatedCard index={0} delay={500}>
              <TouchableOpacity
                style={styles.viewMore}
                onPress={() => console.log("View more community routines")}
              >
                <Text style={styles.viewMoreText}>{t('home.view_more')}</Text>
              </TouchableOpacity>
            </AnimatedCard>
          </AnimatedSection>
        </ScrollView>

        <DaySelectorSheet
          visible={!!selectedRoutineForTraining}
          routine={selectedRoutineForTraining}
          onClose={() => setSelectedRoutineForTraining(null)}
          onSelectDay={handleSelectDay}
        />

        <CalorieResultsModal
          visible={showHealthModal}
          onClose={() => setShowHealthModal(false)}
          metrics={healthMetrics}
        />
      </View >
    </>
  );
};

export default React.memo(HomeScreen);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
  },
  greeting: {
    ...TYPOGRAPHY.h1,
    fontSize: 28,
    color: COLORS.textPrimary,
    marginBottom: 32,
  },
  section: {
    marginBottom: 48,
  },
  heroSection: {
    marginBottom: 12,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    fontSize: FONT_SIZE.xl,
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  emptyText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: "center",
    paddingVertical: 20,
  },
  communityCard: {
    width: 280,
  },
  viewMore: {
    marginTop: 12,
    alignItems: "center",
  },
  viewMoreText: {
    ...TYPOGRAPHY.button,
    fontSize: FONT_SIZE.md,
    color: COLORS.primary,
  },
  statsSection: {
    marginBottom: 32,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  statCardWrapper: {
    flex: 1,
    height: STAT_CARD_HEIGHT,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  statContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  statLabel: {
    ...TYPOGRAPHY.label,
    fontSize: 11,
    color: COLORS.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  statValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 0,
  },
  statValue: {
    ...TYPOGRAPHY.h2,
    fontSize: 24,
    color: COLORS.textPrimary,
  },
  statIcon: {
    marginTop: 2,
  },
  statUnit: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textTertiary,
    marginTop: 2,
  },
  restDayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.success + '15',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.success + '30',
  },
  restDayIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  restDayContent: {
    flex: 1,
  },
  restDayTitle: {
    ...TYPOGRAPHY.h3,
    fontSize: 16,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  restDayMessage: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  noRoutineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
  },
  noRoutineIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  noRoutineContent: {
    flex: 1,
  },
  noRoutineTitle: {
    ...TYPOGRAPHY.h3,
    fontSize: 16,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  noRoutineMessage: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
});
