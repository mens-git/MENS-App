import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useCallback, useMemo, useRef } from 'react';
import {
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import Animated, {
    runOnJS,
    scrollTo,
    useAnimatedProps,
    useAnimatedRef,
    useAnimatedScrollHandler,
    useDerivedValue,
    useSharedValue
} from 'react-native-reanimated';
import { COLORS, FONT_FAMILY, TYPOGRAPHY } from '../../theme/theme';
import { MensHaptics } from '../../utils/haptics';

const TICK_SPACING = 20;
const BIG_TICK_INTERVAL = 10;
const TICK_WIDTH = 2;

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

interface RulerPickerProps {
    min: number;
    max: number;
    step?: number;
    initialValue: number;
    onValueChange: (value: number) => void;
    unit?: string;
}

const TickItem = React.memo(({ item }: { item: number }) => {
    const isMajor = item % BIG_TICK_INTERVAL === 0;
    return (
        <View style={[styles.tickContainer, { width: TICK_SPACING }]}>
            <View
                style={[
                    styles.tick,
                    isMajor ? styles.majorTick : styles.minorTick,
                    { backgroundColor: isMajor ? COLORS.primary : COLORS.textTertiary }
                ]}
            />
            {/* Overlay for better visibility/style if needed, kept for consistency */}
            <View
                style={[
                    styles.tick,
                    isMajor ? styles.majorTickOverlay : null,
                ]}
            />
            {isMajor && (
                <Text style={styles.tickLabel}>{item}</Text>
            )}
        </View>
    );
});

export const RulerPicker: React.FC<RulerPickerProps> = ({
    min,
    max,
    step = 1,
    initialValue,
    onValueChange,
    unit = '',
}) => {
    // Usamos el tipo correcto para la referencia animada
    const listRef = useAnimatedRef<Animated.FlatList<number>>();
    const scrollX = useSharedValue(0);
    const [layoutWidth, setLayoutWidth] = React.useState(0);
    const isScrolling = useSharedValue(false);

    // Create array of values
    const data = useMemo(() => {
        const items = [];
        for (let i = min; i <= max; i += step) {
            items.push(i);
        }
        return items;
    }, [min, max, step]);

    // Current value calculated on UI thread
    const currentValue = useDerivedValue(() => {
        const index = Math.round(scrollX.value / TICK_SPACING);
        const safeIndex = Math.max(0, Math.min(index, data.length - 1));
        const val = data[safeIndex] ?? min;
        return val;
    });

    // Notify JS thread
    const lastNotifiedValue = useRef(initialValue);

    // Sync ref when initialValue changes from outside (important for arrow sync)
    // Pero cuidado con loops. Solo actualizamos si difiere mucho para no interferir con el scroll.

    const notifyChange = (val: number) => {
        if (val !== lastNotifiedValue.current) {
            lastNotifiedValue.current = val;
            onValueChange(val);
            MensHaptics.selection();
        }
    };

    // --- ROBUST SNAPPING LOGIC ---
    const snapToOffset = (offsetX: number) => {
        'worklet';
        const snapPoint = Math.round(offsetX / TICK_SPACING) * TICK_SPACING;
        // Limit bounds
        const maxOffset = (data.length - 1) * TICK_SPACING;
        const clampedSnap = Math.max(0, Math.min(snapPoint, maxOffset));

        scrollTo(listRef, clampedSnap, 0, true);
    };

    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => {
            scrollX.value = event.contentOffset.x;
            const index = Math.round(event.contentOffset.x / TICK_SPACING);
            const safeIndex = Math.max(0, Math.min(index, data.length - 1));
            const val = data[safeIndex];
            if (val !== undefined) {
                runOnJS(notifyChange)(val);
            }
        },
        onBeginDrag: () => {
            isScrolling.value = true;
        },
        onEndDrag: (event) => {
            // If dragging stops with almost no velocity, snap immediately
            const velocityX = event.velocity?.x ?? 0;
            if (Math.abs(velocityX) < 20) {
                snapToOffset(event.contentOffset.x);
            }
        },
        onMomentumEnd: (event) => {
            // When momentum scrolling finishes, correct any sub-pixel misalignment
            isScrolling.value = false;
            snapToOffset(event.contentOffset.x);
        },
    });

    const animatedTextProps = useAnimatedProps(() => {
        return {
            text: `${currentValue.value}`,
        } as any;
    });

    const renderItem = useCallback(({ item }: { item: number }) => {
        return <TickItem item={item} />;
    }, []);

    const horizontalPadding = layoutWidth > 0 ? (layoutWidth - TICK_SPACING) / 2 : 0;

    // --- FINE ADJUSTMENT LOGIC ---
    const decrement = useCallback(() => {
        const currentVal = lastNotifiedValue.current;
        const nextVal = Math.max(min, currentVal - step);
        if (nextVal !== currentVal) {
            const index = (nextVal - min) / step;
            const newOffset = index * TICK_SPACING;
            // @ts-ignore
            listRef.current?.scrollToOffset({ offset: newOffset, animated: true });
            MensHaptics.light();
        }
    }, [min, step]);

    const increment = useCallback(() => {
        const currentVal = lastNotifiedValue.current;
        const nextVal = Math.min(max, currentVal + step);
        if (nextVal !== currentVal) {
            const index = (nextVal - min) / step;
            const newOffset = index * TICK_SPACING;
            // @ts-ignore
            listRef.current?.scrollToOffset({ offset: newOffset, animated: true });
            MensHaptics.light();
        }
    }, [max, min, step]);

    return (
        <View
            style={styles.container}
            onLayout={(e) => setLayoutWidth(e.nativeEvent.layout.width)}
        >
            <View style={styles.controlsRow}>
                <TouchableOpacity
                    onPress={decrement}
                    style={styles.arrowButton}
                    hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                >
                    <ChevronLeft size={24} color={COLORS.textTertiary} />
                </TouchableOpacity>

                <View style={styles.valueContainer}>
                    <AnimatedTextInput
                        underlineColorAndroid="transparent"
                        editable={false}
                        defaultValue={`${initialValue}`}
                        style={styles.valueText}
                        animatedProps={animatedTextProps}
                    />
                    <Text style={styles.unitText}>{unit}</Text>
                </View>

                <TouchableOpacity
                    onPress={increment}
                    style={styles.arrowButton}
                    hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                >
                    <ChevronRight size={24} color={COLORS.textTertiary} />
                </TouchableOpacity>
            </View>

            <View style={styles.rulerWrapper}>
                <View style={styles.indicatorOverlay} pointerEvents="none">
                    <View style={styles.centerIndicator} />
                </View>

                {layoutWidth > 0 && (
                    <Animated.FlatList
                        ref={listRef}
                        data={data}
                        renderItem={renderItem}
                        keyExtractor={(item) => item.toString()}
                        horizontal
                        showsHorizontalScrollIndicator={false}

                        // Disable heavy native snapping to allow Reanimated control
                        snapToInterval={TICK_SPACING}
                        decelerationRate={0.8} // Faster deceleration for snappier feel
                        disableIntervalMomentum={true} // Stop exactly at intervals

                        // Performance
                        removeClippedSubviews={true}
                        initialNumToRender={10}
                        maxToRenderPerBatch={5}
                        windowSize={5}

                        onScroll={scrollHandler}
                        scrollEventThrottle={1} // Max precision
                        contentContainerStyle={{
                            paddingHorizontal: horizontalPadding
                        }}
                        initialScrollIndex={data.indexOf(initialValue)}
                        getItemLayout={(_, index) => ({
                            length: TICK_SPACING,
                            offset: TICK_SPACING * index,
                            index,
                        })}
                        bounces={false}
                    />
                )}
            </View>
        </View>
    );
};



