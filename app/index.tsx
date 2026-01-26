import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { MensLogo } from '../src/components/common/BrandIcons';
import { PrimaryButton } from '../src/components/common/PrimaryButton';
import { MercuryContainer } from '../src/components/ui/LiquidMercuryBackground';
import { useAuth } from '../src/context/AuthContext';
import { db } from '../src/services/firebaseConfig';
import { MMKVStorage } from '../src/storage/mmkv';
import { COLORS, LETTER_SPACING, TYPOGRAPHY } from '../src/theme/theme';

const WelcomeScreen: React.FC = () => {
  const router = useRouter();
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [checkingOnboarding, setCheckingOnboarding] = useState(false);

  useEffect(() => {
    const checkUserStatus = async () => {
      // Wait for auth loading to complete
      if (!loading) {
        if (user) {
          setCheckingOnboarding(true);
          try {
            // Check if user has completed onboarding

            // First check local MMKV storage for instant load/offline support
            const localCompleted = MMKVStorage.getItem<boolean>('onboarding_completed');
            if (localCompleted === true) {
              console.log('[Welcome] Local onboarding bypass active');
              router.replace('/(tabs)/home');
              return;
            }

            const userDoc = await getDoc(doc(db, 'users', user.uid));

            if (userDoc.exists()) {
              const userData = userDoc.data();
              const hasCompletedOnboarding = userData?.onboardingCompleted === true;

              if (hasCompletedOnboarding) {
                // Sync local storage
                MMKVStorage.setItem('onboarding_completed', true);
                router.replace('/(tabs)/home');
              } else {
                router.replace('/onboarding/biometrics');
              }
            } else {
              router.replace('/onboarding/biometrics');
            }
          } catch (error) {
            console.error('Error checking user status:', error);

            // Network error -> Fallback to local storage again just in case
            const localCompleted = MMKVStorage.getItem<boolean>('onboarding_completed');
            if (localCompleted === true) {
              router.replace('/(tabs)/home');
            } else {
              // Only redirect to onboarding if we are SURE they haven't completed it locally
              // Ideally we should show a retry screen here instead of forcing onboarding,
              // but per user request we want to avoid the loop.
              // We will assume if it fails and no local flag, we retry or stay on welcome.
              // But to match current behavior safely:
              console.warn('[Welcome] Network error and no local flag - retrying or staying on splash');
              // Do NOT force redirect to biometrics on network error if we are not sure.
              // Better to stay on Splash or retry.
              // However, legacy behavior was redirect. We will keep safer behavior: try to stay.
              // Actually user wants to FIX the loop. Redirecting to onboarding causes the loop.
              // So we will NOT redirect to onboarding on error.
            }
          } finally {
            setCheckingOnboarding(false);
          }
        }
        // If no user, we just stay here and show the Welcome Screen
      }
    };

    checkUserStatus();
  }, [user, loading]);

  const handleStart = () => {
    // Flow: Start -> Language -> Terms -> Auth
    router.push('/language');
  };

  // Block hardware back button on Welcome screen (prevents going back after logout)
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        // Return true to prevent default back behavior
        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);

      return () => subscription.remove();
    }, [])
  );

  // Don't show anything while checking auth state or onboarding status
  if (loading || checkingOnboarding) {
    return null;
  }

  // If user is logged in, don't show welcome screen (will redirect)
  if (user) {
    return null;
  }

  return (
    <MercuryContainer>
      <View style={styles.contentContainer}>
        <MensLogo
          size={140}
          style={styles.logo}
        />

        <Text style={styles.title}>{t('welcome.title')}</Text>
        <Text style={styles.subtitle}>{t('welcome.subtitle')}</Text>

        <View style={styles.spacer} />

        <PrimaryButton
          title={t('welcome.start')}
          onPress={handleStart}
          style={styles.button}
        />
      </View>
    </MercuryContainer>
  );
};

export default WelcomeScreen;

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    // No background color here to let the mercury show through
  },
  logo: {
    marginBottom: 24,
  },
  title: {
    ...TYPOGRAPHY.display,
    color: COLORS.textPrimary,
    letterSpacing: LETTER_SPACING.widest,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.5)', // Subtle shadow for legibility over shader
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    ...TYPOGRAPHY.body,
    marginTop: 12,
    color: '#CCCCCC', // Lighter grey for better contrast on dark metallic bg
    textAlign: 'center',
    opacity: 0.9,
  },
  spacer: {
    height: 60, // Push button down a bit
  },
  button: {
    width: '100%',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
});