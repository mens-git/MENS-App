import { useEffect, useState } from 'react';
import { useWorkoutStore } from '../store/workoutStore';

export const useWorkoutTimer = () => {
    const startTime = useWorkoutStore(s => s.activeWorkout?.startTime);
    const accumulatedTime = useWorkoutStore(s => s.activeWorkout?.accumulatedTime) || 0;
    const isPaused = useWorkoutStore(s => s.activeWorkout?.isPaused) || false;
    const [elapsedTime, setElapsedTime] = useState(0);

    useEffect(() => {
        if (isPaused) {
            setElapsedTime(accumulatedTime);
            return;
        }

        if (!startTime) {
            // Should be 0, but if we have accumulatedTime, show that.
            setElapsedTime(accumulatedTime);
            return;
        }

        // Immediate update
        const updateTimer = () => {
            const currentSegment = Math.floor((Date.now() - startTime) / 1000);
            setElapsedTime(accumulatedTime + currentSegment);
        };

        updateTimer();

        const interval = setInterval(updateTimer, 1000);

        return () => clearInterval(interval);
    }, [startTime, accumulatedTime, isPaused]);

    return elapsedTime;
};
