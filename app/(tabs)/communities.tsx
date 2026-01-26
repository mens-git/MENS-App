import { Globe } from "lucide-react-native";
import React, { memo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AnimatedCard,
  AnimatedPopIn,
  AnimatedSection,
} from "../../src/components/common/Animations";
import { PrimaryButton } from "../../src/components/common/PrimaryButton";
import { COLORS } from "../../src/theme/theme";
import { showToast } from "../../src/utils/toast";

const CommunitiesScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const handleNotifyMe = () => {
    // You might want to update this translation key later or use a generic one
    showToast.success("You will be notified when Explore launches!");
  };

  return (
    <View style={styles.container}>

      <View style={[styles.content, { paddingTop: 80 + insets.top }]}>
        {/* Icon */}
        <AnimatedPopIn delay={0}>
          <View style={styles.iconContainer}>
            <Globe size={80} color={COLORS.primary} strokeWidth={1.5} />
          </View>
        </AnimatedPopIn>

        {/* Main Message */}
        <AnimatedCard delay={100}>
          <Text style={styles.mainText}>Explore the Ecosystem</Text>
        </AnimatedCard>

        {/* Secondary Message */}
        <AnimatedCard delay={200}>
          <Text style={styles.secondaryText}>
            Connect with the community, discover new workouts, and access the MENS Marketplace.
          </Text>
        </AnimatedCard>

        {/* CTA Button */}
        <AnimatedSection delay={400}>
          <View style={styles.buttonContainer}>
            <PrimaryButton
              title="Notify Me"
              onPress={handleNotifyMe}
            />
          </View>
        </AnimatedSection>
      </View>
    </View>
  );
};

export default memo(CommunitiesScreen);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  iconContainer: {
    marginBottom: 32,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  mainText: {
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.textPrimary,
    textAlign: "center",
    marginBottom: 16,
  },
  secondaryText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginBottom: 40,
    lineHeight: 24,
  },
  buttonContainer: {
    width: "100%",
    maxWidth: 300,
  },
});
