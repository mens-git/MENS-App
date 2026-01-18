import { ArrowLeftRight, Check, Dumbbell, Info, Plus, Trash2 } from "lucide-react-native";
import React, { memo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
    Pressable,
    Animated as RNAnimated,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming
} from "react-native-reanimated";
import { useWorkoutStore } from "../../store/workoutStore";
import { COLORS } from "../../theme/theme";
import { RoutineExercise } from "../../types/routine";
import { MensHaptics } from '../../utils/haptics';
import { showToast } from "../../utils/toast";
import { translateIfKey } from "../../utils/translationHelpers";


interface WorkoutExerciseCardProps {
    exercise: RoutineExercise;
    isExpanded: boolean;
    onToggleExpand: (id: string) => void;
    getLastSessionSet: (exerciseId: string, setIndex: number) => { weight: number; reps: number } | null;
    onReplace: (exerciseId: string) => void;
    onComplete?: (exerciseId: string) => void;
    // Drag Props (RNDF)
    drag?: () => void;
    isActive?: boolean;
}

// Fixed heights for reliable height-thread animation
const HEADER_H = 60;
const SETS_HEADER_H = 44;
const ROW_H = 54;
const FOOTER_H = 76;

// Isolated Input Component
const IsolatedInput = memo(({
    initialValue,
    onChange,
    placeholder,
    isCompleted,
    testID
}: {
    initialValue: number;
    onChange: (val: number) => void;
    placeholder: string;
    isCompleted: boolean;
    testID?: string;
}) => {
    const [localValue, setLocalValue] = React.useState(initialValue > 0 ? initialValue.toString() : "");

    React.useEffect(() => {
        const numVal = parseFloat(localValue.replace(',', '.') || '0');
        if (numVal !== initialValue) {
            setLocalValue(initialValue > 0 ? initialValue.toString() : "");
        }
    }, [initialValue]);

    const handleChangeText = (text: string) => {
        setLocalValue(text);
    };

    const handleEndEditing = () => {
        const num = parseFloat(localValue.replace(',', '.'));
        if (!isNaN(num)) {
            onChange(num);
        } else if (localValue === "" && initialValue !== 0) {
            onChange(0);
        }
    };

    return (
        <TextInput
            testID={testID}
            style={[styles.input, isCompleted && styles.inputCompleted]}
            keyboardType="numeric"
            value={localValue}
            onChangeText={handleChangeText}
            onEndEditing={handleEndEditing}
            editable={!isCompleted}
            placeholder={placeholder}
            placeholderTextColor={COLORS.textTertiary}
            selectTextOnFocus
            textContentType="none"
            autoComplete="off"
        />
    );
});

