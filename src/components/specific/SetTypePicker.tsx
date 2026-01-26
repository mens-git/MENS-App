import React from "react";
import { useTranslation } from "react-i18next";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "../../theme/theme";
import { SetType } from "../../types/routine";

interface SetTypePickerProps {
    visible: boolean;
    currentType: SetType;
    onSelect: (type: SetType) => void;
    onCancel: () => void;
}

export const SetTypePicker: React.FC<SetTypePickerProps> = ({
    visible,
    currentType,
    onSelect,
    onCancel,
}) => {
    const { t } = useTranslation();
    const insets = useSafeAreaInsets();

    const options: { label: string; value: SetType; color: string; content: string }[] = [
        { label: t('set_type_picker.normal'), value: "normal", color: COLORS.surface, content: "1" },
        { label: t('set_type_picker.warmup'), value: "warmup", color: COLORS.accent, content: "C" },
        { label: t('set_type_picker.left'), value: "left", color: COLORS.warning, content: "I" },
        { label: t('set_type_picker.right'), value: "right", color: COLORS.warning, content: "D" },
    ];

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onCancel}
        >
            <View style={styles.overlay}>
                <TouchableOpacity
                    style={styles.backdrop}
                    onPress={onCancel}
                    activeOpacity={1}
                />
                <View style={[styles.picker, { paddingBottom: Math.max(insets.bottom, 20) + 20 }]}>
                    <Text style={styles.title}>{t('set_type_picker.title')}</Text>
                    <View style={styles.optionsContainer}>
                        {options.map((opt) => (
                            <TouchableOpacity
                                key={opt.value}
                                style={[
                                    styles.optionButton,
                                    currentType === opt.value && styles.optionButtonSelected
                                ]}
                                onPress={() => {
                                    onSelect(opt.value);
                                    onCancel();
                                }}
                            >
                                <View style={[
                                    styles.circle,
                                    { backgroundColor: opt.color },
                                    opt.value === 'normal' && { backgroundColor: COLORS.surface }
                                ]}>
                                    <Text style={[
                                        styles.circleText,
                                        (opt.value === 'warmup' || opt.value === 'left' || opt.value === 'right') && { color: COLORS.textInverse, fontWeight: '700' }
                                    ]}>
                                        {opt.content}
                                    </Text>
                                </View>
                                <Text
                                    style={[
                                        styles.optionText,
                                        currentType === opt.value && styles.optionTextSelected
                                    ]}
                                >
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: "flex-end",
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "transparent",
    },
    picker: {
        backgroundColor: COLORS.card,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        padding: 24,
        width: "100%",
        // Optional shadow for depth without dimming
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 20,
    },
    title: {
        fontSize: 18,
        fontWeight: "700",
        color: COLORS.textPrimary,
        textAlign: "center",
        marginBottom: 20,
    },
    optionsContainer: {
        gap: 12,
    },
    optionButton: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    optionButtonSelected: {
        borderColor: COLORS.primary,
        backgroundColor: 'rgba(41, 98, 255, 0.1)',
    },
    circle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
    },
    circleText: {
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    optionText: {
        fontSize: 16,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    optionTextSelected: {
        color: COLORS.textPrimary,
    },
});
