import { ChevronDown, Pause, Play, Square } from "lucide-react-native";
import React, { memo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, { Easing, Extrapolation, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { useWorkoutTimer } from "../../hooks/useWorkoutTimer";
import { useWorkoutStore } from "../../store/workoutStore";
import { COLORS } from "../../theme/theme";
import { MensHaptics } from "../../utils/haptics";
import { translateIfKey } from "../../utils/translationHelpers";

const WorkoutTimerDisplay: React.FC = memo(() => {
    const elapsedTime = useWorkoutTimer();
    const isPaused = useWorkoutStore(s => s.activeWorkout?.isPaused);

    const formatElapsedTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        if (h > 0) return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };
    return (
        <Text style={[styles.timerText, isPaused && { color: COLORS.textSecondary }]}>
            {formatElapsedTime(elapsedTime)}
        </Text>
    );
});

const MorphingFinishButton: React.FC<{ progress: number; isComplete: boolean; onFinish: () => void }> = memo(({ progress, isComplete, onFinish }) => {
    const { t } = useTranslation();
    const animatedProgress = useSharedValue(progress);
    const morphState = useSharedValue(0); // 0 = Bar, 1 = Button

    React.useEffect(() => {
        // Animate the internal bar progress
        animatedProgress.value = withTiming(progress, {
            duration: 300,
            easing: Easing.out(Easing.cubic),
        });

        // Trigger morph state
        if (isComplete) {
            morphState.value = withDelay(500, withSpring(1, { damping: 15, stiffness: 100 }));
        } else {
            morphState.value = withTiming(0, { duration: 300 });
        }
    }, [progress, isComplete]);

    const containerStyle = useAnimatedStyle(() => ({
        height: interpolate(morphState.value, [0, 1], [20, 48]),
        width: `${interpolate(morphState.value, [0, 1], [100, 90], Extrapolation.CLAMP)}%`,
        borderRadius: interpolate(morphState.value, [0, 1], [10, 24]),
        backgroundColor: COLORS.surface, // Background of total track vs button
        // When morphing to button, we might want the WHOLE container to become green?
        // Actually, the progressBarFill is what makes it green.
        // If we want the button to be GREEN, we should probably toggle the container background or expand the fill.
        // Strategy: Expand the Fill to cover everything and hide the track background?
        // Or simpler: Fade container background to Green?
        // Let's rely on the Fill covering 100% anyway.
        // But the "Track" part (gray) disappears if we are at 100%.
        // So the container is effective full green.
        alignSelf: 'center',
        justifyContent: 'center',
        alignItems: 'center', // Center children horizontally
        overflow: 'hidden',
    }));

    const barFillStyle = useAnimatedStyle(() => ({
        width: `${animatedProgress.value}%`,
        backgroundColor: interpolateColor(
            animatedProgress.value,
            [0, 100],
            ['#1B2E23', COLORS.success] // Starts dark/desaturated, ends vibrant
        ),
        position: 'absolute',
        top: 0, bottom: 0, left: 0,
    }));

    // Text Styles
    const progressTextStyle = useAnimatedStyle(() => ({
        opacity: interpolate(morphState.value, [0, 0.5], [1, 0]),
        transform: [{ translateY: interpolate(morphState.value, [0, 1], [0, -20]) }]
    }));

    const finishTextStyle = useAnimatedStyle(() => ({
        opacity: interpolate(morphState.value, [0.5, 1], [0, 1]),
        transform: [{ translateY: interpolate(morphState.value, [0, 1], [20, 0]) }]
    }));

    return (
        <View style={styles.progressContainer}>
            <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                    if (isComplete) {
                        MensHaptics.success();
                        onFinish();
                    }
                }}
                disabled={!isComplete}
                style={{ width: '100%', alignItems: 'center' }}
            >
                <Animated.View style={[styles.progressBarBg, containerStyle]}>
                    <Animated.View style={barFillStyle} />

                    {/* Progress Text Element */}
                    <Animated.Text style={[styles.progressText, progressTextStyle, { position: 'absolute', width: '100%', color: isComplete ? '#fff' : COLORS.textPrimary }]}>
                        {Math.round(progress)}%
                    </Animated.Text>

                    {/* Finish Button Text Element */}
                    <Animated.Text style={[styles.finishText, finishTextStyle, { position: 'absolute', width: '100%' }]}>
                        {t('train.finish_session').toUpperCase()}
                    </Animated.Text>

                </Animated.View>
            </TouchableOpacity>
        </View>
    );
});

