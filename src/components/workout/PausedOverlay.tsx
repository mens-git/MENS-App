import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { COLORS } from '../../theme/theme';

export const PausedOverlay: React.FC = () => {
    const { t } = useTranslation();

    return (
        <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(200)}
            style={styles.container}
        >
            <Text style={styles.text}>{t('train.routine_paused') || "La rutina está en pausa"}</Text>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999, // Ensure it covers everything below header (header is zIndex 10 usually, need to check hierarchy)
    },
    text: {
        color: COLORS.textInverse,
        fontSize: 20, // Clean, readable
        fontWeight: '600',
    }
});
