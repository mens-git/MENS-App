import { ArrowLeftRight, Clock, Dumbbell, Info, Plus, Trash2, X } from "lucide-react-native";
import React, { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { COLORS } from "../../theme/theme";
import { createEmptySet, PredefinedSet, RoutineExercise, SetType } from "../../types/routine";
import { MensHaptics } from "../../utils/haptics";
import { translateIfKey } from "../../utils/translationHelpers";
import { RestTimePicker } from "./RestTimePicker";
import { SetTypePicker } from "./SetTypePicker";

interface ExerciseRowProps {
    index: number;
    exercise: RoutineExercise;
    onUpdate: (index: number, exercise: RoutineExercise) => void;
    onDelete: (index: number) => void;
    isExpanded: boolean;
    onToggleExpand: (id: string) => void;
}

const ExerciseRowComponent: React.FC<ExerciseRowProps> = ({
    index,
    exercise,
    onUpdate,
    onDelete,
    isExpanded,
    onToggleExpand,
}) => {
    const { t } = useTranslation();
    const [showNotes, setShowNotes] = useState(!!exercise.notes);
    const [showRestPicker, setShowRestPicker] = useState(false);
    const [showTypePicker, setShowTypePicker] = useState(false);
    const [selectedSetIndexForType, setSelectedSetIndexForType] = useState<number | null>(null);

    // Initialize range mode if any set has a hyphen
    const [isRangeMode, setIsRangeMode] = useState(() => exercise.sets.some(s => s.targetReps?.toString().includes('-')));

    const handleFieldChange = (field: keyof RoutineExercise, value: any) => {
        onUpdate(index, { ...exercise, [field]: value });
    };

    const handleSetChange = (setIndex: number, field: keyof PredefinedSet, value: any) => {
        const updatedSets = exercise.sets.map((set) =>
            set.setIndex === setIndex ? { ...set, [field]: value } : set
        );
        onUpdate(index, { ...exercise, sets: updatedSets });
    };

    const handleSetTypeConfirm = (type: SetType) => {
        if (selectedSetIndexForType !== null) {
            handleSetChange(selectedSetIndexForType, "type", type);
        }
    };

    const handleAddSet = () => {
        const newSet = createEmptySet(exercise.sets.length);
        // Smarter Inherit: Look backwards for ANY valid value
        if (exercise.sets.length > 0) {
            const setsReversed = [...exercise.sets].reverse();
            const lastWeightSet = setsReversed.find(s => s.targetWeight !== undefined);
            const lastRepsSet = setsReversed.find(s => s.targetReps);

            if (lastWeightSet) newSet.targetWeight = lastWeightSet.targetWeight;
            if (lastRepsSet) newSet.targetReps = lastRepsSet.targetReps;
        }
        onUpdate(index, { ...exercise, sets: [...exercise.sets, newSet] });
    };

    const handleRemoveSet = (setIndex: number) => {
        if (exercise.sets.length <= 1) return; // Keep at least one set
        const updatedSets = exercise.sets
            .filter((set) => set.setIndex !== setIndex)
            .map((set, index) => ({ ...set, setIndex: index })); // Reindex
        onUpdate(index, { ...exercise, sets: updatedSets });
    };

    const formatRestTime = (seconds: number) => {
        const min = Math.floor(seconds / 60);
        const sec = seconds % 60;
        return `${min}:${sec.toString().padStart(2, "0")}`;
    };

    return (
        <View style={styles.container}>
            {/* Header - MATCHING WORKOUT CARD */}
            <TouchableOpacity
                style={styles.header}
                onPress={() => onToggleExpand(exercise.id)}
                activeOpacity={0.7}
            >
                <View style={styles.headerLeft}>
                    <View style={styles.iconBox}>
                        <Dumbbell size={20} color={COLORS.textSecondary} />
                    </View>
                    <View style={styles.headerInfo}>
                        <Text style={styles.title} numberOfLines={1}>
                            {translateIfKey(exercise.name, t) || t('exercise_row.name_placeholder')}
                        </Text>
                        {!isExpanded && (
                            <Text style={styles.subtitle}>
                                {exercise.sets.length} {t('train.set')}
                            </Text>
                        )}
                    </View>
                </View>
                <TouchableOpacity
                    onPress={(e) => {
                        e.stopPropagation();
                        onDelete(index);
                    }}
                    style={styles.actionBtn}
                >
                    <Trash2 color={COLORS.error} size={18} />
                </TouchableOpacity>
            </TouchableOpacity>

            {/* Expandable Content */}
            {isExpanded && (
                <View style={styles.content}>
                    {/* Exercise Name Input (Only for custom exercises without ID) */}
                    {!exercise.exerciseId && !exercise.name && (
                        <TextInput
                            style={styles.nameInput}
                            placeholder={t('exercise_row.name_placeholder')}
                            placeholderTextColor={COLORS.textTertiary}
                            value={exercise.name}
                            onChangeText={(text) => handleFieldChange("name", text)}
                        />
                    )}

                    {/* Controls Row: Rest & Notes */}
                    <View style={styles.controlsRow}>
                        <TouchableOpacity style={styles.controlPill} onPress={() => setShowRestPicker(true)}>
                            <Clock size={14} color={COLORS.textSecondary} />
                            <Text style={styles.controlText}>{formatRestTime(exercise.restSeconds)}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.controlPill, showNotes && styles.controlPillActive]}
                            onPress={() => setShowNotes(!showNotes)}
                        >
                            <Info size={14} color={showNotes ? COLORS.primary : COLORS.textSecondary} />
                            <Text style={[styles.controlText, showNotes && { color: COLORS.primary }]}>
                                {t('exercise_row.notes')}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Notes Input */}
                    {showNotes && (
                        <TextInput
                            style={styles.notesInput}
                            placeholder={t('exercise_row.notes_placeholder')}
                            placeholderTextColor={COLORS.textTertiary}
                            multiline
                            textAlignVertical="top" // Android fix
                            numberOfLines={3}
                            value={exercise.notes || ""}
                            onChangeText={(text) => handleFieldChange("notes", text)}
                        />
                    )}

                    {/* Sets Header */}
                    <View style={styles.setsHeader}>
                        <Text style={[styles.colHeader, { width: 40 }]}>{t('train.set')}</Text>
                        <Text style={[styles.colHeader, { flex: 1 }]}>{t('train.kg')}</Text>

                        {/* Interactive Reps Header */}
                        <TouchableOpacity
                            style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}
                            onPress={() => {
                                MensHaptics.selection();
                                setIsRangeMode(!isRangeMode);
                            }}
                            activeOpacity={0.6}
                        >
                            <Text style={styles.colHeader}>
                                {isRangeMode ? "RANGO" : t('train.reps')}
                            </Text>
                            <ArrowLeftRight size={10} color={COLORS.textTertiary} />
                        </TouchableOpacity>

                        {/* Smart Fill Button */}
                        {/* Spacer for alignment */}
                        <View style={{ width: 32 }} />
                    </View>

                    {/* Sets Rows - SWIPEABLE */}
                    {exercise.sets.map((set, setIndex) => {
                        // Parse range values safely
                        const repsString = set.targetReps ? String(set.targetReps) : "";
                        const isHyphenated = repsString.includes('-');
                        let minVal = repsString;
                        let maxVal = "";

                        if (isHyphenated) {
                            const parts = repsString.split('-');
                            minVal = parts[0];
                            maxVal = parts[1] || "";
                        }

                        // Helper to update range
                        const updateRange = (newMin: string, newMax: string) => {
                            // If both empty, undefined
                            if (!newMin && !newMax) {
                                handleSetChange(set.setIndex, "targetReps", undefined);
                                return;
                            }
                            // Store as "min-max"
                            handleSetChange(set.setIndex, "targetReps", `${newMin}-${newMax}`);
                        };

                        // Render Right Action (Delete)
                        const renderRightActions = (_progress: any, _dragX: any) => {
                            // Simplified to avoid Reanimated/LayoutAnimation conflicts
                            return (
                                <View style={[styles.deleteActionContainer, { marginBottom: 4 }]} >
                                    <View style={styles.deleteActionContent}>
                                        <Trash2 size={20} color="white" />
                                    </View>
                                </View>
                            );
                        };

                        return (
                            <Swipeable
                                key={set.setIndex}
                                renderRightActions={renderRightActions}
                                overshootRight={false}
                                enableTrackpadTwoFingerGesture
                                rightThreshold={40}
                                onSwipeableOpen={(direction) => {
                                    if (direction === 'right') {
                                        MensHaptics.medium();
                                        handleRemoveSet(set.setIndex);
                                    }
                                }}
                                containerStyle={{ overflow: 'visible' }}
                                activeOffsetX={[-10, 10]} // Prevent inputs from stealing swipe
                            >
                                <View style={[
                                    styles.setRow,
                                    (showTypePicker && selectedSetIndexForType === set.setIndex) && {
                                        backgroundColor: 'rgba(41, 98, 255, 0.1)',
                                        borderColor: COLORS.primary,
                                        borderWidth: 1
                                    }
                                ]}>
                                    <TouchableOpacity
                                        style={[
                                            styles.setNumberContainer,
                                            set.type === 'warmup' && { backgroundColor: 'rgba(0, 176, 255, 0.1)', borderRadius: 8 },
                                            (set.type === 'left' || set.type === 'right') && { backgroundColor: 'rgba(255, 171, 0, 0.1)', borderRadius: 8 }
                                        ]}
                                        onPress={() => {
                                            setSelectedSetIndexForType(set.setIndex);
                                            setShowTypePicker(true);
                                        }}
                                    >
                                        <Text style={[
                                            styles.setNumber,
                                            set.type === 'warmup' && { color: COLORS.accent, fontWeight: '700' },
                                            (set.type === 'left' || set.type === 'right') && { color: COLORS.warning, fontWeight: '700' }
                                        ]}>
                                            {(() => {
                                                switch (set.type) {
                                                    case 'warmup': return 'C';
                                                    case 'left': return 'I';
                                                    case 'right': return 'D';
                                                    default: {
                                                        // We'll calculate normal count on the fly for simplicity in this loop
                                                        const previousNormalSets = exercise.sets.slice(0, setIndex).filter(s => s.type === 'normal' || !s.type).length;
                                                        return set.type === 'normal' || !set.type ? previousNormalSets + 1 : setIndex + 1;
                                                    }
                                                }
                                            })()}
                                        </Text>
                                    </TouchableOpacity>

                                    <TextInput
                                        style={styles.input}
                                        keyboardType="numeric"
                                        placeholder="—"
                                        placeholderTextColor={COLORS.textTertiary}
                                        value={set.targetWeight !== undefined ? set.targetWeight.toString() : ""}
                                        onChangeText={(val) =>
                                            handleSetChange(set.setIndex, "targetWeight", val ? parseFloat(val) : undefined)
                                        }
                                        selectTextOnFocus
                                    />

                                    {/* Dynamic Reps Input */}
                                    {isRangeMode ? (
                                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                                            <TextInput
                                                style={[styles.input, { paddingHorizontal: 0 }]}
                                                keyboardType="numeric"
                                                placeholder="Min"
                                                placeholderTextColor={COLORS.textTertiary}
                                                value={minVal}
                                                onChangeText={(val) => updateRange(val, maxVal)}
                                                selectTextOnFocus
                                            />
                                            <Text style={{ color: COLORS.textTertiary, fontSize: 16 }}>-</Text>
                                            <TextInput
                                                style={[styles.input, { paddingHorizontal: 0 }]}
                                                keyboardType="numeric"
                                                placeholder="Max"
                                                placeholderTextColor={COLORS.textTertiary}
                                                value={maxVal}
                                                onChangeText={(val) => updateRange(minVal, val)}
                                                selectTextOnFocus
                                            />
                                        </View>
                                    ) : (
                                        <TextInput
                                            style={styles.input}
                                            keyboardType="numeric" // Enforce numeric keyboard 
                                            placeholder="—"
                                            placeholderTextColor={COLORS.textTertiary}
                                            value={minVal}
                                            onChangeText={(val) =>
                                                handleSetChange(set.setIndex, "targetReps", val || undefined)
                                            }
                                            selectTextOnFocus
                                        />
                                    )}

                                    {/* Spacer to replace X button width */}
                                    {/* Delete Button */}
                                    <TouchableOpacity
                                        style={styles.removeButton}
                                        onPress={() => {
                                            MensHaptics.medium();
                                            handleRemoveSet(set.setIndex);
                                        }}
                                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                    >
                                        <X size={16} color="#fff" opacity={0.6} />
                                    </TouchableOpacity>
                                </View>
                            </Swipeable>
                        );
                    })}

                    {/* Add Set Button */}
                    <TouchableOpacity style={styles.addSetButton} onPress={handleAddSet}>
                        <Plus size={16} color={COLORS.primary} />
                        <Text style={styles.addSetText}>{t('train.add_set')}</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Rest Time Picker Modal */}
            <RestTimePicker
                visible={showRestPicker}
                initialSeconds={exercise.restSeconds}
                onConfirm={(seconds) => {
                    handleFieldChange("restSeconds", seconds);
                    setShowRestPicker(false);
                }}
                onCancel={() => setShowRestPicker(false)}
            />

            <SetTypePicker
                visible={showTypePicker}
                currentType={selectedSetIndexForType !== null ? exercise.sets.find(s => s.setIndex === selectedSetIndexForType)?.type || 'normal' : 'normal'}
                onSelect={handleSetTypeConfirm}
                onCancel={() => setShowTypePicker(false)}
            />
        </View>
    );
};

