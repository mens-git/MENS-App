import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { COLORS } from "../../theme/theme";
import { MensHaptics } from "../../utils/haptics";

interface RpeSliderProps {
    value: number | null;
    onSelect: (value: number) => void;
    onValueChange?: (value: number) => void; // Added for real-time feedback
}

const SLIDER_WIDTH = 260;
const THUMB_SIZE = 34;
const TRACK_HEIGHT = 16;

export const RpeSlider: React.FC<RpeSliderProps> = ({ value, onSelect, onValueChange }) => {
    // Current RPE value (1-10) for internal state display during gesture
    const [displayRpe, setDisplayRpe] = React.useState(value || 8);
    const rpe = useSharedValue(value || 8);

    // Position of the thumb (0 to SLIDER_WIDTH - THUMB_SIZE)
    const position = useSharedValue(((rpe.value - 1) / 9) * (SLIDER_WIDTH - THUMB_SIZE));
    const startX = useSharedValue(0);

    // Sync if prop changes externally (e.g. from KeyboardContext)
    React.useEffect(() => {
        if (value !== null && value !== displayRpe) {
            rpe.value = value;
            setDisplayRpe(value);
            position.value = withSpring(((value - 1) / 9) * (SLIDER_WIDTH - THUMB_SIZE));
        }
    }, [value]);

    const handleValueChange = (newRpe: number) => {
        if (newRpe !== rpe.value) {
            MensHaptics.selection();
            rpe.value = newRpe;
            setDisplayRpe(newRpe);
            if (onValueChange) {
                onValueChange(newRpe);
            }
        }
    };

    const panGesture = Gesture.Pan()
        .onBegin(() => {
            startX.value = position.value;
        })
        .onUpdate((event) => {
            let nextPos = startX.value + event.translationX;
            nextPos = Math.max(0, Math.min(nextPos, SLIDER_WIDTH - THUMB_SIZE));
            position.value = nextPos;

            const rawRpe = 1 + (nextPos / (SLIDER_WIDTH - THUMB_SIZE)) * 9;
            const steppedRpe = Math.round(rawRpe);
            runOnJS(handleValueChange)(steppedRpe);
        })
        .onEnd(() => {
            const rawRpe = 1 + (position.value / (SLIDER_WIDTH - THUMB_SIZE)) * 9;
            const steppedRpe = Math.round(rawRpe);
            position.value = withSpring(((steppedRpe - 1) / 9) * (SLIDER_WIDTH - THUMB_SIZE));
            runOnJS(onSelect)(steppedRpe);
        });

    const animatedThumbStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: position.value }],
    }));

    return (
        <View style={styles.container}>
            <GestureDetector gesture={panGesture}>
                <View style={styles.sliderTrackWrapper}>
                    <LinearGradient
                        colors={['#475569', '#fbbf24', '#ef4444']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.gradientTrack}
                    />

                    <View style={styles.labelsContainer}>
                        <Text style={styles.limitLabel}>1</Text>
                        <Text style={styles.limitLabel}>5</Text>
                        <Text style={styles.limitLabel}>10</Text>
                    </View>

                    <Animated.View style={[styles.thumb, animatedThumbStyle]}>
                        <View style={styles.thumbInner}>
                            {/* Uses internal displayRpe for real-time slider feedback */}
                            <Text style={styles.thumbText}>{displayRpe}</Text>
                        </View>
                    </Animated.View>
                </View>
            </GestureDetector>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: SLIDER_WIDTH,
        height: 44,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sliderTrackWrapper: {
        width: SLIDER_WIDTH,
        height: TRACK_HEIGHT,
        borderRadius: TRACK_HEIGHT / 2,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        position: 'relative',
        justifyContent: 'center',
    },
    gradientTrack: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: TRACK_HEIGHT / 2,
        opacity: 0.8,
    },
    labelsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 8,
        position: 'absolute',
        width: '100%',
        bottom: -18,
    },
    limitLabel: {
        color: 'rgba(255, 255, 255, 0.4)',
        fontSize: 10,
        fontWeight: '800',
    },
    thumb: {
        position: 'absolute',
        width: THUMB_SIZE,
        height: THUMB_SIZE,
        borderRadius: THUMB_SIZE / 2,
        backgroundColor: '#fff',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 3,
        elevation: 4,
        justifyContent: 'center',
        alignItems: 'center',
        left: 0,
    },
    thumbInner: {
        width: THUMB_SIZE - 4,
        height: THUMB_SIZE - 4,
        borderRadius: (THUMB_SIZE - 4) / 2,
        backgroundColor: COLORS.card,
        justifyContent: 'center',
        alignItems: 'center',
    },
    thumbText: {
        color: COLORS.textPrimary,
        fontSize: 13,
        fontWeight: '900',
    },
});
