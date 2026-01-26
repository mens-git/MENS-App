import { ArrowLeftRight, Check, Dumbbell, Info, Plus, Trash2 } from "lucide-react-native";
import React, { memo, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Keyboard,
    Pressable,
    Animated as RNAnimated,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming
} from "react-native-reanimated";
import { useKeyboard } from "../../context/KeyboardContext";
import { useWorkoutStore } from "../../store/workoutStore";
import { COLORS } from "../../theme/theme";
import { RoutineExercise, SetType } from "../../types/routine";
import { MensHaptics } from '../../utils/haptics';
import { showToast } from "../../utils/toast";
import { translateIfKey } from "../../utils/translationHelpers";
import { SetTypePicker } from "./SetTypePicker";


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
    onRpeChange,
    placeholder,
    testID,
    isCompleted,
    suffix,
    keyboardType = 'weight',
    onNext
}: {
    initialValue: number;
    onChange: (val: number) => void;
    onRpeChange?: (val: number) => void;
    placeholder: string;
    isCompleted: boolean;
    testID?: string;
    suffix?: string;
    keyboardType?: 'weight' | 'reps';
    onNext?: () => void;
}) => {
    const { openKeyboard, activeInputId } = useKeyboard();
    const [localValue, setLocalValue] = React.useState(initialValue > 0 ? initialValue.toString() : "");
    const [localRpe, setLocalRpe] = React.useState<number | null>(null);
    const [inputId] = React.useState(() => testID || Math.random().toString());

    // Debounce Ref
    const debounceTimer = React.useRef<any>(null);

    // Cursor Animation
    const cursorOpacity = useSharedValue(0);
    const isActive = activeInputId === inputId;

    React.useEffect(() => {
        if (isActive) {
            cursorOpacity.value = withRepeat(
                withTiming(1, { duration: 500 }),
                -1,
                true
            );
        } else {
            cursorOpacity.value = 0;
        }
    }, [isActive]);

    const animatedCursorStyle = useAnimatedStyle(() => ({
        opacity: cursorOpacity.value
    }));

    React.useEffect(() => {
        if (!isActive) {
            setLocalValue(initialValue > 0 ? initialValue.toString() : "");
            if (suffix && suffix.includes('@')) {
                const rpePart = suffix.split('@')[1];
                setLocalRpe(parseFloat(rpePart) || null);
            } else {
                setLocalRpe(null);
            }
        }
    }, [initialValue, isActive, suffix]);

    const handlePress = () => {
        if (isCompleted) return;

        // Correctly formatted value with @ for the keyboard to parse initially
        const currentFullValue = localRpe ? `${localValue} @${localRpe}` : localValue;

        openKeyboard(inputId, currentFullValue, keyboardType, (val: string, rpe: number | null) => {
            // 1. UPDATE UI INSTANTLY (Local State)
            setLocalValue(val);
            setLocalRpe(rpe);

            // 2. DEBOUNCE STORE UPDATE
            // If typing fast, we don't want to hit the store (MMKV + Zustand reducers) every 50ms.
            if (debounceTimer.current) {
                clearTimeout(debounceTimer.current);
            }

            debounceTimer.current = setTimeout(() => {
                const num = parseFloat(val.replace(',', '.'));

                if (!isNaN(num)) {
                    onChange(num);
                } else if (val.trim() === "") {
                    onChange(0);
                }

                if (onRpeChange) {
                    onRpeChange(rpe || 0);
                }
            }, 300); // 300ms debounce
        }, onNext);
    };

    const renderContent = () => {
        const hasValue = localValue !== "";
        const rpeToShow = isActive ? localRpe : (suffix && suffix.includes('@') ? suffix.split('@')[1] : null);

        return (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{
                    color: hasValue ? COLORS.textPrimary : COLORS.textTertiary,
                    fontSize: 16,
                    fontWeight: "600",
                    textAlign: 'center'
                }}>
                    {localValue || placeholder}
                </Text>

                {isActive && (
                    <Animated.View style={[{ width: 2, height: 20, backgroundColor: COLORS.primary, marginLeft: 2 }, animatedCursorStyle]} />
                )}

                {rpeToShow && (
                    <View style={styles.rpeBadgeSmall}>
                        <Text style={styles.rpeBadgeTextSmall}>{rpeToShow}</Text>
                    </View>
                )}
            </View>
        );
    };

    if (isCompleted) {
        return (
            <View style={[styles.input, styles.inputCompleted, { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }]}>
                {renderContent()}
            </View>
        );
    }

    return (
        <TouchableOpacity
            testID={testID}
            style={[styles.input, isActive && { borderColor: COLORS.primary, borderWidth: 1 }]}
            onPress={handlePress}
            activeOpacity={1}
        >
            {renderContent()}
        </TouchableOpacity>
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
    onRpeChange,
    onRepsTopChange,
    isRangeMode,
    targetReps,
    targetWeight,
    type,
    onToggle,
    onRemove,
    onTypePress,
    isExpanded,
    isBeingEdited,
    onNextField
}: {
    set: any,
    index: number,
    isCompleted: boolean,
    isActive?: boolean,
    lastSet: any,
    onWeightChange: (val: number) => void,
    onRepsChange: (val: number) => void,
    onRpeChange: (val: number) => void,
    onRepsTopChange: (val: number) => void,
    isRangeMode: boolean,
    targetReps?: string,
    targetWeight?: number,
    type?: SetType,
    onToggle: () => void,
    onRemove: () => void,
    onTypePress: () => void,
    isExpanded: boolean,
    isBeingEdited?: boolean,
    onNextField?: () => void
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

    // Calculate smart placeholders based on target
    const placeholders = React.useMemo(() => {
        if (!targetReps) return { min: "Min", max: "Max", single: "0" };
        if (targetReps.includes('-')) {
            const [min, max] = targetReps.split('-').map(s => s.trim());
            return { min: min || "Min", max: max || "Max", single: targetReps };
        }
        return { min: targetReps, max: "Max", single: targetReps };
    }, [targetReps]);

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
            activeOffsetX={[-30, 20]} // Improved scroll distinction
            hitSlop={{ left: -150 }} // Only allow start from right side (approx)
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
                    <TouchableOpacity
                        style={[
                            styles.setNumberContainer,
                            type === 'warmup' && { backgroundColor: COLORS.accent },
                            (type === 'left' || type === 'right') && { backgroundColor: COLORS.warning }
                        ]}
                        onPress={onTypePress}
                    >
                        <Text style={[
                            styles.setNumber,
                            (type === 'warmup' || type === 'left' || type === 'right') && { color: COLORS.textInverse, fontWeight: '700' }
                        ]}>
                            {(() => {
                                switch (type) {
                                    case 'warmup': return 'C';
                                    case 'left': return 'I';
                                    case 'right': return 'D';
                                    default: return index + 1;
                                }
                            })()}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.historyContainer}
                        onPress={() => {
                            if (lastSet) {
                                MensHaptics.light();
                                Keyboard.dismiss(); // Ensure inputs surrender focus so they accept new values
                                onWeightChange(lastSet.weight);
                                onRepsChange(lastSet.reps);
                                if (lastSet.repsTop !== undefined) {
                                    onRepsTopChange(lastSet.repsTop);
                                }
                            }
                        }}
                        disabled={!lastSet}
                    >
                        <Text style={styles.historyText}>{lastSet ? `${lastSet.weight}kg x ${lastSet.reps}` : "-"}</Text>
                    </TouchableOpacity>
                    <IsolatedInput
                        testID={`w-${set.setIndex}`}
                        initialValue={set.weight}
                        onChange={onWeightChange}
                        placeholder={targetWeight ? targetWeight.toString() : "0"}
                        isCompleted={isOptimisticCompleted}
                        onNext={onNextField}
                    />

                    {isRangeMode ? (
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                            <IsolatedInput
                                testID={`r1-${set.setIndex}`}
                                initialValue={set.reps}
                                onChange={onRepsChange}
                                onRpeChange={onRpeChange} // Pass it
                                placeholder={placeholders.min}
                                isCompleted={isOptimisticCompleted}
                                keyboardType="reps"
                            />
                            <Text style={{ color: COLORS.textTertiary, fontSize: 16 }}>-</Text>
                            <IsolatedInput
                                testID={`r2-${set.setIndex}`}
                                initialValue={set.repsTop || 0}
                                onChange={onRepsTopChange}
                                onRpeChange={onRpeChange}
                                placeholder={placeholders.max}
                                isCompleted={isOptimisticCompleted}
                                suffix={set.rpe ? `@${set.rpe}` : undefined}
                                keyboardType="reps"
                            />
                        </View>
                    ) : (
                        <IsolatedInput
                            testID={`r1-${set.setIndex}`}
                            initialValue={set.reps}
                            onChange={onRepsChange}
                            onRpeChange={onRpeChange} // Pass it
                            placeholder={placeholders.single}
                            isCompleted={isOptimisticCompleted}
                            suffix={set.rpe ? `@${set.rpe}` : undefined}
                            keyboardType="reps"
                        />
                    )}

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
        </Swipeable >
    );
}, (prev, next) => {
    // Custom equality check for max performance
    return prev.isCompleted === next.isCompleted &&
        prev.set.weight === next.set.weight &&
        prev.set.reps === next.set.reps &&
        prev.set.repsTop === next.set.repsTop && // Check high range
        prev.set.setIndex === next.set.setIndex &&
        prev.isRangeMode === next.isRangeMode && // Check mode
        prev.targetReps === next.targetReps && // Check target
        prev.onToggle === next.onToggle &&
        prev.onWeightChange === next.onWeightChange &&
        prev.onRepsChange === next.onRepsChange &&
        prev.onRpeChange === next.onRpeChange &&
        prev.onRepsTopChange === next.onRepsTopChange &&
        prev.type === next.type &&
        prev.onRemove === next.onRemove &&
        prev.onTypePress === next.onTypePress &&
        prev.isExpanded === next.isExpanded &&
        prev.isBeingEdited === next.isBeingEdited &&
        prev.onNextField === next.onNextField;
});
// Stable empty array for selector fallback - MUST be outside component
const EMPTY_LOGS: any[] = [];
const EMPTY_COMPLETED: Record<string, boolean> = {};

