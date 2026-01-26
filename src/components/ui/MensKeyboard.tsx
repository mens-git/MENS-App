import { Calculator, Delete } from 'lucide-react-native';
import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dimensions, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardState } from '../../context/KeyboardContext';
import { COLORS } from '../../theme/theme';
import { MensHaptics } from '../../utils/haptics';
import { RpeSlider } from './RpeSlider';

const { width } = Dimensions.get('window');
const KEY_HEIGHT = 64;
const KEY_GAP = 6;

// --- Optimized Components ---

interface KeyProps {
    label: string;
    description?: string; // For small text like "Plate Calc"
    value?: string;
    flex?: number;
    onPress: (key: string) => void;
    onLongPress?: () => void;
    icon?: React.ReactNode;
    style?: any;
    textStyle?: any;
    disabled?: boolean;
}

const KeyButton = memo(({ label, value, flex = 1, onPress, onLongPress, icon, style, textStyle, disabled, description }: KeyProps) => (
    <TouchableOpacity
        style={[styles.key, { flex }, style, disabled && { opacity: 0.5 }]}
        onPress={() => onPress(value || label)}
        onLongPress={onLongPress}
        activeOpacity={0.5}
        disabled={disabled}
        delayLongPress={200}
    >
        {icon || <Text style={[styles.keyText, textStyle]}>{label}</Text>}
        {description && <Text style={[styles.sideKeyText, { fontSize: 9, marginTop: 2 }]}>{description}</Text>}
    </TouchableOpacity>
));

interface SideKeyProps {
    label?: string;
    onPress: () => void;
    textStyle?: any;
    bgStyle?: any;
    children?: React.ReactNode;
}

const SideKeyButton = memo(({ label, onPress, textStyle, bgStyle, children }: SideKeyProps) => (
    <TouchableOpacity
        style={[styles.sideKey, bgStyle]}
        onPress={onPress}
        activeOpacity={0.6}
    >
        {children || <Text style={[styles.sideKeyText, textStyle]}>{label}</Text>}
    </TouchableOpacity>
));

