import { Unsubscribe } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { WorkoutService } from '../services/workoutService';
import { WorkoutSession } from '../types/workout';

export function useRecentWorkouts(limitCount: number = 10) {
    const { user } = useAuth();
    const [recentSessions, setRecentSessions] = useState<WorkoutSession[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        const userId = user?.uid;

        if (!userId) {
            setRecentSessions([]);
            setLoading(false);
            return;
        }

        // Optimistic Load
        try {
            const localData = WorkoutService.getLocalRecentlySessions(userId);
            if (localData && localData.length > 0) {
                setRecentSessions(localData);
            }
        } catch (e) {
            console.warn("Failed to load local sessions optimistically");
        }

        setLoading(true);
        let unsubscribe: Unsubscribe | undefined;

        try {
            unsubscribe = WorkoutService.subscribeToRecentSessions(userId, limitCount, (data) => {
                setRecentSessions(data);
                setLoading(false);
            });
        } catch (err) {
            console.error("Error subscribing to recent sessions:", err);
            setError(err instanceof Error ? err : new Error('Unknown error'));
            setLoading(false);
        }

        return () => {
            if (unsubscribe) {
                unsubscribe();
            }
        };
    }, [user?.uid, limitCount]);

    return { recentSessions, loading, error };
}
