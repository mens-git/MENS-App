import { Dumbbell } from "lucide-react-native";
import React, { memo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../theme/theme";
import { RoutineExercise } from "../../types/routine";
import { translateIfKey } from "../../utils/translationHelpers";

interface SimpleExerciseListProps {
    exercises: RoutineExercise[];
}

// Ultra-lightweight component for instant rendering during navigation transitions
const SimpleExerciseCard = memo(({ exercise }: { exercise: RoutineExercise }) => (
    <View style={styles.cardContainer}>
        <View style={styles.cardHeaderInternal}>
            <View style={styles.iconContainer}>
                {/* Match WorkoutExerciseCard icon exactly */}
                <Dumbbell size={20} color={COLORS.textSecondary} />
            </View>
            <View style={styles.textContainer}>
                <Text style={styles.title} numberOfLines={1}>{translateIfKey(exercise.name)}</Text>
                <Text style={styles.subtitle}>{exercise.sets.length} Sets</Text>
            </View>
        </View>
    </View>
));

export const SimpleExerciseList = memo(({ exercises }: SimpleExerciseListProps) => {
    return (
        <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 180, paddingTop: 4 }}
            showsVerticalScrollIndicator={false}
            scrollEnabled={false} // Disable scrolling during transition for absolute stability
        >
            {exercises.map(ex => (
                <SimpleExerciseCard key={ex.id} exercise={ex} />
            ))}
        </ScrollView>
    );
});

const styles = StyleSheet.create({
    cardContainer: {
        backgroundColor: COLORS.background, // Match default collapsed state
        marginBottom: 6,
        borderRadius: 24,
        overflow: 'hidden',
    },
    // Simulating the internal structure of WorkoutExerciseCard
    cardHeaderInternal: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24, // Match headerRow padding
        height: 64 + 8, // Height (64) + Vertical Padding (4*2) approximately from headerRow
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 8,
        backgroundColor: COLORS.surface,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    textContainer: {
        flex: 1,
    },
    title: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginBottom: 2,
    },
    subtitle: {
        fontSize: 12,
        color: COLORS.textSecondary,
    },
});