export const MensKeyboard = () => {
    const insets = useSafeAreaInsets();
    const { t } = useTranslation();
    const {
        isVisible,
        activeType,
        activeValue,
        activeRpe,
        updateValue,
        updateRpe,
        closeKeyboard,
        onNext
    } = useKeyboardState();

    // Refs for stable callbacks
    const activeValueRef = useRef(activeValue);
    const activeTypeRef = useRef(activeType);
    const onNextRef = useRef(onNext);

    useEffect(() => {
        activeValueRef.current = activeValue;
    }, [activeValue]);

    useEffect(() => {
        activeTypeRef.current = activeType;
    }, [activeType]);

    useEffect(() => {
        onNextRef.current = onNext;
    }, [onNext]);

    // UI State
    const [viewMode, setViewMode] = useState<'numpad' | 'rpe'>('numpad');
    const [previewRpe, setPreviewRpe] = useState<number | null>(activeRpe);

    // Sync preview when opening RPE mode
    useEffect(() => {
        if (viewMode === 'rpe') {
            setPreviewRpe(activeRpe);
        }
    }, [viewMode, activeRpe]);

    // Reset when hidden
    useEffect(() => {
        if (!isVisible) {
            setViewMode('numpad');
        }
    }, [isVisible]);

    const handlePress = useCallback((key: string) => {
        MensHaptics.light();
        const currentVal = activeValueRef.current;

        if (key === 'backspace') {
            updateValue(currentVal.slice(0, -1));
            return;
        }

        if (key === '.') {
            if (currentVal.includes('.')) return;
            updateValue(currentVal + '.');
            return;
        }

        if (currentVal.length >= 6) return;

        if (currentVal === "0" && key !== '.') {
            updateValue(key);
        } else {
            updateValue(currentVal + key);
        }
    }, [updateValue]);

    const handleClear = useCallback(() => {
        MensHaptics.medium();
        updateValue("");
    }, [updateValue]);

    const handleShortcut = useCallback((delta: number) => {
        MensHaptics.selection();
        const currentVal = activeValueRef.current;
        const current = parseFloat(currentVal) || 0;
        const result = Math.max(0, current + delta);
        const formatted = Number.isInteger(result) ? result.toString() : result.toFixed(2).replace(/\.?0+$/, '');
        updateValue(formatted);
    }, [updateValue]);

    const handleAction = useCallback(() => {
        MensHaptics.medium();
        const type = activeTypeRef.current;
        const nextFn = onNextRef.current;

        if (type === 'weight' && nextFn) {
            nextFn();
        } else {
            closeKeyboard();
        }
    }, [closeKeyboard]);

    const handleRpeSelect = useCallback((rpe: number) => {
        MensHaptics.success();
        updateRpe(rpe);
        setViewMode('numpad');
    }, [updateRpe]);

    const handleOpenRpe = useCallback(() => {
        MensHaptics.light();
        setViewMode('rpe');
    }, []);

    const handleCancelRpe = useCallback(() => {
        MensHaptics.light();
        updateRpe(null);
        setViewMode('numpad');
    }, [updateRpe]);

    const handleConfirmRpe = useCallback(() => {
        MensHaptics.medium();
        setViewMode('numpad');
    }, []);

    const handlePlateHaptic = useCallback((e: any) => {
        MensHaptics.error();
    }, []);

    if (!isVisible) return null;

    const getRpeHelpText = (val: number | null) => {
        if (!val) return t('rpe_guide.prompt') || "RPE";
        if (val === 10) return "0 reps en reserva (Fallo)";
        if (val === 9.5) return "~0-1 reps en reserva";
        if (val === 9) return "1 rep en reserva";
        if (val === 8.5) return "~1-2 reps en reserva";
        if (val === 8) return "2 reps en reserva";
        if (val === 7) return "3 reps en reserva";
        return "Esfuerzo moderado";
    };

    return (
        <Animated.View
            entering={SlideInDown.duration(300)}
            exiting={SlideOutDown.duration(200)}
            style={[styles.container, { paddingBottom: Math.max(insets.bottom, 12) }]}
        >
            <Animated.View layout={LinearTransition.springify()} style={styles.contentContainer}>
                {viewMode === 'rpe' ? (
                    <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.rpeContainer}>
                        <View style={styles.rpeHeader}>
                            <Text style={styles.rpeTitle}>RPE {previewRpe ?? "?"}</Text>
                            <Text style={styles.rpeSubtitle}>{getRpeHelpText(previewRpe)}</Text>
                        </View>

                        <View style={styles.rpeContent}>
                            <RpeSlider
                                value={activeRpe}
                                onSelect={handleRpeSelect}
                                onValueChange={setPreviewRpe}
                            />
                        </View>

                        <View style={styles.rpeFooter}>
                            <TouchableOpacity
                                style={styles.rpeCancelBtn}
                                onPress={handleCancelRpe}
                            >
                                <Text style={styles.rpeCancelText}>None</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.rpeConfirmBtn}
                                onPress={handleConfirmRpe}
                            >
                                <Text style={styles.rpeConfirmText}>Ok</Text>
                            </TouchableOpacity>
                        </View>
                    </Animated.View>
                ) : (
                    <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.gridContainer}>
                        {/* Main Numpad (Columns 1-3) */}
                        <View style={styles.numpadArea}>
                            <View style={styles.row}>
                                <KeyButton label="1" onPress={handlePress} />
                                <KeyButton label="2" onPress={handlePress} />
                                <KeyButton label="3" onPress={handlePress} />
                            </View>
                            <View style={styles.row}>
                                <KeyButton label="4" onPress={handlePress} />
                                <KeyButton label="5" onPress={handlePress} />
                                <KeyButton label="6" onPress={handlePress} />
                            </View>
                            <View style={styles.row}>
                                <KeyButton label="7" onPress={handlePress} />
                                <KeyButton label="8" onPress={handlePress} />
                                <KeyButton label="9" onPress={handlePress} />
                            </View>
                            <View style={styles.row}>
                                {activeType === 'weight' ? (
                                    <KeyButton label="." value="." onPress={handlePress} />
                                ) : (
                                    <View style={{ flex: 1 }} />
                                )}
                                <KeyButton label="0" onPress={handlePress} />
                                <KeyButton
                                    label=""
                                    value="backspace"
                                    onPress={handlePress}
                                    onLongPress={handleClear}
                                    icon={<Delete size={22} color={COLORS.textPrimary} />}
                                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
                                />
                            </View>
                        </View>

                        {/* Side Actions (Column 4) */}
                        <View style={styles.sideColumn}>
                            {activeType === 'reps' ? (
                                <>
                                    <SideKeyButton label="+1" onPress={() => handleShortcut(1)} />
                                    <SideKeyButton label="-1" onPress={() => handleShortcut(-1)} />

                                    <SideKeyButton
                                        onPress={handleOpenRpe}
                                        bgStyle={[styles.sideKey, styles.rpeBtn, activeRpe !== null && styles.rpeBtnActive]}
                                    >
                                        <Text style={[styles.rpeBtnText, activeRpe !== null && styles.rpeBtnTextActive]}>
                                            {activeRpe ? `RPE ${activeRpe}` : "RPE"}
                                        </Text>
                                    </SideKeyButton>

                                    <SideKeyButton
                                        label="Ok"
                                        onPress={handleAction}
                                        bgStyle={[styles.sideKey, styles.actionBtn, styles.okBtn]}
                                        textStyle={styles.actionBtnText}
                                    />
                                </>
                            ) : (
                                <>
                                    <SideKeyButton label="+2.5" onPress={() => handleShortcut(2.5)} />
                                    <SideKeyButton label="-2.5" onPress={() => handleShortcut(-2.5)} />

                                    {/* Placeholder for Plate Calc */}
                                    <TouchableOpacity
                                        style={[styles.sideKey, { opacity: 0.3 }]}
                                        onPress={handlePlateHaptic}
                                    >
                                        <Calculator size={20} color={COLORS.textSecondary} />
                                        <Text style={[styles.sideKeyText, { fontSize: 9, marginTop: 2 }]}>Plate Calc</Text>
                                    </TouchableOpacity>

                                    <SideKeyButton
                                        label="Next"
                                        onPress={handleAction}
                                        bgStyle={[styles.sideKey, styles.actionBtn, styles.nextBtn]}
                                        textStyle={styles.actionTextNext}
                                    />
                                </>
                            )}
                        </View>
                    </Animated.View>
                )}
            </Animated.View>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#151515',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        paddingHorizontal: 8,
        paddingTop: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -10 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
        elevation: 30,
        zIndex: 1000,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.08)'
    },
    contentContainer: {
        width: '100%',
    },
    gridContainer: {
        flexDirection: 'row',
        gap: KEY_GAP,
    },
    numpadArea: {
        flex: 3,
        gap: KEY_GAP,
    },
    sideColumn: {
        flex: 1,
        gap: KEY_GAP,
    },
    row: {
        flexDirection: 'row',
        gap: KEY_GAP,
        height: KEY_HEIGHT,
    },
    key: {
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    keyText: {
        color: COLORS.textPrimary,
        fontSize: 26,
        fontWeight: '500',
    },
    sideKey: {
        flex: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: KEY_HEIGHT,
    },
    sideKeyText: {
        color: COLORS.textPrimary,
        fontSize: 15,
        fontWeight: '600',
    },
    actionBtn: {
        backgroundColor: COLORS.surface,
    },
    nextBtn: {
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
    },
    okBtn: {
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
    },
    actionBtnText: {
        color: '#000',
        fontWeight: '700',
        fontSize: 16,
    },
    actionTextNext: {
        color: '#000',
        fontWeight: '700',
        fontSize: 16,
    },
    rpeBtn: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    rpeBtnActive: {
        backgroundColor: COLORS.primary + '20',
        borderColor: COLORS.primary,
    },
    rpeBtnText: {
        color: COLORS.textPrimary,
        fontWeight: '700',
        fontSize: 14,
    },
    rpeBtnTextActive: {
        color: COLORS.primary,
    },
    // RPE View
    rpeContainer: {
        height: (KEY_HEIGHT * 4) + (KEY_GAP * 3),
        justifyContent: 'center',
        paddingHorizontal: 8,
    },
    rpeHeader: {
        alignItems: 'center',
        marginBottom: 20,
    },
    rpeTitle: {
        fontSize: 24,
        fontWeight: '800',
        color: COLORS.textPrimary,
        marginBottom: 4,
    },
    rpeSubtitle: {
        fontSize: 14,
        color: COLORS.textSecondary,
    },
    rpeContent: {
        marginBottom: 24,
    },
    rpeFooter: {
        flexDirection: 'row',
        gap: 12,
    },
    rpeCancelBtn: {
        flex: 1,
        paddingVertical: 14,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 12,
        alignItems: 'center',
    },
    rpeConfirmBtn: {
        flex: 1,
        paddingVertical: 14,
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        alignItems: 'center',
    },
    rpeConfirmText: {
        color: '#000',
        fontWeight: '700',
    },
    rpeCancelText: {
        color: COLORS.textPrimary,
        fontWeight: '600',
    }
});