// Memoized
export const ExerciseRow = memo(ExerciseRowComponent);

const styles = StyleSheet.create({
    container: {
        backgroundColor: COLORS.card,
        borderRadius: 24, // Matching WorkoutCard
        borderWidth: 1, // Subtle border
        borderColor: COLORS.border,
        marginBottom: 12,
        overflow: "hidden",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        height: 64, // Matching WorkoutCard
        paddingHorizontal: 20,
    },
    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 8,
        backgroundColor: COLORS.surface,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    headerInfo: {
        flex: 1,
    },
    title: {
        fontSize: 16,
        fontWeight: "600",
        color: COLORS.textPrimary,
        marginBottom: 2,
    },
    subtitle: {
        fontSize: 12,
        color: COLORS.textSecondary,
    },
    actionBtn: {
        padding: 8,
        marginLeft: 4,
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    controlsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 16,
    },
    controlPill: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 16,
        gap: 6,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    controlPillActive: {
        borderColor: COLORS.primary,
        backgroundColor: 'rgba(52, 211, 153, 0.1)',
    },
    controlText: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    nameInput: {
        fontSize: 16,
        fontWeight: "600",
        color: COLORS.textPrimary,
        backgroundColor: COLORS.surface,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: 12,
        marginBottom: 16,
    },
    notesInput: {
        backgroundColor: COLORS.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: 12,
        fontSize: 14,
        color: COLORS.textPrimary,
        marginBottom: 16,
        minHeight: 60,
    },
    setsHeader: {
        flexDirection: "row",
        marginBottom: 8,
        alignItems: "center",
    },
    colHeader: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.textTertiary,
        textTransform: "uppercase",
        textAlign: "center",
    },
    setRow: {
        flexDirection: "row",
        alignItems: "center",
        height: 50,
        gap: 8,
        marginBottom: 4,
        backgroundColor: COLORS.background, // Alternating bg effect if needed, or just plain
        borderRadius: 12, // Slight rounding for row itself
        paddingHorizontal: 8,
    },
    setNumberContainer: {
        width: 40,
        alignItems: "center",
        justifyContent: "center",
    },
    setNumber: {
        fontSize: 14,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    input: {
        flex: 1,
        backgroundColor: "transparent",
        fontSize: 16,
        fontWeight: "600",
        color: COLORS.textPrimary,
        textAlign: "center",
        paddingVertical: 8,
        fontVariant: ["tabular-nums"],
    },
    removeButton: {
        width: 32,
        height: 32,
        alignItems: "center",
        justifyContent: "center",
    },
    addSetButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 12,
        marginTop: 8,
        backgroundColor: COLORS.surface,
        borderRadius: 12,
        borderStyle: "dashed",
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    addSetText: {
        color: COLORS.primary,
        fontWeight: "600",
        fontSize: 14,
        marginLeft: 8,
    },
    deleteActionContainer: {
        width: 80,
        height: '100%',
        backgroundColor: COLORS.error,
        justifyContent: 'center',
        alignItems: 'center',
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
    },
    deleteActionContent: {
        justifyContent: 'center',
        alignItems: 'center',
    },
});
