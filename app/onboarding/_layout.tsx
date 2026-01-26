import { Stack } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MercuryContainer } from '../../src/components/ui/LiquidMercuryBackground';
import { COLORS } from '../../src/theme/theme';

export default function OnboardingLayout() {
    return (
        <View style={styles.container}>
            {/* Background Layer */}
            <MercuryContainer style={StyleSheet.absoluteFill} />

            {/* Dark Overlay for "even more opaque" look */}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'black', opacity: 0.5 }]} pointerEvents="none" />

            {/* Content Layer */}
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: 'transparent' }, // Important: Transparent content to see background
                    animation: 'fade',
                    animationDuration: 400,
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background, // Fallback
    },
});
