import { Plus, Trash2 } from "lucide-react-native";
import React, { memo, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
    Animated,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import DraggableFlatList, { RenderItemParams, ScaleDecorator } from "react-native-draggable-flatlist";
import { Swipeable } from "react-native-gesture-handler";
import Reanimated, { FadeInUp } from "react-native-reanimated";
import { COLORS } from "../../theme/theme";
import { WorkoutExerciseCard } from "../specific/WorkoutExerciseCard";


import { RoutineExercise } from "../../types/routine";

interface TrainingSessionListProps {
    exercises: RoutineExercise[];
    expandedExerciseId: string | null;
    isEditMode: boolean; // Kept for prop compatibility though mostly unused now
    flatListRef: any;
    onToggleExpand: (id: string) => void;
    onReplace: (exerciseId: string) => void;
    onRemoveExercise: (exerciseId: string) => void;
    onReorder: (ids: string[]) => void;
    getLastSessionSet: (exerciseId: string, setIndex: number) => { weight: number; reps: number } | null;
    onShowAddExercise: () => void;
    onExerciseComplete?: (exerciseId: string) => void;
    shouldAnimateEntry?: boolean;
}

const TrainingSessionList: React.FC<TrainingSessionListProps> = ({
    exercises,
    expandedExerciseId,
    isEditMode,
    flatListRef,
    onToggleExpand,
    onReplace,
    onRemoveExercise,
    onReorder,
    getLastSessionSet,
    onShowAddExercise,
    onExerciseComplete,
    shouldAnimateEntry = true
}) => {
    const { t } = useTranslation();

    // Memoize extra data to prevent FlatList from re-rendering everything constantly
    const extraData = useMemo(() => ({
        expandedExerciseId,
        isEditMode
    }), [expandedExerciseId, isEditMode]);

    // --- FLUID BEAST 5.0: UNIFIED DRAGGABLE LIST ---
    const renderRightActions = useCallback((progress: any, dragX: any, item: RoutineExercise) => {
        const scale = progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0.5, 1.2], // Start small, grow slightly larger than normal
            extrapolate: 'clamp',
        });

        const opacity = progress.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0, 0.5, 1],
            extrapolate: 'clamp',
        });

        return (
            <View style={styles.deleteActionContainer}>
                <Animated.View style={[styles.deleteActionInner, { opacity, transform: [{ scale }] }]}>
                    <Trash2 size={24} color="white" />
                </Animated.View>
            </View>
        );
    }, []);

    const renderDraggableItem = useCallback(({ item, drag, isActive, getIndex }: RenderItemParams<any>) => {
        const content = (
            <Swipeable
                renderRightActions={(p, d) => renderRightActions(p, d, item)}
                rightThreshold={60}
                overshootFriction={8}
                onSwipeableOpen={(direction) => {
                    if (direction === 'right') {
                        onRemoveExercise(item.id);
                    }
                }}
                enabled={expandedExerciseId !== item.id}
            >
                <WorkoutExerciseCard
                    exercise={item}
                    isExpanded={expandedExerciseId === item.id}
                    onToggleExpand={onToggleExpand}
                    getLastSessionSet={getLastSessionSet}
                    onReplace={onReplace}
                    onComplete={onExerciseComplete}
                    // DRAG PROPS
                    drag={drag}
                    isActive={isActive}
                />
            </Swipeable>
        );

        if (!shouldAnimateEntry) {
            return (
                <ScaleDecorator activeScale={1.03}>
                    <View style={{ marginBottom: 4, opacity: isActive ? 0.8 : 1 }}>
                        {content}
                    </View>
                </ScaleDecorator>
            );
        }

        return (
            <ScaleDecorator activeScale={1.03}>
                <Reanimated.View
                    entering={FadeInUp.delay(getIndex()! * 50).duration(300)}
                    style={{ marginBottom: 4 }}
                >
                    <Reanimated.View style={{ opacity: isActive ? 0.8 : 1 }}>
                        {content}
                    </Reanimated.View>
                </Reanimated.View>
            </ScaleDecorator>
        );
    }, [expandedExerciseId, onToggleExpand, getLastSessionSet, onReplace, onExerciseComplete, onRemoveExercise, renderRightActions, shouldAnimateEntry]);

    const FooterComponent = useMemo(() => (
        <TouchableOpacity
            style={styles.addExerciseButton}
            onPress={onShowAddExercise}
            activeOpacity={0.7}
        >
            <Plus size={20} color={COLORS.primary} />
            <Text style={styles.addExerciseButtonText}>{t('train.add_exercise')}</Text>
        </TouchableOpacity>
    ), [onShowAddExercise, t]);

    return (
        <View style={{ flex: 1 }}>
            <DraggableFlatList
                data={exercises}
                ref={flatListRef}
                keyExtractor={(item) => item.id}
                onDragEnd={({ data }) => {
                    // Defer UI update slightly to allow drop animation to finish butter-smoothly
                    requestAnimationFrame(() => {
                        onReorder(data.map(e => e.id));
                    });
                }}
                renderItem={renderDraggableItem}
                contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 180, paddingTop: 4 }}
                showsVerticalScrollIndicator={false}
                keyboardDismissMode="interactive"
                keyboardShouldPersistTaps="handled"
                ListFooterComponent={FooterComponent}
                // PERFORMANCE TUNING (Tesla Standard - Aggressive)
                windowSize={3} // Smaller window = less memory, slightly more computation on fast scroll
                initialNumToRender={2}
                maxToRenderPerBatch={2}
                updateCellsBatchingPeriod={100}
                removeClippedSubviews={true} // Unmount offscreen views. Might cause white flash on insane scroll, but great for FPS.
                activationDistance={20} // Prevent accidental drags while scrolling
            />
        </View>
    );
};

export default memo(TrainingSessionList);

const styles = StyleSheet.create({
    deleteActionContainer: {
        backgroundColor: COLORS.error,
        justifyContent: 'center',
        alignItems: 'flex-end',
        flex: 1,
        borderRadius: 24, // Match Card Radius
        marginBottom: 6,  // Match Card Margin
    },
    deleteActionInner: {
        paddingRight: 24,
        justifyContent: 'center',
        height: '100%'
    },
    addExerciseButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderWidth: 2, borderColor: COLORS.primary, borderStyle: 'dashed', borderRadius: 999, marginVertical: 16, gap: 8, backgroundColor: COLORS.surface },
    addExerciseButtonText: { color: COLORS.primary, fontSize: 16, fontWeight: '600' }
});
