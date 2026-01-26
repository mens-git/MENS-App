
import { BlurView } from 'expo-blur';
import { AlertTriangle, Check, Info, X } from 'lucide-react-native';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withTiming
} from 'react-native-reanimated';
import { BaseToastProps, ToastConfig } from 'react-native-toast-message';
import { TYPOGRAPHY } from '../../theme/theme';

/*
  "Liquid Glass" Toast (Robust Dynamic Island)
  - Layout: Auto-height based on text content.
  - Animation: Explicit state transition ensures visibility on every mount.
  - Unique Key: Relies on `props.uuid` passed from helper to ensure fresh mount.
*/

const EXPANDED_WIDTH = 340;
const COLLAPSED_SIZE = 58;

// Smooth Apple-style Easing
const APPLE_EASE = Easing.bezier(0.25, 0.1, 0.25, 1);

interface LiquidGlassToastProps extends BaseToastProps {
    type: 'success' | 'error' | 'info' | 'warning';
    accentColor: string;
    icon: React.ReactNode;
}

const LiquidGlassToast: React.FC<LiquidGlassToastProps> = ({ text1, text2, accentColor, icon }) => {
    // Shared Values for rigorous control
    const width = useSharedValue(COLLAPSED_SIZE);
    const containerOpacity = useSharedValue(0);
    const textOpacity = useSharedValue(0);

    useEffect(() => {
        // 1. Initial State (Instant Set)
        width.value = COLLAPSED_SIZE;
        containerOpacity.value = 0;
        textOpacity.value = 0;

        // 2. Pop In (Circle)
        containerOpacity.value = withTiming(1, { duration: 200 });

        // 3. Expand Width
        width.value = withDelay(150, withTiming(EXPANDED_WIDTH, {
            duration: 500,
            easing: APPLE_EASE,
        }));

        // 4. Reveal Text (slightly before expansion finishes)
        textOpacity.value = withDelay(400, withTiming(1, { duration: 300 }));
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        width: width.value,
        opacity: containerOpacity.value,
    }));

    const textStyle = useAnimatedStyle(() => ({
        opacity: textOpacity.value,
    }));

    return (
        <Animated.View
            style={[
                styles.shadowContainer,
                { shadowColor: accentColor },
                animatedStyle
            ]}
        >
            <BlurView
                intensity={Platform.OS === 'ios' ? 40 : 100}
                tint="dark"
                style={styles.blurContainer}
            >
                <View style={styles.surface}>
                    {/* Icon Anchor */}
                    <View style={[styles.iconBubble, { backgroundColor: `${accentColor}25` }]}>
                        {icon}
                    </View>

                    {/* Text Area */}
                    <Animated.View style={[styles.textContainer, textStyle]}>
                        {text1 && <Text style={styles.title}>{text1}</Text>}
                        {text2 && <Text style={styles.message}>{text2}</Text>}
                    </Animated.View>
                </View>
            </BlurView>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    shadowContainer: {
        alignSelf: 'center',
        marginTop: 10,
        minHeight: 58, // Never smaller than circle
        // Height is auto to hug content
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 24,
        elevation: 10,
        borderRadius: 29,
        // Remove overflow hidden to let shadow glow outside?
        // Wait, if overflow is hidden, shadow might be clipped if it's considered "content" in some views,
        // but for iOS shadow is outside the frame.
        // Actually, if I have overflow: hidden on the container, the BlurView inside is clipped (good for border radius),
        // but the shadow is on the container itself.
        // If container has overflow: hidden, shadow is CUT OFF on iOS. 
        // I must remove overflow: 'hidden' from shadowContainer and put it on blurContainer 
        // to ensure circle shape AND shadow visibility.
        // The original code had overflow: 'hidden'. This kills the shadow on iOS if the shadow is outside.
        // Let's remove overflow: 'hidden' here.
    },
    blurContainer: {
        flex: 1,
        borderRadius: 29,
        borderWidth: 1.5, // Slightly thicker for "Glass" edge
        borderColor: 'rgba(255,255,255,0.08)',
        overflow: 'hidden', // Moved here for corner clipping
    },
    surface: {
        flex: 1,
        flexDirection: 'row',
        paddingHorizontal: 10,
        paddingVertical: 10,
        backgroundColor: 'rgba(20, 20, 20, 0.40)',
        alignItems: 'center',
    },
    iconBubble: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'flex-start', // Keeps icon at top for multiline
    },
    textContainer: {
        flex: 1,
        justifyContent: 'center',
        paddingLeft: 12,
        paddingRight: 8,
    },
    title: {
        ...TYPOGRAPHY.body,
        fontSize: 15,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 2,
        flexWrap: 'wrap',
    },
    message: {
        ...TYPOGRAPHY.body,
        fontSize: 13,
        color: 'rgba(255, 255, 255, 0.75)',
        lineHeight: 18,
        flexWrap: 'wrap',
    },
});

/* -------------------------------------------------------------------------- */
/*                                CONFIG                                      */
/* -------------------------------------------------------------------------- */

const COLOR_SUCCESS = '#34C759';
const COLOR_ERROR = '#FF3B30';
const COLOR_INFO = '#0A84FF';
const COLOR_WARNING = '#FF9F0A';

export const toastConfig: ToastConfig = {
    success: (props: BaseToastProps) => (
        <LiquidGlassToast
            {...props}
            type="success"
            accentColor={COLOR_SUCCESS}
            icon={<Check size={18} color={COLOR_SUCCESS} strokeWidth={3} />}
        />
    ),
    error: (props: BaseToastProps) => (
        <LiquidGlassToast
            {...props}
            type="error"
            accentColor={COLOR_ERROR}
            icon={<X size={18} color={COLOR_ERROR} strokeWidth={3} />}
        />
    ),
    info: (props: BaseToastProps) => (
        <LiquidGlassToast
            {...props}
            type="info"
            accentColor={COLOR_INFO}
            icon={<Info size={18} color={COLOR_INFO} strokeWidth={3} />}
        />
    ),
    warning: (props: BaseToastProps) => (
        <LiquidGlassToast
            {...props}
            type="warning"
            accentColor={COLOR_WARNING}
            icon={<AlertTriangle size={18} color={COLOR_WARNING} strokeWidth={3} />}
        />
    )
};
