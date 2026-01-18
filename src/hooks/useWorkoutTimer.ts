import { useEffect, useState } from 'react';
import { useWorkoutStore } from '../store/workoutStore';

export const useWorkoutTimer = () => {
    const startTime = useWorkoutStore(s => s.activeWorkout?.startTime);
    const [elapsedTime, setElapsedTime] = useState(0);

    useEffect(() => {
        if (!startTime) {
            setElapsedTime(0);
            return;
        }

        // Immediate update
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));

        const interval = setInterval(() => {
            setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
        }, 1000);

        return () => clearInterval(interval);
    }, [startTime]);

    return elapsedTime;
};
