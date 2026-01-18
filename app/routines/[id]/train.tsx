import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Dimensions,
    InteractionManager,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import { Gesture } from "react-native-gesture-handler";
import Animated, {
    Easing,
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { v4 as uuidv4 } from "uuid";
import { ConfirmDialog } from "../../../src/components/common/ConfirmDialog";
import { PrimaryButton } from "../../../src/components/common/PrimaryButton";
import { ExercisePickerModal } from "../../../src/components/specific/ExercisePickerModal";
import TrainingSessionList from "../../../src/components/training/TrainingSessionList";
import { queryClient } from "../../../src/context/QueryContext";
import { useWorkoutTimerContext } from "../../../src/context/WorkoutTimerContext";
import { useWorkoutTimer } from "../../../src/hooks/useWorkoutTimer";
import { ExerciseRecommendationService } from "../../../src/services/ExerciseRecommendationService";
import { auth } from "../../../src/services/firebaseConfig";
import { RoutineService } from "../../../src/services/routineService";
import { WorkoutService } from "../../../src/services/workoutService";
import { useWorkoutStore } from "../../../src/store/workoutStore";
import { COLORS } from "../../../src/theme/theme";
import { CatalogExercise } from "../../../src/types/exercise";
import { Routine } from "../../../src/types/routine";
import { WorkoutExerciseLog, WorkoutSession } from "../../../src/types/workout";
import { MensHaptics } from "../../../src/utils/haptics";
import { showToast } from "../../../src/utils/toast";
import { translateIfKey } from "../../../src/utils/translationHelpers";

const WorkoutTimerDisplay: React.FC<{ startTime: number | null }> = memo(({ startTime }: { startTime: number | null }) => {
    const elapsedTime = useWorkoutTimer();

    const formatElapsedTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        if (h > 0) return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    return <Text style={styles.timerText}>{formatElapsedTime(elapsedTime)}</Text>;
});

// Skeleton UI for loading state - COLLAPSED style to match actual cards
const ExerciseCardSkeleton: React.FC = memo(() => (
    <View style={skeletonStyles.card}>
        <View style={skeletonStyles.header}>
            <View style={skeletonStyles.iconPlaceholder} />
            <View style={skeletonStyles.textContainer}>
                <View style={skeletonStyles.titleBar} />
                <View style={skeletonStyles.subtitleBar} />
            </View>
        </View>
    </View>
));

const WorkoutSkeleton: React.FC = memo(() => (
    <View style={skeletonStyles.container}>
        {[1, 2, 3, 4].map((i) => (
            <ExerciseCardSkeleton key={i} />
        ))}
    </View>
));

// Progress Bar with smooth Reanimated animation
const AnimatedProgressBar: React.FC<{ progress: number; isComplete: boolean }> = memo(({ progress, isComplete }) => {
    const animatedProgress = useSharedValue(progress);

    React.useEffect(() => {
        animatedProgress.value = withTiming(progress, {
            duration: 300,
            easing: Easing.out(Easing.cubic),
        });
    }, [progress]);

    const fillStyle = useAnimatedStyle(() => ({
        width: `${animatedProgress.value}%`,
        backgroundColor: animatedProgress.value >= 100 ? COLORS.success : `${COLORS.primary}99`,
    }));

    return (
        <View style={styles.progressContainer}>
            <View style={styles.progressBarBg}>
                <Animated.View style={[styles.progressBarFill, fillStyle]} />
                <Text style={[styles.progressText, { color: isComplete ? '#fff' : COLORS.textPrimary }]}>
                    {Math.round(progress)}%
                </Text>
            </View>
        </View>
    );
});

const TrainScreen: React.FC = () => {
    const { t } = useTranslation();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id, dayIndex, startTime: startTimeParam } = useLocalSearchParams<{ id: string; dayIndex?: string; startTime?: string }>();

    // Selectors optimized for STABILITY (referential equality checks by default in Zustand)
    // We strictly avoid selecting 'activeWorkout' object to prevent re-renders on log changes.
    const activeRoutine = useWorkoutStore(s => s.activeWorkout?.routine);
    const activeDayIndex = useWorkoutStore(s => s.activeWorkout?.dayIndex);
    const activeStartTime = useWorkoutStore(s => s.activeWorkout?.startTime);
    const isMinimized = useWorkoutStore(s => s.activeWorkout?.isMinimized);

    // Actions are stable
    const startWorkout = useWorkoutStore(s => s.startWorkout);
    const finishWorkout = useWorkoutStore(s => s.finishWorkout);
    const cancelWorkout = useWorkoutStore(s => s.cancelWorkout);
    const replaceExercise = useWorkoutStore(s => s.replaceExercise);
    const reorderExercises = useWorkoutStore(s => s.reorderExercises);
    const addExerciseToSession = useWorkoutStore(s => s.addExerciseToSession);
    const removeExerciseFromSession = useWorkoutStore(s => s.removeExerciseFromSession);
    const setIsMinimized = useWorkoutStore(s => s.setIsMinimized);

    // Progress calculation
    const logs = useWorkoutStore(s => s.activeWorkout?.logs || {});
    const completedSets = useWorkoutStore(s => s.activeWorkout?.completedSets || {});

    const { startRest } = useWorkoutTimerContext();
    const isFocused = useIsFocused();
    // Flag to prevent auto-start resurrection when explicitly cancelling/finishing
    const isExiting = useRef(false);

    // Focus management
    useEffect(() => {
        if (isFocused) {
            setIsMinimized(false);
        } else {
            // Defer minimization to avoid interfering with navigation animations
            // or just let it happen.
            setIsMinimized(true);
        }
    }, [isFocused, setIsMinimized]);

    // ===== OPTIMISTIC UI: Initialize synchronously from Cache or State =====
    const userId = auth.currentUser?.uid;
    const hasActiveSession = activeRoutine && activeRoutine.id === id;

    const [routine, setRoutine] = useState<Routine | null>(() => {
        if (hasActiveSession) return activeRoutine;
        if (userId && id) return RoutineService.getCachedRoutineById(userId, id);
        return null;
    });

    const selectedDayIndex = hasActiveSession
        ? activeDayIndex!
        : (dayIndex ? parseInt(dayIndex) : 0);

    const hasData = hasActiveSession || !!routine;
    const [isListReady, setIsListReady] = useState(false);

    useEffect(() => {
        if (hasData) {
            const task = InteractionManager.runAfterInteractions(() => {
                setIsListReady(true);
            });
            return () => task.cancel();
        }
    }, [hasData]);

    const needsEmergencyFetch = !hasActiveSession && !routine;

    useEffect(() => {
        if (!needsEmergencyFetch || !id) {
            if (!hasActiveSession && routine && !isExiting.current) {
                console.log("[TrainScreen] Starting workout/restoring from cache");
                startWorkout(routine, selectedDayIndex);
            }
            return;
        }

        let cancelled = false;
        const fetchRoutine = async () => {
            try {
                const data = await RoutineService.getRoutineById(id);
                if (!cancelled && data) {
                    setRoutine(data);
                    if (!isExiting.current) {
                        startWorkout(data, selectedDayIndex);
                    }
                    setIsListReady(true);
                }
            } catch (error) {
                console.error('Failed to load routine:', error);
            }
        };

        fetchRoutine();
        return () => { cancelled = true; };
    }, [id, needsEmergencyFetch, selectedDayIndex, routine, startWorkout, hasActiveSession]);

    // Derived values
    const displayRoutine = hasActiveSession ? activeRoutine : routine;
    const effectiveDayIndex = hasActiveSession ? activeDayIndex! : selectedDayIndex;

    const currentDay = useMemo(() =>
        displayRoutine?.days.find((d: any) => d.dayIndex === effectiveDayIndex),
        [displayRoutine, effectiveDayIndex]
    );

    const exercises = useMemo(() => currentDay?.exercises || [], [currentDay]);

    const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);
    const [isEditMode, setIsEditMode] = useState(false);
    const [lastSession, setLastSession] = useState<WorkoutSession | null>(null);

    useEffect(() => {
        const loadLastSession = async () => {
            if (routine?.id && auth.currentUser?.uid) {
                try {
                    const session = await WorkoutService.getLastWorkoutSessionForRoutine(
                        auth.currentUser.uid,
                        routine.id,
                        selectedDayIndex
                    );
                    setLastSession(session);
                } catch (e) {
                    console.log("Error loading last session", e);
                }
            }
        };
        loadLastSession();
    }, [routine?.id, selectedDayIndex]);

    const [isSaving, setIsSaving] = useState(false);
    const [showCancelDialog, setShowCancelDialog] = useState(false);
    const flatListRef = useRef<any>(null);

    const scrollToExercise = useCallback((exerciseId: string) => {
        if (!exercises.length || !isListReady) return;
        const index = exercises.findIndex((e: any) => e.id === exerciseId);
        if (index !== -1) {
            setTimeout(() => {
                flatListRef.current?.scrollToIndex({
                    index,
                    animated: true,
                    viewPosition: 0.5, // Center the item perfectly so it doesn't push too high
                });
            }, 100); // Even faster response
        }
    }, [exercises, isListReady]);



    const [replacementModalVisible, setReplacementModalVisible] = useState(false);
    const [exerciseToReplace, setExerciseToReplace] = useState<string | null>(null);
    const [recommendations, setRecommendations] = useState<CatalogExercise[]>([]);
    const [addExerciseModalVisible, setAddExerciseModalVisible] = useState(false);

    const modalsReady = true;
    const translateY = useSharedValue(0);
    const { height: SCREEN_HEIGHT } = Dimensions.get('window');
    const DISMISS_THRESHOLD = SCREEN_HEIGHT * 0.4;
    const VELOCITY_THRESHOLD = 800;
    const navigation = useNavigation();

    const handleMinimize = useCallback(() => {
        if (navigation.canGoBack()) {
            router.back();
        } else {
            router.replace('/(tabs)/home' as any);
        }
    }, [navigation, router]);

    const panGesture = Gesture.Pan()
        .onUpdate((event) => {
            if (event.translationY > 0) translateY.value = event.translationY;
        })
        .onEnd((event) => {
            const shouldDismiss =
                event.translationY > DISMISS_THRESHOLD ||
                (event.velocityY > VELOCITY_THRESHOLD && event.translationY > 50);

            if (shouldDismiss) {
                runOnJS(() => {
                    setIsMinimized(true);
                    handleMinimize();
                })();
            } else {
                translateY.value = withSpring(0, { damping: 20, stiffness: 300 });
            }
        });

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    const getLastSessionSet = useCallback((exerciseId: string, setIndex: number) => {
        if (!lastSession) return null;
        const exLog = lastSession.exercises.find(e => e.routineExerciseId === exerciseId);
        if (!exLog) return null;
        const foundSet = exLog.sets.find(s => s.setIndex === setIndex);
        if (!foundSet) return null;
        return { weight: foundSet.weight, reps: foundSet.reps };
    }, [lastSession]);

    const handleFinishWorkout = async () => {
        // Read-once from store to avoid subscription
        const state = useWorkoutStore.getState();
        const activeWorkout = state.activeWorkout;

        if (!routine || !auth.currentUser || !activeWorkout) return;

        isExiting.current = true;
        setIsSaving(true);
        MensHaptics.success();

        try {
            const currentDay = activeWorkout.routine.days.find((d) => d.dayIndex === selectedDayIndex);
            if (!currentDay) return;

            const sessionDuration = Math.floor((Date.now() - (activeWorkout.startTime || Date.now())) / 1000);

            const exercisesLog: WorkoutExerciseLog[] = currentDay.exercises.map((ex) => ({
                exerciseId: ex.exerciseId,
                routineExerciseId: ex.id,
                name: ex.name,
                targetSets: ex.sets.length,
                targetReps: ex.reps,
                sets: activeWorkout.logs[ex.id] || [],
            }));

            const sessionData = {
                userId: auth.currentUser.uid,
                routineId: routine.id,
                routineName: routine.name,
                dayName: currentDay.label,
                dayIndex: selectedDayIndex,
                durationSeconds: sessionDuration,
                exercises: exercisesLog,
                performedAt: new Date(),
                id: 'local-' + Date.now(),
            };

            WorkoutService.saveLocalSession(auth.currentUser.uid, sessionData);

            WorkoutService.createWorkoutSession(sessionData)
                .then(() => {
                    console.log("[TrainScreen] Workout synced to cloud successfully");
                    queryClient.invalidateQueries({ queryKey: ['stats'] });
                    queryClient.invalidateQueries({ queryKey: ['user', auth.currentUser?.uid] });
                })
                .catch(err => {
                    console.error("[TrainScreen] Failed to sync workout to cloud:", err);
                });

            finishWorkout();
            router.replace("/(tabs)/home" as any);
            showToast.success(t('train.finish_success') || "Entrenamiento guardado");

        } catch (error) {
            console.error("Error finishing workout:", error);
            setIsSaving(false);
            isExiting.current = false;
            showToast.error("Error al finalizar el entrenamiento");
        }
    };

    const handleCancelWorkout = () => setShowCancelDialog(true);
    const confirmCancelWorkout = () => {
        isExiting.current = true;
        setShowCancelDialog(false);
        cancelWorkout();
        router.back();
    };

    const handleInitiateReplace = (exerciseId: string) => {
        const currentExercise = exercises.find(e => e.id === exerciseId);
        if (currentExercise?.exerciseId) {
            setRecommendations(ExerciseRecommendationService.getRecommendedSubstitutes(currentExercise.exerciseId));
        }
        setExerciseToReplace(exerciseId);
        setReplacementModalVisible(true);
    };

    const handleConfirmReplace = (exercises: any[]) => {
        if (exerciseToReplace && exercises.length > 0) {
            const { exercise: newExercise, translatedName } = exercises[0];
            replaceExercise(exerciseToReplace, {
                id: newExercise.id,
                name: translatedName,
                targetZone: newExercise.primaryMuscles[0]
            });
        }
        setReplacementModalVisible(false);
    };

    const handleAddExercises = (exercises: any[]) => {
        exercises.forEach(({ exercise, translatedName }) => {
            addExerciseToSession({
                id: uuidv4(),
                exerciseId: exercise.id,
                name: translatedName,
                sets: [{ setIndex: 1, targetReps: 10, targetWeight: 0 }],
                reps: "10",
                restSeconds: 60,
                targetZone: exercise.primaryMuscles[0],
                order: 0
            });
        });
        setAddExerciseModalVisible(false);
    };

    const handleToggleExpandAction = useCallback((exerciseId: string) => {
        // No LayoutAnimation - The card handles its own expansion smoothly via Reanimated
        setExpandedExerciseId(prev => prev === exerciseId ? null : exerciseId);
    }, []);

    const handleExerciseComplete = useCallback((completedId: string) => {
        // We use a ref-style check or closure to get current state without re-triggering
        const currentExercises = exercises;

        // Use functional state update to avoid dependency on expandedExerciseId directly in the callback
        setExpandedExerciseId(currentExpanded => {
            if (currentExpanded !== completedId) return currentExpanded;

            const currentIndex = currentExercises.findIndex(e => e.id === completedId);
            if (currentIndex !== -1 && currentIndex < currentExercises.length - 1) {
                const nextExercise = currentExercises[currentIndex + 1];

                // Expand next exercise
                // No LayoutAnimation needed since Cards animate themselves
                // Scroll to it
                scrollToExercise(nextExercise.id);
                MensHaptics.success();
                return nextExercise.id;
            }
            return currentExpanded;
        });
    }, [exercises, scrollToExercise]);

    return (
        /* @ts-ignore */
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
        >
            <Animated.View
                style={[styles.container, { paddingTop: Math.max(insets.top, 20) }, animatedStyle]}
            >
                {!displayRoutine ? (
                    <WorkoutSkeleton />
                ) : (
                    <>
                        {/* Header renders IMMEDIATELY */}
                        <View style={styles.header}>
                            <View style={styles.dragHandle}><View style={styles.dragIndicator} /></View>
                            <View style={styles.headerTop}>
                                <TouchableOpacity
                                    onPress={() => {
                                        MensHaptics.light();
                                        setIsMinimized(true);
                                        handleMinimize();
                                    }}
                                    style={styles.minimizeButton}
                                >
                                    <Text style={styles.backButtonText}>↓ {t('train.minimize')}</Text>
                                </TouchableOpacity>

                                <View style={styles.timerWrapper}>
                                    <View style={styles.timerContainer}>
                                        <WorkoutTimerDisplay
                                            startTime={activeStartTime ?? (startTimeParam ? parseInt(startTimeParam) : null)}
                                        />
                                    </View>
                                </View>
                            </View>
                            <Text style={styles.routineName}>{translateIfKey(currentDay?.label || displayRoutine.name)}</Text>

                            {/* Progress Bar */}
                            {(() => {
                                const totalSets = Object.values(logs).flat().length;
                                const completedCount = Object.keys(completedSets).filter(k => completedSets[k]).length;
                                const progress = totalSets > 0 ? (completedCount / totalSets) * 100 : 0;
                                const isComplete = progress >= 100;

                                return <AnimatedProgressBar progress={progress} isComplete={isComplete} />;
                            })()}
                        </View>

                        {/* LIST: No logs props passed! */}
                        {isListReady ? (
                            <TrainingSessionList
                                exercises={exercises}
                                expandedExerciseId={expandedExerciseId}
                                isEditMode={isEditMode}
                                flatListRef={flatListRef}
                                onToggleExpand={handleToggleExpandAction}
                                onReplace={handleInitiateReplace}
                                onRemoveExercise={removeExerciseFromSession}
                                onReorder={(ids) => reorderExercises(ids)}
                                getLastSessionSet={getLastSessionSet}
                                onShowAddExercise={() => setAddExerciseModalVisible(true)}
                                onExerciseComplete={handleExerciseComplete}
                            />
                        ) : (
                            <View style={{ flex: 1, paddingHorizontal: 24 }}>
                                {!hasData && <WorkoutSkeleton />}
                            </View>
                        )}

                        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 24), position: 'absolute', bottom: 0, left: 0, right: 0 }]}>
                            <PrimaryButton title={t('train.finish_session')} onPress={handleFinishWorkout} loading={isSaving} />
                            <TouchableOpacity onPress={handleCancelWorkout} style={styles.cancelWorkoutButton}>
                                <Text style={styles.cancelWorkoutText}>{t('train.cancel_workout')}</Text>
                            </TouchableOpacity>
                        </View>

                        {modalsReady && (
                            <>
                                <ConfirmDialog visible={showCancelDialog} onConfirm={confirmCancelWorkout} onCancel={() => setShowCancelDialog(false)} title={t('train.cancel_dialog.title') || ""} message={t('train.cancel_dialog.message') || ""} variant="danger" />
                                <ExercisePickerModal visible={replacementModalVisible} onClose={() => setReplacementModalVisible(false)} onSelect={handleConfirmReplace} onCustomExercise={() => showToast.info(t('train.custom_exercise_hint') || "Selecciona un ejercicio existente")} recommendedExercises={recommendations} multiSelect={false} />
                                <ExercisePickerModal visible={addExerciseModalVisible} onClose={() => setAddExerciseModalVisible(false)} onSelect={handleAddExercises} onCustomExercise={() => showToast.info(t('train.custom_exercise_hint') || "Selecciona un ejercicio existente")} multiSelect={true} />
                            </>
                        )}
                    </>
                )}
            </Animated.View>
        </KeyboardAvoidingView>
    );
};