interface WorkoutFlowHeaderProps {
    onMinimize: () => void;
    onStop: () => void;
    onFinish: () => void; // NEW
    routineName: string;
    dayLabel?: string;
}

const EMPTY_LOGS: Record<string, any[]> = {};
const EMPTY_COMPLETED: Record<string, boolean> = {};

export const WorkoutFlowHeader = memo(({ onMinimize, onStop, onFinish, routineName, dayLabel }: WorkoutFlowHeaderProps) => {
    const { t } = useTranslation();

    // ISOLATED SUBSCRIPTION: Only this component re-renders on set logs change
    const logs = useWorkoutStore(s => s.activeWorkout?.logs || EMPTY_LOGS);
    const completedSets = useWorkoutStore(s => s.activeWorkout?.completedSets || EMPTY_COMPLETED);
    const isPaused = useWorkoutStore(s => s.activeWorkout?.isPaused);
    const pauseWorkout = useWorkoutStore(s => s.pauseWorkout);
    const resumeWorkout = useWorkoutStore(s => s.resumeWorkout);


    const totalSets = Object.values(logs).flat().length;
    const completedCount = Object.keys(completedSets).filter(k => completedSets[k]).length;
    const progress = totalSets > 0 ? (completedCount / totalSets) * 100 : 0;
    const isComplete = progress >= 100;

    return (
        <View style={styles.header}>
            <View style={styles.headerTop}>
                <TouchableOpacity
                    onPress={() => {
                        MensHaptics.light();
                        onMinimize();
                    }}
                    style={styles.minimizeButton}
                >
                    <ChevronDown size={30} color={COLORS.textSecondary} strokeWidth={2.5} />
                </TouchableOpacity>

                <View style={styles.timerWrapper}>
                    <View style={[styles.timerContainer, isPaused && { borderColor: COLORS.textSecondary }]}>
                        <WorkoutTimerDisplay />
                    </View>
                </View>

                {/* CONTROLS (Right) */}
                <View style={styles.controlsContainer}>


                    <TouchableOpacity
                        onPress={() => {
                            MensHaptics.medium();
                            if (isPaused) resumeWorkout();
                            else pauseWorkout();
                        }}
                        style={styles.controlBtn}
                    >
                        {isPaused ? (
                            <Play size={22} color={COLORS.primary} fill={COLORS.primary} />
                        ) : (
                            <Pause size={22} color={COLORS.textSecondary} fill={COLORS.textSecondary} />
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={() => {
                            MensHaptics.heavy(); // Heavy impact for stop
                            onStop(); // Trigger cancel dialog
                        }}
                        style={[styles.controlBtn, { marginLeft: 8 }]}
                    >
                        <Square size={22} color={COLORS.error} fill={COLORS.error} />
                    </TouchableOpacity>
                </View>
            </View>
            <Text style={styles.routineName}>{translateIfKey(dayLabel || routineName)}</Text>

            <MorphingFinishButton progress={progress} isComplete={isComplete} onFinish={onFinish} />
        </View>
    );
});

const styles = StyleSheet.create({
    header: { paddingHorizontal: 24, paddingBottom: 16, paddingTop: 10 },
    headerTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: 'center',
        marginBottom: 12,
        height: 40,
        width: '100%',
    },
    controlsContainer: {
        position: 'absolute',
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        zIndex: 10,
    },
    controlBtn: {
        padding: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    minimizeButton: {
        position: 'absolute',
        left: 0,
        zIndex: 10,
        padding: 8,
    },
    timerWrapper: {
        flex: 1,
        alignItems: 'center',
    },
    backButtonText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: "600" },
    routineName: { fontSize: 24, fontWeight: "700", color: COLORS.textPrimary, marginTop: 4 },
    timerContainer: {
        backgroundColor: COLORS.surface,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    timerText: { color: COLORS.primary, fontWeight: "700", fontSize: 16, fontVariant: ['tabular-nums'] },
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
    finishText: {
        fontSize: 16,
        fontWeight: '800', // Extra bold for impact
        color: '#fff',
        letterSpacing: 1,
        textAlign: 'center',
        zIndex: 2,
    }
});
