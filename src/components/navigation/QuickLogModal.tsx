import { BlurView } from 'expo-blur';
import { Dumbbell, Ruler, Utensils, X } from 'lucide-react-native';
import React, { useEffect } from 'react';
import { Dimensions, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming
} from 'react-native-reanimated';
import { COLORS } from '../../theme/theme';
import { MensHaptics } from '../../utils/haptics';

interface QuickLogModalProps {
    visible: boolean;
    onClose: () => void;
    onSelectAction: (action: string) => void;
}

const { width } = Dimensions.get('window');

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
    visible,
    onClose,
    onSelectAction
}) => {
    const opacity = useSharedValue(0);
    const scale = useSharedValue(0.8);
    const translateY = useSharedValue(50);

    useEffect(() => {
        if (visible) {
            opacity.value = withTiming(1, { duration: 200 });
            scale.value = withSpring(1);
            translateY.value = withSpring(0);
            MensHaptics.light();
        } else {
            opacity.value = withTiming(0, { duration: 200 });
            scale.value = withTiming(0.8);
            translateY.value = withTiming(50);
        }
    }, [visible]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ scale: scale.value }, { translateY: translateY.value }]
    }));

    const handleAction = (action: string) => {
        MensHaptics.selection();
        onSelectAction(action);
        // Don't close immediately here, let the parent handle navigation then close
        // or close immediately depending on desired flow. 
        // For now we just pass the action up.
        onClose();
    };

    if (!visible) return null;

    return (
        <Modal
            transparent
            visible={visible}
            animationType="none"
            onRequestClose={onClose}
        >
            <View style={styles.container}>
                <TouchableOpacity
                    style={StyleSheet.absoluteFill}
                    activeOpacity={1}
                    onPress={onClose}
                >
                    <BlurView intensity={20} style={StyleSheet.absoluteFill} tint="dark" />
                </TouchableOpacity>

                <Animated.View style={[styles.content, animatedStyle]}>
                    <BlurView intensity={80} tint="dark" style={styles.menuContainer}>
                        <Text style={styles.title}>Quick Log</Text>

                        <View style={styles.grid}>
                            <QuickAction
                                icon={Dumbbell}
                                label="Workout"
                                color="#4ade80" // Green
                                delay={0}
                                onPress={() => handleAction('workout')}
                            />
                            <QuickAction
                                icon={Utensils}
                                label="Meal"
                                color="#facc15" // Yellow
                                delay={50}
                                onPress={() => handleAction('meal')}
                            />
                            <QuickAction
                                icon={Ruler}
                                label="Body Stats"
                                color="#60a5fa" // Blue
                                delay={100}
                                onPress={() => handleAction('stats')}
                            />
                        </View>

                        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                            <X size={24} color={COLORS.textSecondary} />
                        </TouchableOpacity>
                    </BlurView>
                </Animated.View>
            </View>
        </Modal>
    );
};

const QuickAction = ({ icon: Icon, label, color, onPress, delay }: any) => {
    return (
        <TouchableOpacity style={styles.actionItem} onPress={onPress}>
            <View style={[styles.iconCircle, { backgroundColor: color + '20' }]}>
                <Icon size={28} color={color} />
            </View>
            <Text style={styles.actionLabel}>{label}</Text>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: 100, // Above the tab bar
    },
    content: {
        width: width - 40,
        alignItems: 'center',
    },
    menuContainer: {
        width: '100%',
        padding: 24,
        borderRadius: 30,
        backgroundColor: 'rgba(20, 20, 25, 0.7)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        overflow: 'hidden',
        alignItems: 'center',
    },
    title: {
        fontSize: 18,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginBottom: 24,
        letterSpacing: 0.5,
    },
    grid: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        width: '100%',
        marginBottom: 10,
    },
    actionItem: {
        alignItems: 'center',
        gap: 8,
    },
    iconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 4,
    },
    actionLabel: {
        fontSize: 12,
        color: COLORS.textSecondary,
        fontWeight: '500',
    },
    closeButton: {
        marginTop: 20,
        padding: 10,
    }
});
