import { useRouter } from "expo-router";
import { Check } from "lucide-react-native";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrimaryButton } from '../src/components/common/PrimaryButton';
import { MercuryContainer } from "../src/components/ui/LiquidMercuryBackground";
import { changeLanguage } from "../src/config/i18n";
import { COLORS, TYPOGRAPHY } from "../src/theme/theme";

const LanguageScreen: React.FC = () => {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { t, i18n } = useTranslation();
    const [selected, setSelected] = useState<string | null>(i18n.language.startsWith('es') ? 'es' : 'en');

    const handleContinue = async () => {
        if (!selected) return;

        await changeLanguage(selected as 'es' | 'en');
        router.replace("/auth");
    };

    const LanguageOption = ({ code, label, flag }: { code: string; label: string; flag: string }) => {
        const isSelected = selected === code;
        return (
            <TouchableOpacity
                style={[
                    styles.optionButton,
                    isSelected && styles.optionButtonActive
                ]}
                onPress={() => setSelected(code)}
                activeOpacity={0.8}
            >
                <View style={styles.flagContainer}>
                    <Text style={styles.flag}>{flag}</Text>
                </View>
                <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
                    {label}
                </Text>
                {isSelected && (
                    <View style={styles.checkIcon}>
                        <Check size={20} color={COLORS.textInverse} strokeWidth={3} />
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    return (
        <MercuryContainer>
            <View style={[styles.contentContainer, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]}>
                <View style={styles.header}>
                    <Text style={styles.title}>{t('language_selection.title')}</Text>
                    <Text style={styles.subtitle}>
                        {t('language_selection.subtitle') || "Choose your preferred language"}
                    </Text>
                </View>

                <View style={styles.optionsContainer}>
                    <LanguageOption
                        code="es"
                        label={t('language_selection.spanish')}
                        flag="🇪🇸"
                    />
                    <LanguageOption
                        code="en"
                        label={t('language_selection.english')}
                        flag="🇺🇸"
                    />
                </View>

                <View style={styles.footer}>
                    <PrimaryButton
                        title={t('common.continue') || "Continue"}
                        onPress={handleContinue}
                        disabled={!selected}
                        style={styles.continueButton}
                    />
                </View>
            </View>
        </MercuryContainer>
    );
};

export default LanguageScreen;

const styles = StyleSheet.create({
    contentContainer: {
        flex: 1,
        paddingHorizontal: 24,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
    },
    title: {
        ...TYPOGRAPHY.display,
        fontSize: 28,
        color: COLORS.textPrimary,
        textAlign: "center",
        marginBottom: 8,
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
    },
    subtitle: {
        ...TYPOGRAPHY.body,
        fontSize: 16,
        color: 'rgba(255,255,255,0.6)',
        textAlign: "center",
    },
    optionsContainer: {
        flex: 1,
        justifyContent: 'center',
        gap: 20,
    },
    optionButton: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: 'rgba(255,255,255,0.05)', // Glassy nice look
        padding: 24,
        borderRadius: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    optionButtonActive: {
        backgroundColor: 'rgba(47, 107, 253, 0.15)', // Primary color low opacity
        borderColor: COLORS.primary,
    },
    flagContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    flag: {
        fontSize: 28,
    },
    optionText: {
        flex: 1,
        fontSize: 18,
        fontWeight: "600",
        color: 'rgba(255,255,255,0.7)',
    },
    optionTextActive: {
        color: COLORS.textPrimary,
        fontWeight: "700",
    },
    checkIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: COLORS.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    footer: {
        marginTop: 20,
    },
    continueButton: {
        width: '100%',
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    },
});