// SetRow - DUMB COMPONENT (Pure Rendering)
// No store connections, no logic. Just UI.
const SetRow = memo(({
    set,
    index,
    isCompleted,
    isActive,
    lastSet,
    onWeightChange,
    onRepsChange,
    onToggle,
    onRemove
}: {
    set: any,
    index: number,
    isCompleted: boolean,
    isActive?: boolean,
    lastSet: any,
    onWeightChange: (val: number) => void,
    onRepsChange: (val: number) => void,
    onToggle: () => void,
    onRemove: () => void
}) => {
    const renderRightActions = (progress: RNAnimated.AnimatedInterpolation<number>) => {
        const scale = progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0.8, 1.2],
            extrapolate: 'clamp',
        });

        const opacity = progress.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0, 0.5, 1],
        });

        return (
            <View style={styles.deleteActionContainer}>
                <RNAnimated.View style={[styles.deleteActionContent, { opacity, transform: [{ scale }] }]}>
                    <Trash2 size={22} color="white" />
                </RNAnimated.View>
            </View>
        );
    };

    // Optimistic UI for instant feedback
    const [isOptimisticCompleted, setIsOptimisticCompleted] = React.useState(isCompleted);

    // Sync with prop when it actually changes
    React.useEffect(() => {
        setIsOptimisticCompleted(isCompleted);
    }, [isCompleted]);

    const handleToggleInternal = () => {
        MensHaptics.light();
        const nextState = !isOptimisticCompleted;
        setIsOptimisticCompleted(nextState);
        // Defer store update by exactly 1 frame for smooth UI
        // Progress bar updates in the next frame (imperceptible delay)
        requestAnimationFrame(() => {
            onToggle();
        });
    };

    return (
        <Swipeable
            renderRightActions={renderRightActions}
            rightThreshold={30}
            friction={1.5}
            overshootFriction={8}
            activeOffsetX={[-15, 15]}
            onSwipeableOpen={(direction) => {
                if (direction === 'right') {
                    onRemove();
                }
            }}
            containerStyle={{ overflow: 'visible' }}
        >
            <View style={{ backgroundColor: COLORS.card, borderRadius: 27 }}>
                <View style={[
                    styles.setRow,
                    isActive && styles.setRowActive,
                    isOptimisticCompleted && styles.setRowCompleted
                ]}>
                    <View style={styles.setNumberContainer}><Text style={styles.setNumber}>{index + 1}</Text></View>
                    <View style={styles.historyContainer}>
                        <Text style={styles.historyText}>{lastSet ? `${lastSet.weight}kg x ${lastSet.reps}` : "-"}</Text>
                    </View>

                    <IsolatedInput
                        initialValue={set.weight}
                        onChange={onWeightChange}
                        placeholder="0"
                        isCompleted={isOptimisticCompleted}
                    />

                    <IsolatedInput
                        initialValue={set.reps}
                        onChange={onRepsChange}
                        placeholder="0"
                        isCompleted={isOptimisticCompleted}
                    />

                    <Pressable
                        onPress={handleToggleInternal}
                        hitSlop={8}
                    >
                        <View style={[styles.checkButton, isOptimisticCompleted && styles.checkButtonActive]}>
                            <Check size={16} color={isOptimisticCompleted ? COLORS.textInverse : COLORS.textSecondary} />
                        </View>
                    </Pressable>
                </View>
            </View>
        </Swipeable>
    );
}, (prev, next) => {
    // Custom equality check for max performance
    return prev.isCompleted === next.isCompleted &&
        prev.set.weight === next.set.weight &&
        prev.set.reps === next.set.reps &&
        prev.set.setIndex === next.set.setIndex &&
        // Functions usually stable if parent used useCallback correctly, but checking ref equality is cheap
        prev.onToggle === next.onToggle &&
        prev.onWeightChange === next.onWeightChange &&
        prev.onRepsChange === next.onRepsChange &&
        prev.onRemove === next.onRemove;
});
// Stable empty array for selector fallback - MUST be outside component
const EMPTY_LOGS: any[] = [];
const EMPTY_COMPLETED: Record<string, boolean> = {};

