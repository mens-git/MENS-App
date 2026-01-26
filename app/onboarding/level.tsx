import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Trophy } from 'lucide-react-native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PrimaryButton } from '../../src/components/common/PrimaryButton';
import { OnboardingProgressBar } from '../../src/components/onboarding/OnboardingProgressBar';
import { useOnboarding } from '../../src/context/OnboardingContext';
import { COLORS, FONT_FAMILY, TYPOGRAPHY } from '../../src/theme/theme';
import { ExperienceLevel } from '../../src/types/user';
import { MensHaptics } from '../../src/utils/haptics';

const LevelSelectionScreen = () => {
    const router = useRouter();
    const { t, i18n } = useTranslation();
    const { data, updateData } = useOnboarding();



    const levels: { id: ExperienceLevel; label: string; desc: string }[] = [
        {
            id: 'newcomer',
            label: t('onboarding.level_selection.newcomer'),
            desc: t('onboarding.level_selection.newcomer_desc')
        },
        {
            id: 'beginner',
            label: t('onboarding.level_selection.beginner'),
            desc: t('onboarding.level_selection.beginner_desc')
        },
        {
            id: 'intermediate',
            label: t('onboarding.level_selection.intermediate'),
            desc: t('onboarding.level_selection.intermediate_desc')
        },
        {
            id: 'advanced',
            label: t('onboarding.level_selection.advanced'),
            desc: t('onboarding.level_selection.advanced_desc')
        }
    ];

    const handleNext = () => {
        if (data.experienceLevel) {
            MensHaptics.medium();
            router.push('/onboarding/routine');
        }
    };

    const handleBack = () => {
        router.back();
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <OnboardingProgressBar currentStep={2} totalSteps={3} />
                <View style={styles.headerRow}>
                    <TouchableOpacity onPress={handleBack} style={styles.backButton}>
                        <ArrowLeft size={24} color={COLORS.textPrimary} />
                    </TouchableOpacity>
                    <Text style={styles.stepIndicator}>{t('onboarding.step_counter', { current: 2, total: 3 })}</Text>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <Text style={styles.title}>{t('onboarding.level_selection.title')}</Text>
                <Text style={styles.subtitle}>{t('onboarding.level_selection.subtitle')}</Text>

                <View style={styles.grid}>
                    {levels.map((item) => {
                        const isSelected = data.experienceLevel === item.id;
                        return (
                            <TouchableOpacity
                                key={item.id}
                                style={[styles.card, isSelected && styles.cardSelected]}
                                onPress={() => updateData({ experienceLevel: item.id })}
                                activeOpacity={0.7}
                            >
                                <View style={styles.cardHeader}>
                                    <View style={[styles.iconContainer, isSelected && styles.iconContainerSelected]}>
                                        <Trophy size={20} color={isSelected ? COLORS.textInverse : COLORS.primary} />
                                    </View>
                                    {isSelected && <Check size={20} color={COLORS.primary} />}
                                </View>

                                <Text style={[styles.cardTitle, isSelected && styles.cardTitleSelected]}>
                                    {item.label}
                                </Text>
                                <Text style={[styles.cardDesc, isSelected && styles.cardDescSelected]}>
                                    {item.desc}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </ScrollView>

            <View style={styles.footer}>
                <PrimaryButton
                    title={t('common.continue')}
                    onPress={handleNext}
                    disabled={!data.experienceLevel}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'transparent',
    },
    header: {
        paddingTop: 60,
        paddingBottom: 10,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingTop: 12,
    },
    backButton: {
        marginRight: 16,
    },
    stepIndicator: {
        ...TYPOGRAPHY.label,
        color: COLORS.textTertiary,
    },
    content: {
        paddingHorizontal: 24,
        paddingBottom: 120,
    },
    title: {
        ...TYPOGRAPHY.h1,
        fontFamily: FONT_FAMILY.display,
        color: COLORS.textPrimary,
        marginBottom: 8,
    },
    subtitle: {
        ...TYPOGRAPHY.bodyLarge,
        color: COLORS.textSecondary,
        marginBottom: 32,
    },
    grid: {
        gap: 12,
    },
    card: {
        backgroundColor: COLORS.cardGlass,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
        flexDirection: 'column',
    },
    cardSelected: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primary + '20',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    iconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: COLORS.cardGlass,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
    },
    iconContainerSelected: {
        backgroundColor: COLORS.primary,
        borderWidth: 0,
    },
    cardTitle: {
        ...TYPOGRAPHY.h3,
        fontSize: 18,
        color: COLORS.textPrimary,
        marginBottom: 4,
    },
    cardTitleSelected: {
        color: COLORS.primary,
    },
    cardDesc: {
        ...TYPOGRAPHY.bodySmall,
        color: COLORS.textSecondary,
    },
    cardDescSelected: {
        color: COLORS.textSecondary,
    },
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 16,
        paddingBottom: Platform.OS === 'ios' ? 32 : 16,
        backgroundColor: 'transparent',
    },
});

export default LevelSelectionScreen;