const styles = StyleSheet.create({
    container: {
        height: 120,
        backgroundColor: 'transparent',
        marginVertical: 4,
        justifyContent: 'center',
        overflow: 'hidden',
    },
    controlsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
        gap: 20, // Espacio entre flechas y valor
    },
    arrowButton: {
        padding: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    valueContainer: {
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'center',
        minWidth: 100, // Fixed width to prevent jumping
    },
    valueText: {
        ...TYPOGRAPHY.h1,
        fontSize: 36,
        color: COLORS.primary,
        fontFamily: FONT_FAMILY.display,
        textAlign: 'center',
        padding: 0,
        margin: 0,
        minWidth: 60,
    },
    unitText: {
        ...TYPOGRAPHY.body,
        color: COLORS.textSecondary,
        marginLeft: 6,
        fontSize: 16,
    },
    rulerWrapper: {
        height: 60,
        position: 'relative',
        justifyContent: 'center',
    },
    indicatorOverlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'flex-start',
        zIndex: 20,
    },
    centerIndicator: {
        width: 4,
        height: 30,
        backgroundColor: COLORS.primary,
        borderRadius: 2,
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
    },
    tickContainer: {
        alignItems: 'center',
        justifyContent: 'flex-start',
        height: 60,
    },
    tick: {
        width: TICK_WIDTH,
        borderRadius: 1,
    },
    minorTick: {
        height: 12,
        marginTop: 0,
        backgroundColor: COLORS.textTertiary,
    },
    majorTick: {
        height: 24,
        marginTop: 0,
        backgroundColor: 'transparent',
    },
    majorTickOverlay: {
        position: 'absolute',
        top: 0,
        width: TICK_WIDTH,
        height: 24,
        borderRadius: 1,
        backgroundColor: COLORS.textSecondary,
    },
    tickLabel: {
        ...TYPOGRAPHY.caption,
        fontSize: 11,
        color: COLORS.textSecondary,
        position: 'absolute',
        top: 32,
        width: 60, // Wider to ensure center text doesn't wrap
        textAlign: 'center',
        left: -20,
    },
});