export default TrainScreen;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
    loaderContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    dragHandle: { alignItems: 'center', paddingVertical: 8 },
    dragIndicator: { width: 40, height: 4, backgroundColor: COLORS.border, borderRadius: 2 },
    header: { paddingHorizontal: 24, paddingBottom: 16 },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: 'center',
        marginBottom: 12,
        height: 40,
        width: '100%',
    },
    minimizeButton: {
        position: 'absolute',
        left: 0,
        zIndex: 10,
        padding: 8,
    },
    editButton: {
        position: 'absolute',
        right: 0,
        zIndex: 10,
        padding: 8,
    },
    timerWrapper: {
        flex: 1,
        alignItems: 'center',
    },
    backButtonText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: "600" },
    routineName: { fontSize: 24, fontWeight: "700", color: COLORS.textPrimary, marginTop: 4 },
    footer: { paddingHorizontal: 24, paddingTop: 16, backgroundColor: COLORS.background, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 12 },
    cancelWorkoutButton: { alignItems: "center", paddingVertical: 12 },
    cancelWorkoutText: { color: COLORS.error, fontWeight: "600", fontSize: 14 },
    timerContainer: {
        backgroundColor: COLORS.surface,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    timerText: { color: COLORS.primary, fontWeight: "700", fontSize: 16, fontVariant: ['tabular-nums'] },
    deleteActionContainer: {
        backgroundColor: COLORS.error,
        justifyContent: 'center',
        alignItems: 'flex-end',
        flex: 1,
        borderRadius: 16,
    },
    deleteActionInner: {
        paddingRight: 24,
        justifyContent: 'center',
        height: '100%'
    },
    addExerciseButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderWidth: 2, borderColor: COLORS.primary, borderStyle: 'dashed', borderRadius: 16, marginVertical: 16, gap: 8, backgroundColor: COLORS.surface },
    addExerciseButtonText: { color: COLORS.primary, fontSize: 16, fontWeight: '600' },
    progressContainer: {
        marginTop: 12,
    },
    progressBarBg: {
        width: '100%',
        height: 20,
        backgroundColor: COLORS.surface,
        borderRadius: 10,
        overflow: 'hidden',
        justifyContent: 'center',
    },
    progressBarFill: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        backgroundColor: COLORS.success,
        borderRadius: 10,
    },
    progressText: {
        fontSize: 11,
        fontWeight: '700',
        textAlign: 'center',
        zIndex: 1,
    },
});

const skeletonStyles = StyleSheet.create({
    container: {
        flex: 1,
        paddingHorizontal: 24,
        paddingTop: 16,
        width: '100%',
    },
    card: {
        backgroundColor: 'transparent',
        paddingVertical: 10,
        marginBottom: 4,
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    iconPlaceholder: {
        width: 40,
        height: 40,
        borderRadius: 8,
        backgroundColor: COLORS.surface,
        opacity: 0.7,
    },
    textContainer: {
        flex: 1,
        marginLeft: 12,
    },
    titleBar: {
        height: 16,
        width: '60%',
        borderRadius: 8,
        backgroundColor: COLORS.surface,
        opacity: 0.6,
        marginBottom: 6,
    },
    subtitleBar: {
        height: 12,
        width: '30%',
        borderRadius: 6,
        backgroundColor: COLORS.surface,
        opacity: 0.4,
    },
});
