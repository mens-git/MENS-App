import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { signOut } from 'firebase/auth';
import { Calendar } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dimensions, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PrimaryButton } from '../../src/components/common/PrimaryButton';
import { RulerPicker } from '../../src/components/common/RulerPicker';
import { OnboardingProgressBar } from '../../src/components/onboarding/OnboardingProgressBar';
import { useOnboarding } from '../../src/context/OnboardingContext';
import { auth } from '../../src/services/firebaseConfig';
import { COLORS, FONT_FAMILY, TYPOGRAPHY } from '../../src/theme/theme';
import { MensHaptics } from '../../src/utils/haptics';
import { calculateBMI, getWeightClass } from '../../src/utils/healthUtils';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const BiometricsScreen = () => {
    const router = useRouter();
    const { t, i18n } = useTranslation();
    const { data, updateData } = useOnboarding();





    // Date Picker Logic
    const [showDatePicker, setShowDatePicker] = useState(false);

    // Initialize date state safely
    const [date, setDate] = useState(() => {
        if (data.biometrics.birthDate) {
            const parts = data.biometrics.birthDate.split(' / ');
            if (parts.length === 3) {
                return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
            }
        }
        const defaultDate = new Date();
        defaultDate.setFullYear(defaultDate.getFullYear() - 18);
        return defaultDate;
    });

    const onDateChange = (event: any, selectedDate?: Date) => {
        if (Platform.OS === 'android') {
            setShowDatePicker(false);
        }

        if (selectedDate) {
            MensHaptics.selection();
            setDate(selectedDate);
            const formatted = `${selectedDate.getFullYear()} / ${String(selectedDate.getMonth() + 1).padStart(2, '0')} / ${String(selectedDate.getDate()).padStart(2, '0')}`;
            updateData({
                biometrics: { ...data.biometrics, birthDate: formatted }
            });
        }
    };

    // BMI Calculation
    const bmi = useMemo(() => {
        if (data.biometrics.weight && data.biometrics.height) {
            return calculateBMI(data.biometrics.weight, data.biometrics.height);
        }
        return 0;
    }, [data.biometrics.weight, data.biometrics.height]);

    const weightClass = useMemo(() => {
        if (bmi > 0) return getWeightClass(bmi);
        return null;
    }, [bmi]);

    // Validation
    const isValid =
        !!data.biometrics.birthDate &&
        !!data.biometrics.gender &&
        !!data.biometrics.weight &&
        !!data.biometrics.height;

    const handleNext = () => {
        if (isValid) {
            MensHaptics.medium();
            router.push('/onboarding/level');
        }
    };

    const handleBack = async () => {
        MensHaptics.light();
        // Since this is the first step of onboarding now, "Back" means logout/cancel
        try {
            await signOut(auth);
            router.replace('/auth');
        } catch (error) {
            console.error('Error signing out:', error);
            router.replace('/');
        }
    };



    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <OnboardingProgressBar currentStep={1} totalSteps={3} />
                <View style={styles.headerRow}>
                    {/* Back Button Removed as this is the first step */}
                    <View style={styles.headerTextGroup}>
                        <Text style={styles.stepIndicator}>
                            {t('onboarding.step_counter', { current: 1, total: 3 }).toUpperCase()}
                        </Text>
                    </View>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                <Text style={styles.title}>{t('onboarding.step2_title')}</Text>
                <Text style={styles.subtitle}>{t('onboarding.step2b_subtitle')}</Text>

                {/* --- DATE & GENDER --- */}
                <View style={[styles.row, { marginBottom: 12 }]}>
                    {/* Date Picker */}
                    <View style={{ flex: 1.2, marginRight: 12 }}>
                        <Text style={styles.label}>{t('onboarding.birth_date_label')}</Text>
                        <TouchableOpacity
                            style={styles.glassSelector}
                            onPress={() => setShowDatePicker(true)}
                            activeOpacity={0.7}
                        >
                            <Calendar size={18} color={COLORS.primary} />
                            <Text style={[
                                styles.selectorText,
                                !data.biometrics.birthDate && { color: COLORS.textTertiary }
                            ]} numberOfLines={1}>
                                {data.biometrics.birthDate || "DD / MM / YYYY"}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Gender Picker */}
                    <View style={{ flex: 1 }}>
                        <Text style={styles.label}>{t('onboarding.gender_label')}</Text>
                        <View style={styles.genderRow}>
                            <TouchableOpacity
                                style={[styles.genderIconBtn, data.biometrics.gender === 'male' && styles.genderBtnActive]}
                                onPress={() => updateData({ biometrics: { ...data.biometrics, gender: 'male' } })}
                            >
                                <Text style={[styles.genderText, data.biometrics.gender === 'male' && styles.genderTextActive]}>M</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.genderIconBtn, data.biometrics.gender === 'female' && styles.genderBtnActive]}
                                onPress={() => updateData({ biometrics: { ...data.biometrics, gender: 'female' } })}
                            >
                                <Text style={[styles.genderText, data.biometrics.gender === 'female' && styles.genderTextActive]}>F</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {showDatePicker && (
                    <View style={Platform.OS === 'ios' ? styles.iosPickerContainer : undefined}>
                        {Platform.OS === 'ios' && (
                            <View style={styles.iosHeader}>
                                <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                                    <Text style={styles.iosDoneText}>{t('common.done')}</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                        <DateTimePicker
                            value={date}
                            mode="date"
                            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                            onChange={onDateChange}
                            maximumDate={new Date()}
                            textColor={COLORS.textPrimary}
                            themeVariant="dark"
                        />
                    </View>
                )}

                {/* --- WEIGHT & HEIGHT INLINE --- */}
                <View style={styles.section}>
                    <Text style={styles.label}>{t('onboarding.weight_label')}</Text>
                    <RulerPicker
                        min={30}
                        max={200}
                        initialValue={data.biometrics.weight || 75}
                        unit="kg"
                        onValueChange={(val) => updateData({ biometrics: { ...data.biometrics, weight: val } })}
                    />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>{t('onboarding.height_label')}</Text>
                    <RulerPicker
                        min={100}
                        max={230}
                        initialValue={data.biometrics.height || 170}
                        unit="cm"
                        onValueChange={(val) => updateData({ biometrics: { ...data.biometrics, height: val } })}
                    />
                </View>



                <View style={{ height: 100 }} />
            </ScrollView>

            <View style={styles.footer}>
                <PrimaryButton
                    title={t('common.continue')}
                    onPress={handleNext}
                    disabled={!isValid}
                />
            </View>


        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'transparent', // Transparent for mercury background
    },
    header: {
        paddingTop: 60,
        paddingBottom: 10,
        zIndex: 10,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingTop: 12,
    },
    headerTextGroup: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 8,
    },
    backButton: {
        marginRight: 16,
    },
    stepIndicator: {
        ...TYPOGRAPHY.label,
        color: COLORS.textTertiary,
    },
    stepLabel: {
        ...TYPOGRAPHY.label,
        color: COLORS.primary,
        fontSize: 10,
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingBottom: 40,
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
    section: {
        marginBottom: 24,
    },
    label: {
        ...TYPOGRAPHY.label,
        color: COLORS.textSecondary,
        marginBottom: 8,
        fontSize: 11,
        letterSpacing: 1,
        fontWeight: '700',
        textTransform: 'uppercase',
    },
    spacer: {
        height: 24,
    },
    // Toggles Row
    togglesRow: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 8,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    halfCol: {
        flex: 1,
    },

    // Selectors
    glassSelector: {
        height: 56,
        backgroundColor: COLORS.cardGlass,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        gap: 10,
    },
    selectorText: {
        ...TYPOGRAPHY.body,
        color: COLORS.textPrimary,
        fontSize: 14,
    },

    // Gender
    genderRow: {
        flexDirection: 'row',
        gap: 12,
    },
    genderIconBtn: {
        flex: 1,
        height: 56,
        backgroundColor: COLORS.cardGlass,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
        alignItems: 'center',
        justifyContent: 'center',
    },
    genderBtnActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    genderText: {
        ...TYPOGRAPHY.h3,
        color: COLORS.textSecondary,
    },
    genderTextActive: {
        color: COLORS.textInverse,
    },

    // Metric Buttons (Big Ones)
    metricButton: {
        flex: 1,
        height: 100,
        backgroundColor: COLORS.cardGlass,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
        padding: 16,
        justifyContent: 'space-between',
    },
    metricHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    metricLabel: {
        ...TYPOGRAPHY.label,
        color: COLORS.textSecondary,
        fontSize: 10,
        letterSpacing: 1,
    },
    metricValueContainer: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 4,
    },
    metricValue: {
        ...TYPOGRAPHY.h2,
        color: COLORS.primary, // Highlight color
        fontSize: 28,
    },
    metricUnit: {
        ...TYPOGRAPHY.body,
        color: COLORS.textTertiary,
        fontSize: 14,
    },

    // BMI
    bmiCard: {
        backgroundColor: COLORS.cardGlass,
        borderRadius: 20,
        padding: 20,
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
        marginTop: 24,
    },
    bmiHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    bmiTitle: {
        ...TYPOGRAPHY.label,
        color: COLORS.textTertiary,
        fontSize: 10,
        letterSpacing: 2,
    },
    bmiContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
    },
    bmiValue: {
        ...TYPOGRAPHY.h2,
        color: COLORS.textPrimary,
        textAlign: 'center',
    },
    bmiStatus: {
        ...TYPOGRAPHY.h3,
        textAlign: 'center',
    },
    bmiLabel: {
        ...TYPOGRAPHY.caption,
        color: COLORS.textTertiary,
        textAlign: 'center',
        marginTop: 2,
    },
    bmiDivider: {
        width: 1,
        height: 40,
        backgroundColor: COLORS.borderGlass,
    },

    // Pickers Logic
    iosPickerContainer: {
        marginTop: 12,
        backgroundColor: COLORS.cardGlass,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
        overflow: 'hidden',
    },
    iosHeader: {
        padding: 12,
        alignItems: 'flex-end',
        borderBottomWidth: 1,
        borderBottomColor: COLORS.borderGlass,
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    iosDoneText: {
        color: COLORS.primary,
        fontWeight: '600',
    },

    // Modal & Sheet
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.6)',
    },
    bottomSheet: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: '#1A1A1A', // Darker solid background for sheet
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        padding: 24,
        paddingBottom: Platform.OS === 'ios' ? 48 : 24,
        borderWidth: 1,
        borderColor: COLORS.borderGlass,
    },
    sheetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 32,
    },
    sheetTitle: {
        ...TYPOGRAPHY.h3,
        color: COLORS.textPrimary,
    },
    doneButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.primary,
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 100,
        gap: 6,
    },
    doneButtonText: {
        ...TYPOGRAPHY.label,
        color: COLORS.background,
        fontSize: 12,
    },
    pickerContent: {
        alignItems: 'center',
        justifyContent: 'center',
        height: 160,
    },

    footer: {
        padding: 16,
        paddingBottom: Platform.OS === 'ios' ? 32 : 16,
        backgroundColor: 'transparent',
        // borderTopWidth: 1,
        // borderTopColor: COLORS.border,
        zIndex: 10,
    },
});

export default BiometricsScreen;