const WorkoutExerciseCardComponent: React.FC<WorkoutExerciseCardProps> = ({
    exercise, isExpanded, onToggleExpand, getLastSessionSet, onReplace, drag, isActive, onComplete
}) => {
    const { t } = useTranslation();

    // Removed deferred rendering logic as we're switching to lighter components
    // for instant feel.


    // Actions
    const addSet = useWorkoutStore(s => s.addSet);
    const logSet = useWorkoutStore(s => s.logSet);
    const toggleSetComplete = useWorkoutStore(s => s.toggleSetComplete);
    const removeSet = useWorkoutStore(s => s.removeSet);

    // Data Selectors
    // SURGICAL SELECTOR: Ensure this component ONLY re-renders when keys related to THIS exercise change
    const logs = useWorkoutStore(s => s.activeWorkout?.logs[exercise.id] || EMPTY_LOGS);
    const completedSets = useWorkoutStore(s => s.activeWorkout?.completedSets || EMPTY_COMPLETED);

    // Derived State
    const doneCount = React.useMemo(() => {
        if (!logs.length) return 0;
        return logs.filter(set => completedSets[`${exercise.id}-${set.setIndex}`]).length;
    }, [logs, completedSets, exercise.id]);

    const isAllCompleted = logs.length > 0 && doneCount === logs.length;

    // Handlers (Stable)
    // We create a wrapper to avoid creating a new function for every row in every render if possible,
    // but passing `setIndex` via closure is cleaner in standard React usage.
    // Given the small number of sets (3-5), inline arrow functions in render or distinct callbacks are fine.
    // However, to be PURE, we should pass the ID/Index down.
    // Let's stick to simple inline handlers for `onWeightChange` passed to `SetRow` which invoke these stable methods.

    const handleAddSet = useCallback(() => {
        addSet(exercise.id);
    }, [addSet, exercise.id]);

    // --- FLUID BEAST 4.0: PRECISE CALCULATED HEIGHT ANIMATION ---
    // We calculate EXACTLY how tall the content will be.
    // 64 (Header) + 20 (MarginTop Sets) + 20 (Header Sets) + (N * 50 Row) + 60 (Add Button + Padding)
    // Adjusting constants to match exact pixel measurements
    const CONTENT_HEADER_H = 40; // Sets header
    const ROW_HEIGHT = 62; // 54 height + 8 margin
    const FOOTER_HEIGHT = 60; // Add button + padding
    const PADDING_V = 20;

    const calculatedHeight = React.useMemo(() => {
        return PADDING_V + CONTENT_HEADER_H + (logs.length * ROW_HEIGHT) + FOOTER_HEIGHT;
    }, [logs.length]);

    const heightProgress = useSharedValue(isExpanded ? 1 : 0);

    React.useEffect(() => {
        heightProgress.value = withTiming(isExpanded ? 1 : 0, {
            duration: 350, // Slightly slower for elegance
            easing: Easing.bezier(0.25, 0.1, 0.25, 1) // The "Apple" curve
        });
    }, [isExpanded]);

    const containerStyle = useAnimatedStyle(() => {
        // PERFORMANCE MODE: Simple conditionals > Heavy Interpolation
        const isOpen = heightProgress.value > 0.05;

        let targetBg = COLORS.background; // OPAQUE to mask swipe actions behind
        let targetBorder = 'transparent';
        let targetBorderWidth = 0;

        if (isOpen) {
            targetBg = COLORS.card;
            targetBorder = COLORS.border;
            targetBorderWidth = 1;
        } else if (isAllCompleted) {
            targetBg = 'rgba(74, 222, 128, 0.1)';
            targetBorder = COLORS.success;
            targetBorderWidth = 1;
        }

        return {
            backgroundColor: targetBg,
            borderColor: targetBorder,
            borderWidth: targetBorderWidth,
            transform: [{ scale: withTiming(isActive ? 1.05 : 1, { duration: 200 }) }],
            zIndex: isActive ? 999 : 1,
            shadowOpacity: withTiming(isActive ? 0.3 : 0),
            shadowRadius: 10,
            elevation: isActive ? 10 : 0
        };
    }, [isAllCompleted, isActive]);

    // This animates the CONTENT wrapper height, clipping the content cleanly
    const contentStyle = useAnimatedStyle(() => {
        return {
            height: heightProgress.value * calculatedHeight,
            opacity: heightProgress.value, // Fade in content as it expands
            transform: [{ translateY: (1 - heightProgress.value) * -20 }] // Subtle slide down
        };
    });

    // We keep the derived callback logic
    const prevDoneCount = React.useRef(doneCount);
    React.useEffect(() => {
        if (isExpanded && logs.length > 0 && doneCount === logs.length) {
            if (prevDoneCount.current < logs.length) {
                const timer = setTimeout(() => {
                    if (onComplete) onComplete(exercise.id);
                }, 200);
                return () => clearTimeout(timer);
            }
        }
        prevDoneCount.current = doneCount;
    }, [isExpanded, logs.length, doneCount, onComplete, exercise.id]);

    // Simple container animation for color/border - SIMPLIFIED for performance


    return (
        <Animated.View style={[styles.containerBase, containerStyle]}>
            <View style={styles.headerRow}>


                <TouchableOpacity
                    onPress={() => {
                        MensHaptics.light();
                        onToggleExpand(exercise.id);
                    }}
                    onLongPress={drag}
                    delayLongPress={200}
                    activeOpacity={1}
                    style={{ flex: 1 }}
                >
                    <Animated.View style={[styles.header]}>
                        <View style={styles.headerLeft}>
                            {/* Icon Box - Future Photo Place (No Drag here if desired, but user said 'except photo place') 
                                For now we keep it touchable for expand, but maybe block drag? 
                                User said: "except place where photo goes". 
                                Effectively, if we put onLongPress on the PARENT, the child views capture it if they don't handle it.
                                To BLOCK drag on IconBox, we wrap it in a Touchable without onLongPress or with stopPropagation.
                            */}
                            <Pressable
                                style={styles.iconBox}
                                onPress={() => onToggleExpand(exercise.id)}
                            >
                                <Dumbbell size={20} color={COLORS.textSecondary} />
                            </Pressable>

                            <View style={styles.headerInfo}>
                                <Text style={styles.title} numberOfLines={1}>
                                    {translateIfKey(exercise.name, t)}
                                </Text>
                                <Text style={[styles.subtitle, isAllCompleted && { color: COLORS.success }]}>
                                    {doneCount}/{logs.length} {t('train.set')}
                                </Text>
                            </View>
                        </View>
                        <View style={styles.headerActions}>
                            <TouchableOpacity
                                onPress={(e) => { e.stopPropagation(); onReplace(exercise.id); }}
                                onLongPress={(e) => { e.stopPropagation(); }} // Block Drag
                                style={styles.actionBtn}
                            >
                                <ArrowLeftRight size={18} color={COLORS.textSecondary} />
                            </TouchableOpacity>
                            {exercise.notes && (
                                <TouchableOpacity
                                    onPress={(e) => { e.stopPropagation(); showToast.info(exercise.notes || ""); }}
                                    onLongPress={(e) => { e.stopPropagation(); }} // Block Drag
                                    style={styles.actionBtn}
                                >
                                    <Info size={18} color={COLORS.primary} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </Animated.View>
                </TouchableOpacity>
            </View>

            {/* Content Rendered ALWAYS but Height Animated (State Preservation) */}
            <Animated.View style={[styles.contentWrapper, contentStyle]}>
                <View style={styles.contentContainer}>
                    <View style={styles.setsHeader}>
                        <Text style={[styles.colHeader, { width: 40 }]}>{t('train.set')}</Text>
                        <Text style={[styles.colHeader, { flex: 1 }]}>{t('train.prev')}</Text>
                        <Text style={[styles.colHeader, { flex: 1 }]}>{t('train.kg')}</Text>
                        <Text style={[styles.colHeader, { flex: 1 }]}>{t('train.reps')}</Text>
                        <View style={{ width: 40 }} />
                    </View>

                    {/*
                           Performance Note: Mapping these views is usually fast enough (standard React),
                           but ensuring 'logs' reference doesn't flap is key.
                           The selector `s.activeWorkout?.logs[exercise.id]` should be stable if store doesn't change.
                        */}
                    {logs.map((set, index) => {
                        const isSetCompleted = !!completedSets[`${exercise.id}-${set.setIndex}`];

                        return (
                            <View
                                key={`${exercise.exerciseId}-${set.setIndex}`}
                                style={{ marginVertical: 4 }}
                            >
                                <SetRow
                                    set={set}
                                    index={index}
                                    isCompleted={isSetCompleted}
                                    lastSet={getLastSessionSet(exercise.id, set.setIndex)}
                                    onWeightChange={(val) => logSet(exercise.id, set.setIndex, "weight", val)}
                                    onRepsChange={(val) => logSet(exercise.id, set.setIndex, "reps", val)}
                                    onToggle={() => toggleSetComplete(exercise.id, set.setIndex)}
                                    onRemove={() => {
                                        MensHaptics.medium();
                                        removeSet(exercise.id, set.setIndex);
                                    }}
                                />
                            </View>
                        );
                    })}

                    <TouchableOpacity
                        style={styles.addSetButton}
                        onPress={handleAddSet}
                        activeOpacity={0.7}
                    >
                        <Plus size={16} color={COLORS.primary} />
                        <Text style={styles.addSetText}>{t('train.add_set')}</Text>
                    </TouchableOpacity>
                </View>
            </Animated.View>
        </Animated.View>
    );
};

const arePropsEqual = (prev: WorkoutExerciseCardProps, next: WorkoutExerciseCardProps) => {
    if (prev.isExpanded !== next.isExpanded) return false;
    if (prev.isActive !== next.isActive) return false; // Re-render on drag state change
    if (prev.exercise.id !== next.exercise.id) return false;
    // We don't check 'logs' or 'completedSets' anymore as they are internal selectors!
    // This implies that this component ONLY re-renders from Parent if structure changes (id/expanded).
    // Internal updates come from selectors.
    return true;
};

export const WorkoutExerciseCard = memo(WorkoutExerciseCardComponent, arePropsEqual);

const styles = StyleSheet.create({
    containerBase: {
        width: '100%',
        overflow: 'hidden',
        borderRadius: 24,
        backgroundColor: 'transparent', // Let animated style handle it
        marginBottom: 6,
        borderWidth: 0, // No border by default
        borderColor: 'transparent',
        // Optional shadow for elevation
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    contentWrapper: { width: '100%' },
    contentContainer: { paddingBottom: 16, paddingHorizontal: 24 },
    headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 4 },
    deleteActionContainer: {
        width: 80,
        height: '100%',
        backgroundColor: COLORS.error,
        justifyContent: 'center',
        alignItems: 'center',
    },
    deleteActionContent: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    dragHandle: { paddingVertical: 16, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        height: 64,
        // Removed borderBottomWidth to allow flow
    },
    headerLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
    iconBox: { width: 40, height: 40, borderRadius: 8, backgroundColor: COLORS.surface, justifyContent: "center", alignItems: "center", marginRight: 12 },
    headerInfo: { flex: 1 },
    title: { fontSize: 16, fontWeight: "600", color: COLORS.textPrimary, marginBottom: 2 },
    subtitle: { fontSize: 12, color: COLORS.textSecondary },
    headerActions: { flexDirection: 'row', alignItems: 'center' },
    actionBtn: { padding: 8, marginLeft: 4 },
    setsHeader: { flexDirection: "row", marginBottom: 8, marginTop: 16, height: 20 },
    colHeader: { fontSize: 11, fontWeight: "700", color: COLORS.textTertiary, textTransform: "uppercase", textAlign: "center" },
    setRow: {
        flexDirection: "row",
        alignItems: "center",
        height: 54,
        gap: 8,
        paddingHorizontal: 12,
        borderRadius: 27,
        marginHorizontal: -8,
        overflow: 'hidden',
    },
    setRowActive: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    setRowCompleted: {
        backgroundColor: 'rgba(74, 222, 128, 0.15)',
        opacity: 0.9
    },
    setNumberContainer: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
    setNumber: { color: COLORS.textSecondary, fontWeight: "600", fontSize: 12 },
    historyContainer: { flex: 1, alignItems: "center" },
    historyText: { fontSize: 11, color: COLORS.textTertiary, fontVariant: ["tabular-nums"] },
    input: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 6, paddingVertical: 8, color: COLORS.textPrimary, textAlign: "center", fontSize: 16, fontWeight: "600" },
    inputCompleted: { backgroundColor: 'transparent', color: COLORS.textSecondary },
    checkButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
    checkButtonActive: { backgroundColor: COLORS.success, borderColor: COLORS.success },
    addSetButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 44, gap: 8, marginTop: 16, borderRadius: 8, backgroundColor: COLORS.surface + '40' },
    addSetText: { color: COLORS.primary, fontWeight: "600", fontSize: 14 },
});
