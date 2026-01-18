import { useWorkoutStore } from "../store/workoutStore";

export const TAB_BAR_HEIGHT = 60;
export const TAB_BAR_BOTTOM_MARGIN = 20;
export const WORKOUT_OVERLAY_HEIGHT = 70;

export const useTabBarInset = () => {
    // Select isMinimized specifically to avoid re-renders on other updates
    const isMinimized = useWorkoutStore(s => s.activeWorkout?.isMinimized);
    const hasActiveWorkout = useWorkoutStore(s => !!s.activeWorkout);

    const baseInset = TAB_BAR_HEIGHT + TAB_BAR_BOTTOM_MARGIN + 10; // Extra 10px buffer
    // Only add overlay height if it is actually visible (minimized)
    const withWorkout = baseInset + WORKOUT_OVERLAY_HEIGHT;

    return (hasActiveWorkout && isMinimized) ? withWorkout : baseInset;
};
