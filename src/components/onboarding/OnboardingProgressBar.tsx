import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming
} from 'react-native-reanimated';
import { COLORS } from '../../theme/theme';

interface OnboardingProgressBarProps {
    currentStep: number;
    totalSteps: number;
}

export const OnboardingProgressBar: React.FC<OnboardingProgressBarProps> = ({
    currentStep,
    totalSteps
}) => {
    const progress = useSharedValue(0);

    useEffect(() => {
        const targetProgress = (currentStep / totalSteps) * 100;
        progress.value = withTiming(targetProgress, {
            duration: 600,
            easing: Easing.bezier(0.33, 1, 0.68, 1), // Custom Apple-like easing
        });
    }, [currentStep, totalSteps]);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            width: `${progress.value}%`,
        };
    });

    return (
        <View style={styles.container}>
            <View style={styles.track}>
                <Animated.View style={[styles.fill, animatedStyle]} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        paddingHorizontal: 24,
        paddingTop: 8,
        paddingBottom: 4,
    },
    track: {
        height: 6,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 3,
        overflow: 'hidden',
    },
    fill: {
        height: '100%',
        backgroundColor: COLORS.primary,
        borderRadius: 3,
        // Optional: Adding a subtle glow effect
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 5,
    },
});
