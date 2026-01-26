import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../theme/theme';
import { Skeleton, SkeletonStatCard } from '../common/Skeleton';

export const SkeletonHome: React.FC = () => {
    const insets = useSafeAreaInsets();
    const TAB_BAR_HEIGHT = 80;

    return (
        <View style={[styles.container, { paddingTop: 80 + insets.top, paddingBottom: TAB_BAR_HEIGHT }]}>
            <View style={styles.content}>

                {/* Greeting */}
                <View style={{ marginBottom: 32 }}>
                    <Skeleton width={180} height={32} />
                    <Skeleton width={120} height={32} style={{ marginTop: 8 }} />
                </View>

                {/* Hero Section (Rest Day / No Routine / Next Workout) */}
                <View style={{ marginBottom: 48 }}>
                    <View style={styles.heroCard}>
                        <Skeleton width={48} height={48} borderRadius={24} />
                        <View style={{ flex: 1, marginLeft: 16 }}>
                            <Skeleton width={150} height={20} />
                            <Skeleton width="90%" height={14} style={{ marginTop: 8 }} />
                        </View>
                    </View>
                </View>

                {/* Stats Grid */}
                <View style={{ marginBottom: 48 }}>
                    <View style={styles.statsGrid}>
                        <SkeletonStatCard />
                        <SkeletonStatCard />
                    </View>
                </View>

                {/* Recent Workouts Title */}
                <View style={{ marginBottom: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Skeleton width={140} height={24} />
                    <Skeleton width={60} height={20} />
                </View>

                {/* Recent Workouts List (Fake lines) */}
                <View>
                    <View style={styles.workoutItem}>
                        <Skeleton width={40} height={40} borderRadius={8} />
                        <View style={{ marginLeft: 12, flex: 1 }}>
                            <Skeleton width={120} height={16} />
                            <Skeleton width={80} height={12} style={{ marginTop: 6 }} />
                        </View>
                    </View>
                </View>

            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    content: {
        paddingHorizontal: 24,
    },
    heroCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    statsGrid: {
        flexDirection: "row",
        gap: 12,
    },
    workoutItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    }
});
