import { useRouter } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import { CheckSquare, Eye, EyeOff, Lock, Mail, Square, User } from "lucide-react-native";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { AppleLogo, GoogleLogo, MensLogo } from "../src/components/common/BrandIcons";
import { CustomInput } from "../src/components/common/CustomInput";
import { PrimaryButton } from "../src/components/common/PrimaryButton";
import { MercuryContainer } from "../src/components/ui/LiquidMercuryBackground";
import { AuthService } from "../src/services/authService";
import { db } from "../src/services/firebaseConfig";
import { COLORS, TYPOGRAPHY } from "../src/theme/theme";
import { showToast } from "../src/utils/toast";

const AuthScreen: React.FC = () => {
  const router = useRouter();
  const { t } = useTranslation();
  const [mode, setMode] = useState<"login" | "register">("register");

  // Form State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState(""); // Replaces confirmPassword
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  const isRegister = mode === "register";

  const handleSubmit = async () => {
    // Basic Client-side Validation
    // No password match check needed anymore

    setLoading(true);
    setErrorMsg("");

    try {
      if (isRegister) {
        await AuthService.register(email.trim(), password, fullName.trim());
        // Navigate directly to Biometrics (Step 1 of 3) - Skip Identity
        router.replace("/onboarding/biometrics");
      } else {
        await AuthService.login(email.trim(), password);
        router.replace("/(tabs)/home");
      }
    } catch (err: any) {
      console.log(err);
      setErrorMsg(AuthService.getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = () => {
    if (!email || password.length < 6) return false;
    if (isRegister) {
      if (!fullName.trim()) return false; // Name required
      if (!termsAccepted) return false;
    }
    return true;
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg("");

    try {
      const result = await AuthService.signInWithGoogle();

      // Check if user has completed onboarding (not just if doc exists)
      const userDoc = await getDoc(doc(db, 'users', result.user.uid));

      if (userDoc.exists() && userDoc.data()?.onboardingCompleted === true) {
        // Existing user who completed onboarding, go to home
        router.replace("/(tabs)/home");
      } else {
        // New user OR user who hasn't completed onboarding
        router.replace("/onboarding/biometrics");
      }
    } catch (err: any) {
      console.error('[Auth] Google Sign-In error:', err);
      setErrorMsg("Error al iniciar sesión con Google");
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = () => {
    showToast.info('Apple Sign-In', 'Próximamente... 🍏');
  };

  return (
    <MercuryContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <MensLogo
            size={80}
            style={styles.logo}
            color={COLORS.textPrimary}
          />

          <Text style={styles.title}>
            {isRegister ? (t('auth.create_title') || "Create Your Account") : (t('auth.login_title') || "Welcome Back")}
          </Text>

          {!isRegister && (
            <Text style={styles.subtitle}>
              {t('auth.login_subtitle') || "Sign in to continue your progress"}
            </Text>
          )}

          <View style={styles.formContainer}>
            {/* Name Input (Register Only) */}
            {isRegister && (
              <View style={{ marginBottom: 16 }}>
                <CustomInput
                  placeholder={t('auth.nickname_placeholder') || "Tu Apodo"}
                  autoCapitalize="words"
                  value={fullName}
                  onChangeText={setFullName}
                  icon={<User size={20} color={COLORS.textSecondary} />}
                />
              </View>
            )}

            {/* Email Input */}
            <CustomInput
              placeholder={t('auth.email_placeholder') || "tu@email.com"}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              icon={<Mail size={20} color={COLORS.textSecondary} />}
            />

            {/* Password Input */}
            <View style={styles.passwordContainer}>
              <CustomInput
                placeholder={t('auth.password_placeholder') || "Password"}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                icon={<Lock size={20} color={COLORS.textSecondary} />}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff size={20} color={COLORS.textSecondary} />
                ) : (
                  <Eye size={20} color={COLORS.textSecondary} />
                )}
              </TouchableOpacity>
            </View>

            {!isRegister && (
              <TouchableOpacity
                onPress={() => router.push("../forgot")}
                style={styles.forgotButton}
              >
                <Text style={styles.forgotText}>
                  {t('auth.forgot_password') || "Forgot Password?"}
                </Text>
              </TouchableOpacity>
            )}

            {/* Terms Checkbox */}
            {isRegister && (
              <TouchableOpacity
                style={styles.termsRow}
                onPress={() => setTermsAccepted(!termsAccepted)}
                activeOpacity={0.8}
              >
                {termsAccepted ? (
                  <CheckSquare size={22} color={COLORS.primary} />
                ) : (
                  <Square size={22} color={COLORS.textTertiary} />
                )}
                <Text style={styles.termsText}>
                  {t('auth.i_agree') || "I agree to the "}{' '}
                  <Text style={styles.linkText}>{t('auth.terms') || "Terms & Conditions"}</Text>
                </Text>
              </TouchableOpacity>
            )}

            {/* Error Message */}
            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            {/* Main Action Button */}
            <PrimaryButton
              title={isRegister ? (t('auth.sign_up') || "Sign Up") : (t('auth.sign_in') || "Sign In")}
              onPress={handleSubmit}
              loading={loading}
              disabled={!isFormValid()}
              style={styles.submitButton}
            />

            {/* Divider */}
            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>{t('auth.or_continue_with') || "Or continue with"}</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Social Buttons */}
            <View style={styles.socialRow}>
              <TouchableOpacity style={styles.socialButton} onPress={handleGoogleSignIn} disabled={loading}>
                <GoogleLogo size={20} />
                <Text style={styles.googleButtonText}>Google</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.socialButton, { opacity: 0.5 }]}
                onPress={handleAppleSignIn}
              >
                <AppleLogo size={20} color={COLORS.textPrimary} />
                <Text style={styles.appleButtonText}>Apple</Text>
              </TouchableOpacity>
            </View>

            {/* Toggle Mode Footer */}
            <View style={styles.footerContainer}>
              <Text style={styles.footerText}>
                {isRegister ? (t('auth.already_have_account') || "Already have an account? ") : (t('auth.dont_have_account') || "Don't have an account? ")}
              </Text>
              <TouchableOpacity onPress={() => setMode(isRegister ? "login" : "register")}>
                <Text style={styles.footerLink}>
                  {isRegister ? (t('auth.sign_in_link') || "Sign In") : (t('auth.create_account_link') || "Create Account")}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Cancel / Back Option */}
            {!isRegister && (
              <TouchableOpacity onPress={() => router.back()} style={styles.cancelButton}>
                <Text style={styles.cancelText}>{t('common.cancel') || "Cancel Sign In"}</Text>
              </TouchableOpacity>
            )}

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </MercuryContainer>
  );
};

export default AuthScreen;

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  logo: {
    marginBottom: 30,
  },
  title: {
    ...TYPOGRAPHY.display,
    fontSize: 28,
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 10,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 30,
  },
  formContainer: {
    width: '100%',
  },
  passwordContainer: {
    position: 'relative',
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    top: 18, // Aligned vertically in the input
    zIndex: 10,
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginBottom: 24,
  },
  forgotText: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 12,
  },
  termsText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    flex: 1,
  },
  linkText: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  errorText: {
    color: COLORS.error,
    textAlign: 'center',
    marginBottom: 16,
  },
  submitButton: {
    marginBottom: 30,
    width: '100%',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  dividerText: {
    marginHorizontal: 16,
    color: COLORS.textSecondary,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  socialRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 40,
  },
  socialButton: {
    width: '48%', // Fixed width for both buttons
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    flexDirection: 'row',
    gap: 10,
  },
  googleButtonText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontFamily: 'Google-Sans',
  },
  appleButtonText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontFamily: 'Apple-Classic',
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  footerText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  footerLink: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  cancelButton: {
    alignItems: 'center',
    marginTop: 10,
  },
  cancelText: {
    color: COLORS.textTertiary,
    fontSize: 13,
  },
});