const WorkoutExerciseCardComponent: React.FC<WorkoutExerciseCardProps> = ({
    exercise, isExpanded, onToggleExpand, getLastSessionSet, onReplace, drag, isActive, onComplete
}) => {
    const { t } = useTranslation();
    const { openKeyboard } = useKeyboard();

    const [hasBeenExpanded, setHasBeenExpanded] = useState(isExpanded);
    const [showTypePicker, setShowTypePicker] = useState(false);
    const [selectedSetForType, setSelectedSetForType] = useState<number | null>(null);

    // REPS MODE STATE - Persisted in Store
    const isRangeMode = useWorkoutStore(s => s.activeWorkout?.exerciseStates?.[exercise.id]?.isRangeMode || false);
    const toggleExerciseRangeMode = useWorkoutStore(s => s.toggleExerciseRangeMode);

    useEffect(() => {
        if (isExpanded && !hasBeenExpanded) {
            setHasBeenExpanded(true);
        }
    }, [isExpanded]);

    const shouldRenderContent = isExpanded || hasBeenExpanded;

    // Actions
    const addSet = useWorkoutStore(s => s.addSet);
    const logSet = useWorkoutStore(s => s.logSet);
    const updateSetType = useWorkoutStore(s => s.updateSetType);
    const toggleSetComplete = useWorkoutStore(s => s.toggleSetComplete);
    const removeSet = useWorkoutStore(s => s.removeSet);

    // Data Selectors
    const logs = useWorkoutStore(s => s.activeWorkout?.logs?.[exercise.id] || EMPTY_LOGS);
    const completedSets = useWorkoutStore(s => s.activeWorkout?.completedSets || EMPTY_COMPLETED);
    const rpeEnabled = useWorkoutStore(s => s.activeWorkout?.rpeEnabled);

    // Derived State
    const doneCount = React.useMemo(() => {
        if (!logs.length) return 0;
        return logs.filter(set => completedSets[`${exercise.id}-${set.setIndex}`]).length;
    }, [logs, completedSets, exercise.id]);

    const isAllCompleted = logs.length > 0 && doneCount === logs.length;

    // Handlers
    const handleAddSet = useCallback(() => {
        addSet(exercise.id);
    }, [addSet, exercise.id]);

    const toggleRangeMode = useCallback(() => {
        MensHaptics.selection(); // Nice click feedback
        toggleExerciseRangeMode(exercise.id);
    }, [toggleExerciseRangeMode, exercise.id]);

    const handleTypeSelect = (type: SetType) => {
        if (selectedSetForType !== null) {
            updateSetType(exercise.id, selectedSetForType, type);
        }
        setShowTypePicker(false);
    };

    // --- FLUID BEAST 4.0: PRECISE CALCULATED HEIGHT ANIMATION ---
    const CONTENT_HEADER_H = 40; // Sets header
    const ROW_HEIGHT = 62; // 54 height + 8 margin
    const FOOTER_HEIGHT = 60; // Add button + padding
    const PADDING_V = 20;

    const calculatedHeight = React.useMemo(() => {
        return PADDING_V + CONTENT_HEADER_H + (logs.length * ROW_HEIGHT) + FOOTER_HEIGHT;
    }, [logs.length]);

    const heightProgress = useSharedValue(isExpanded ? 1 : 0);

    React.useEffect(() => {
        requestAnimationFrame(() => {
            heightProgress.value = withTiming(isExpanded ? 1 : 0, {
                duration: 250,
                easing: Easing.out(Easing.quad)
            });
        });
    }, [isExpanded]);

    const containerStyle = useAnimatedStyle(() => {
        const isOpen = heightProgress.value > 0.05;

        let targetBg = COLORS.background;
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

    const contentStyle = useAnimatedStyle(() => {
        return {
            height: heightProgress.value * calculatedHeight,
        };
    });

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
                                onLongPress={(e) => { e.stopPropagation(); }}
                                style={styles.actionBtn}
                            >
                                <ArrowLeftRight size={18} color={COLORS.textSecondary} />
                            </TouchableOpacity>
                            {exercise.notes && (
                                <TouchableOpacity
                                    onPress={(e) => { e.stopPropagation(); showToast.info(exercise.notes || ""); }}
                                    onLongPress={(e) => { e.stopPropagation(); }}
                                    style={styles.actionBtn}
                                >
                                    <Info size={18} color={COLORS.primary} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </Animated.View>
                </TouchableOpacity>
            </View>

            <Animated.View style={[styles.contentWrapper, contentStyle]}>
                {shouldRenderContent && (
                    <View style={styles.contentContainer}>
                        <View style={styles.setsHeader}>
                            <Text style={[styles.colHeader, { width: 40 }]}>{t('train.set')}</Text>
                            <Text style={[styles.colHeader, { flex: 1 }]}>{t('train.prev')}</Text>
                            <Text style={[styles.colHeader, { flex: 1 }]}>{t('train.kg')}</Text>

                            <TouchableOpacity
                                style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}
                                onPress={toggleRangeMode}
                                activeOpacity={0.6}
                            >
                                <Text style={[styles.colHeader, { textAlign: 'center' }]}>
                                    {isRangeMode ? "RANGO" : t('train.reps')}
                                </Text>
                                <ArrowLeftRight size={10} color={COLORS.textTertiary} />
                            </TouchableOpacity>

                            <View style={{ width: 40 }} />
                        </View>

                        {(() => {
                            let normalSetCounter = 0;
                            return logs.map((set, index) => {
                                const isSetCompleted = !!completedSets[`${exercise.id}-${set.setIndex}`];
                                const targetSet = exercise.sets.find(s => s.setIndex === set.setIndex);
                                const currentType = set.type || targetSet?.type || 'normal';

                                let visualIndex = 0;
                                if (currentType === 'normal') {
                                    normalSetCounter++;
                                    visualIndex = normalSetCounter;
                                } else if (currentType === 'left' || currentType === 'right') {
                                    visualIndex = 0;
                                }

                                return (
                                    <View
                                        key={`${exercise.exerciseId}-${set.setIndex}`}
                                        style={{ marginVertical: 4 }}
                                    >
                                        <SetRow
                                            set={set}
                                            index={visualIndex - 1}
                                            isCompleted={isSetCompleted}
                                            isRangeMode={isRangeMode}
                                            targetReps={targetSet?.targetReps}
                                            targetWeight={targetSet?.targetWeight}
                                            type={currentType}
                                            lastSet={getLastSessionSet(exercise.id, set.setIndex)}
                                            onWeightChange={(val) => logSet(exercise.id, set.setIndex, "weight", val)}
                                            onRepsChange={(val) => logSet(exercise.id, set.setIndex, "reps", val)}
                                            onRpeChange={(val) => logSet(exercise.id, set.setIndex, "rpe", val)}
                                            onRepsTopChange={(val) => logSet(exercise.id, set.setIndex, "repsTop", val)}
                                            onToggle={() => {
                                                toggleSetComplete(exercise.id, set.setIndex);
                                            }}
                                            onRemove={() => {
                                                MensHaptics.medium();
                                                removeSet(exercise.id, set.setIndex);
                                            }}
                                            onTypePress={() => {
                                                setSelectedSetForType(set.setIndex);
                                                setShowTypePicker(true);
                                            }}
                                            isExpanded={isExpanded}
                                            isBeingEdited={showTypePicker && selectedSetForType === set.setIndex}
                                            onNextField={() => {
                                                // Trigger reps field for the same set index
                                                const repsId = `r1-${set.setIndex}`;
                                                const repsVal = set.reps > 0 ? set.reps.toString() : "";

                                                // We use the context's openKeyboard
                                                openKeyboard(repsId, repsVal, 'reps', (v: string, r: number | null) => {
                                                    logSet(exercise.id, set.setIndex, "reps", parseFloat(v) || 0);
                                                    logSet(exercise.id, set.setIndex, "rpe", r);
                                                });
                                            }}
                                        />
                                    </View>
                                );
                            });
                        })()}

                        <TouchableOpacity
                            style={styles.addSetButton}
                            onPress={handleAddSet}
                            activeOpacity={0.7}
                        >
                            <Plus size={16} color={COLORS.primary} />
                            <Text style={styles.addSetText}>{t('train.add_set')}</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </Animated.View>

            <SetTypePicker
                visible={showTypePicker}
                currentType={selectedSetForType !== null ? logs.find(s => s.setIndex === selectedSetForType)?.type || 'normal' : 'normal'}
                onSelect={handleTypeSelect}
                onCancel={() => setShowTypePicker(false)}
            />
        </Animated.View>
    );
};

const arePropsEqual = (prev: WorkoutExerciseCardProps, next: WorkoutExerciseCardProps) => {
    if (prev.isExpanded !== next.isExpanded) return false;
    if (prev.isActive !== next.isActive) return false;
    if (prev.exercise.id !== next.exercise.id) return false;
    return true;
};

export const WorkoutExerciseCard = memo(WorkoutExerciseCardComponent, arePropsEqual);

const styles = StyleSheet.create({
    containerBase: {
        width: '100%',
        overflow: 'hidden',
        borderRadius: 24,
        backgroundColor: 'transparent',
        marginBottom: 6,
        borderWidth: 0,
        borderColor: 'transparent',
        elevation: 0,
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
        borderRadius: 27,
        marginLeft: 8,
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
        gap: 6,
        paddingHorizontal: 8,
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
    input: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 6, paddingVertical: 8, color: COLORS.textPrimary, textAlign: "center", fontSize: 16, fontWeight: "600", height: 38, justifyContent: 'center' },
    inputCompleted: { backgroundColor: 'transparent' },
    inputCompletedText: { color: COLORS.textSecondary, fontSize: 16, fontWeight: "600", textAlign: 'center' },
    checkButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
    checkButtonActive: { backgroundColor: COLORS.success, borderColor: COLORS.success },
    addSetButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 44, gap: 8, marginTop: 16, borderRadius: 8, backgroundColor: COLORS.surface + '40' },
    addSetText: { color: COLORS.primary, fontWeight: "600", fontSize: 14 },
    rpeBadgeSmall: {
        marginLeft: 1,
        marginBottom: 6, // Refined for better superscript alignment
    },
    rpeBadgeTextSmall: {
        fontSize: 9, // Slightly smaller for better exponent look
        fontWeight: "800",
        color: COLORS.textTertiary,
    },
});
