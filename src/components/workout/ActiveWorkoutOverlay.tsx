import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { Clock, Dumbbell, Pause } from "lucide-react-native";
import React, { memo, useCallback, useMemo, useRef } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useWorkoutTick, useWorkoutTimerContext } from "../../context/WorkoutTimerContext";
import { useWorkoutTimer } from "../../hooks/useWorkoutTimer";
import { useWorkoutStore } from "../../store/workoutStore";
import { COLORS, FONT_SIZE, TYPOGRAPHY } from "../../theme/theme";
import { translateIfKey } from "../../utils/translationHelpers";

const TAB_BAR_HEIGHT = 60;
const TAB_BAR_BOTTOM = 20;

// Memoized time formatter to avoid recreation on each render
const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
};

// Memoized workout timer display - only re-renders when elapsed time changes
const WorkoutTimerText = memo(() => {
    const elapsedTime = useWorkoutTimer();
    return (
        <Text style={styles.duration}>
            {formatTime(elapsedTime)}
        </Text>
    );
});

// Memoized rest timer display - only re-renders when rest time changes
const RestTimerText = memo(() => {
    const { restRemaining } = useWorkoutTick();
    return (
        <Text style={styles.restText}>
            Descanso: {formatTime(restRemaining)}
        </Text>
    );
});

// Main overlay component - memoized to prevent parent re-renders from affecting it
const ActiveWorkoutOverlayComponent: React.FC = () => {
    const router = useRouter();
    // OPTIMIZED SELECTORS: Select only stable parts of the state
    const routine = useWorkoutStore(s => s.activeWorkout?.routine);
    const isMinimized = useWorkoutStore(s => s.activeWorkout?.isMinimized);
    const isPaused = useWorkoutStore(s => s.activeWorkout?.isPaused);

    const { isResting } = useWorkoutTimerContext();

    const isNavigating = useRef(false);

    // Memoize routine name translation
    const routineName = useMemo(() =>
        routine ? translateIfKey(routine.name) : '',
        [routine?.name]
    );

    const handlePress = useCallback(() => {
        if (!routine) return;
        if (isNavigating.current) return;
        isNavigating.current = true;

        router.push(`/routines/${routine.id}/train` as any);

        // Reset the lock after a short delay (enough for navigation to start)
        setTimeout(() => {
            isNavigating.current = false;
        }, 1000);
    }, [routine?.id, router]);

    // Early return if no active workout or if it's currently focused (not minimized)
    if (!routine || !isMinimized) return null;

    return (
        <TouchableOpacity
            style={[
                styles.containerWrapper,
                { bottom: TAB_BAR_BOTTOM + TAB_BAR_HEIGHT + 8 },
            ]}
            onPress={handlePress}
            activeOpacity={0.8}
        >
            <View style={styles.container}>
                <BlurView
                    intensity={95}
                    tint="dark"
                    style={StyleSheet.absoluteFill}
                />

                {/* Rest indicator bar */}
                {isResting && (
                    <View style={styles.restIndicator} />
                )}

                {/* Main content */}
                <View style={styles.content}>
                    <View style={styles.iconContainer}>
                        <Dumbbell size={18} color={COLORS.primary} strokeWidth={2.5} />
                    </View>

                    <View style={styles.info}>
                        <Text style={styles.routineName} numberOfLines={1}>
                            {routineName}
                        </Text>
                        <View style={styles.metaRow}>
                            {isPaused ? (
                                <>
                                    <Pause size={11} color={COLORS.warning} />
                                    <Text style={[styles.duration, { color: COLORS.warning }]}>Pausada</Text>
                                </>
                            ) : isResting ? (
                                <>
                                    <Clock size={11} color={COLORS.accent} />
                                    <RestTimerText />
                                </>
                            ) : (
                                <WorkoutTimerText />
                            )}
                        </View>
                    </View>

                    <View style={styles.badge}>
                        <Text style={styles.badgeText}>→</Text>
                    </View>
                </View>
            </View>
        </TouchableOpacity>
    );
};

// Export memoized component with custom comparator
export const ActiveWorkoutOverlay = memo(ActiveWorkoutOverlayComponent);

const styles = StyleSheet.create({
    containerWrapper: {
        position: 'absolute',
        left: 40,
        right: 40,
        zIndex: 999,
        // Shadow for the wrapper because children are overflows
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    container: {
        backgroundColor: COLORS.surface, // Solid fallback for transition smoothness
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.15)',
    },
    restIndicator: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 2,
        backgroundColor: COLORS.accent,
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
    },
    iconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(41, 98, 255, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    info: {
        flex: 1,
        gap: 3,
    },
    routineName: {
        ...TYPOGRAPHY.h4,
        color: COLORS.textPrimary,
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    duration: {
        ...TYPOGRAPHY.bodySmall,
        color: COLORS.textSecondary,
        fontVariant: ["tabular-nums"],
    },
    restText: {
        ...TYPOGRAPHY.bodySmall,
        fontWeight: TYPOGRAPHY.button.fontWeight,
        color: COLORS.accent,
        fontVariant: ["tabular-nums"],
    },
    badge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    badgeText: {
        ...TYPOGRAPHY.button,
        fontSize: FONT_SIZE.xl,
        color: COLORS.primary,
    },
});
