import { BlurView } from 'expo-blur';
import { Plus } from 'lucide-react-native';
import React, { memo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, {
    SharedValue,
    useAnimatedStyle,
    useDerivedValue,
    withSpring,
} from 'react-native-reanimated';
import { COLORS } from '../../theme/theme';
import { AnimatedTabIcon } from '../common/AnimatedTabIcon';

export interface MensFloatingTabBarProps {
    tabs: any[]; // Config array
    scrollPosition: SharedValue<number>;
    onTabPress: (index: number) => void;
    onActionPress: () => void; // For the center button
    currentIndex: number;
}

export const MensFloatingTabBar = memo<MensFloatingTabBarProps>(({
    tabs,
    scrollPosition,
    onTabPress,
    onActionPress,
    currentIndex
}) => {
    const [containerWidth, setContainerWidth] = useState(0);

    // We have 5 items in the grid, but the middle one is a spacer for the button
    const tabCount = 5;

    const onLayout = (event: LayoutChangeEvent) => {
        setContainerWidth(event.nativeEvent.layout.width);
    };

    // Create a smoothed version of the scroll position for the indicator
    const smoothedPosition = useDerivedValue(() => {
        return withSpring(scrollPosition.value, {
            damping: 25,
            stiffness: 200,
            mass: 0.8,
        });
    });

    // Calculate indicator position
    const indicatorStyle = useAnimatedStyle(() => {
        if (containerWidth === 0) return { opacity: 0 };

        let pagePos = smoothedPosition.value;
        let visualIndex;

        // Interpolation logic to skip the middle gap (index 1.5 to 2.5)
        if (pagePos <= 1) {
            visualIndex = pagePos;
        } else if (pagePos > 1 && pagePos <= 2) {
            // Accelerate through the gap
            visualIndex = ((pagePos - 1) * 2) + 1;
        } else {
            visualIndex = pagePos + 1;
        }

        const tabWidth = containerWidth / tabCount;
        const translateX = (visualIndex * tabWidth) + (tabWidth / 2) - 22;

        return {
            transform: [{ translateX }],
        };
    });

    return (
        <View style={styles.rootContainer} pointerEvents="box-none">

            {/* 1. LAYER ONE: The Bar Background & Tabs */}
            <View style={styles.barStructure}>
                <BlurView intensity={80} tint="dark" style={styles.blurContainer}>
                    <View style={styles.tabsRow} onLayout={onLayout}>
                        {/* Active Indicator (Inside Blur) */}
                        <Animated.View style={[styles.indicatorWrapper, indicatorStyle]}>
                            <View style={styles.indicator} />
                        </Animated.View>

                        {/* Tab 0: Home */}
                        <TabItem tab={tabs[0]} isFocused={currentIndex === 0} onPress={() => onTabPress(0)} />

                        {/* Tab 1: Stats */}
                        <TabItem tab={tabs[1]} isFocused={currentIndex === 1} onPress={() => onTabPress(1)} />

                        {/* Spacer for Center Button */}
                        <View style={styles.spacer} />

                        {/* Tab 3: Explore */}
                        <TabItem tab={tabs[2]} isFocused={currentIndex === 2} onPress={() => onTabPress(2)} />

                        {/* Tab 4: Profile */}
                        <TabItem tab={tabs[3]} isFocused={currentIndex === 3} onPress={() => onTabPress(3)} />
                    </View>
                </BlurView>
            </View>

            {/* 2. LAYER TWO: The "Buckle" Button (Floating on Top) */}
            <View style={styles.floatingButtonContainer} pointerEvents="box-none">
                <TouchableOpacity
                    style={styles.buckleButton}
                    onPress={onActionPress}
                    activeOpacity={0.7}
                >
                    {/* Optional: Inner Blur for consistency, or solid/semi-transparent */}
                    <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
                    <Plus color={COLORS.primary} size={32} strokeWidth={3} />
                </TouchableOpacity>
            </View>

        </View>
    );
});

const TabItem = ({ tab, isFocused, onPress }: any) => (
    <TouchableOpacity
        style={styles.tab}
        onPress={onPress}
        activeOpacity={0.7}
    >
        <AnimatedTabIcon
            icon={<tab.icon color={isFocused ? COLORS.primary : COLORS.textSecondary} size={24} />}
            focused={isFocused}
            color={isFocused ? COLORS.primary : COLORS.textSecondary}
        />
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    rootContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 100, // Area to contain the floating bar
        justifyContent: 'flex-end',
        paddingBottom: 25, // Bottom margin for the bar
        paddingHorizontal: 20,
    },
    barStructure: {
        height: 54, // Reduced height
        borderRadius: 27, // Half of 54 for perfect circle edges
        // Bar Shadows
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    },
    blurContainer: {
        flex: 1,
        borderRadius: 27,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        backgroundColor: 'rgba(12, 12, 14, 0.85)',
    },
    tabsRow: {
        flexDirection: 'row',
        flex: 1,
        alignItems: 'center',
    },
    tab: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 2,
        height: '100%',
    },
    spacer: {
        flex: 1, // Occupies the middle slot
    },
    // Indicator
    indicatorWrapper: {
        position: 'absolute',
        top: 5, // (54 - 44) / 2
        left: 0,
        height: 44,
        width: 44,
        zIndex: 1,
    },
    indicator: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: COLORS.primary + '20',
        borderWidth: 1,
        borderColor: COLORS.primary,
    },

    // Floating Buckle Logic
    floatingButtonContainer: {
        ...StyleSheet.absoluteFillObject, // Covers rootContainer
        justifyContent: 'flex-end', // Align bottom like bar
        alignItems: 'center', // Center horizontally
        paddingBottom: 25, // Match root paddingBottom to align with bar
    },
    buckleButton: {
        width: 60,
        height: 60,
        borderRadius: 20, // Squircle
        backgroundColor: COLORS.background,
        borderWidth: 2,
        borderColor: COLORS.primary,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        // Center vertically across the 54px bar (it will stick out 3px top and 3px bottom)
        transform: [{ translateY: 3 }], // Offset downwards to center (root has paddingBottom 25, we are at bottom)
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
        elevation: 10,
        zIndex: 999,
    },
});
