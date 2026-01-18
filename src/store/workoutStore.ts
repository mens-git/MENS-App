import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storage } from '../storage/mmkv';
import { Routine, RoutineExercise } from '../types/routine';
import { WorkoutSetLog } from '../types/workout';

// Define the shape of the Active Workout State
interface ActiveWorkoutState {
    routine: Routine;
    dayIndex: number;
    startTime: number;
    logs: Record<string, WorkoutSetLog[]>; // exerciseId -> sets
    completedSets: Record<string, boolean>; // "exerciseId-setIndex" -> true (Using Record for JSON compatibility)
    isMinimized: boolean;
}

interface WorkoutStore {
    activeWorkout: ActiveWorkoutState | null;

    // Actions
    startWorkout: (routine: Routine, dayIndex: number) => void;
    cancelWorkout: () => void;
    finishWorkout: () => void;

    logSet: (exerciseId: string, setIndex: number, field: "weight" | "reps", value: number) => void;
    toggleSetComplete: (exerciseId: string, setIndex: number) => void;
    addSet: (exerciseId: string) => void;
    removeSet: (exerciseId: string, setIndex: number) => void;

    replaceExercise: (oldExerciseId: string, newExerciseData: { id: string; name: string; targetZone?: any }) => void;
    reorderExercises: (orderedIds: string[]) => void;
    addExerciseToSession: (exercise: RoutineExercise) => void;
    removeExerciseFromSession: (exerciseId: string) => void;

    setIsMinimized: (minimized: boolean) => void;

    // Recovery Action (optional, mostly handled by persist)
    reset: () => void;
}

export const useWorkoutStore = create<WorkoutStore>()(
    persist(
        (set, get) => ({
            activeWorkout: null,

            startWorkout: (routine, dayIndex) => {
                const day = routine.days.find(d => d.dayIndex === dayIndex);
                const initialLogs: Record<string, WorkoutSetLog[]> = {};

                if (day) {
                    day.exercises.forEach(ex => {
                        initialLogs[ex.id] = ex.sets.map((set) => ({
                            setIndex: set.setIndex,
                            weight: set.targetWeight || 0,
                            reps: set.targetReps || 0,
                        }));
                    });
                }

                set({
                    activeWorkout: {
                        routine,
                        dayIndex,
                        startTime: Date.now(),
                        logs: initialLogs,
                        completedSets: {},
                        isMinimized: false,
                    }
                });
            },

            cancelWorkout: () => {
                set({ activeWorkout: null });
                try {
                    // Force clear legacy storage to prevent conflicts
                    storage.delete('active_workout');
                    // Force clear zustand storage to ensure it's dead
                    storage.delete('workout-storage');
                    console.log('[WorkoutStore] Workout cancelled and storage cleared');
                } catch (e) {
                    console.error('Error clearing legacy workout:', e);
                }
            },
            finishWorkout: () => set({ activeWorkout: null }),
            reset: () => set({ activeWorkout: null }),

            logSet: (exerciseId, setIndex, field, value) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const currentSets = state.activeWorkout.logs[exerciseId] || [];
                    const setLoc = currentSets.findIndex(s => s.setIndex === setIndex);

                    if (setLoc === -1) return state;

                    // Immutable update of the specific set
                    const newSets = [...currentSets];
                    newSets[setLoc] = { ...newSets[setLoc], [field]: value };

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            logs: {
                                ...state.activeWorkout.logs,
                                [exerciseId]: newSets
                            }
                        }
                    };
                });
            },

            toggleSetComplete: (exerciseId, setIndex) => {
                set((state) => {
                    if (!state.activeWorkout) return state;
                    const key = `${exerciseId}-${setIndex}`;
                    const isCompleted = !!state.activeWorkout.completedSets[key];

                    const newCompleted = { ...state.activeWorkout.completedSets };
                    if (isCompleted) {
                        delete newCompleted[key];
                    } else {
                        newCompleted[key] = true;
                    }

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            completedSets: newCompleted
                        }
                    };
                });
            },

            addSet: (exerciseId) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const currentSets = state.activeWorkout.logs[exerciseId] || [];
                    const nextIndex = currentSets.length > 0
                        ? Math.max(...currentSets.map(s => s.setIndex)) + 1
                        : 1;

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            logs: {
                                ...state.activeWorkout.logs,
                                [exerciseId]: [...currentSets, { setIndex: nextIndex, weight: 0, reps: 0 }]
                            }
                        }
                    };
                });
            },

            removeSet: (exerciseId, setIndex) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const currentSets = state.activeWorkout.logs[exerciseId] || [];

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            logs: {
                                ...state.activeWorkout.logs,
                                [exerciseId]: currentSets.filter(s => s.setIndex !== setIndex)
                            }
                        }
                    };
                });
            },

            replaceExercise: (oldExerciseId, newExerciseData) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const updatedRoutine = { ...state.activeWorkout.routine };
                    const days = [...updatedRoutine.days];
                    const dayIndexInRoutine = days.findIndex(d => d.dayIndex === state.activeWorkout!.dayIndex);

                    if (dayIndexInRoutine === -1) return state;

                    const updatedDay = { ...days[dayIndexInRoutine] };
                    const exercises = [...updatedDay.exercises];
                    const exerciseIndex = exercises.findIndex(e => e.id === oldExerciseId);

                    if (exerciseIndex === -1) return state;

                    // Update exercise details
                    exercises[exerciseIndex] = {
                        ...exercises[exerciseIndex],
                        name: newExerciseData.name,
                        exerciseId: newExerciseData.id,
                        targetZone: newExerciseData.targetZone,
                    };

                    updatedDay.exercises = exercises;
                    days[dayIndexInRoutine] = updatedDay;
                    updatedRoutine.days = days;

                    // Reset logs but keep structure
                    const oldLogs = state.activeWorkout.logs[oldExerciseId] || [];
                    const newLogs = oldLogs.map(log => ({
                        ...log,
                        weight: 0,
                        reps: 0
                    }));

                    // Clear completion status
                    const newCompleted = { ...state.activeWorkout.completedSets };
                    oldLogs.forEach(log => {
                        delete newCompleted[`${oldExerciseId}-${log.setIndex}`];
                    });

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            routine: updatedRoutine,
                            logs: {
                                ...state.activeWorkout.logs,
                                [oldExerciseId]: newLogs
                            },
                            completedSets: newCompleted
                        }
                    };
                });
            },

            reorderExercises: (orderedIds) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const updatedRoutine = { ...state.activeWorkout.routine };
                    const days = [...updatedRoutine.days];
                    const dayIndexInRoutine = days.findIndex(d => d.dayIndex === state.activeWorkout!.dayIndex);

                    if (dayIndexInRoutine === -1) return state;

                    const updatedDay = { ...days[dayIndexInRoutine] };
                    const currentExercises = [...updatedDay.exercises];

                    const exerciseMap = new Map(currentExercises.map(e => [e.id, e]));
                    const reorderedExercises = orderedIds
                        .map(id => exerciseMap.get(id))
                        .filter((e): e is RoutineExercise => e !== undefined);

                    updatedDay.exercises = reorderedExercises;
                    days[dayIndexInRoutine] = updatedDay;
                    updatedRoutine.days = days;

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            routine: updatedRoutine
                        }
                    };
                });
            },

            addExerciseToSession: (exercise) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const updatedRoutine = { ...state.activeWorkout.routine };
                    const days = [...updatedRoutine.days];
                    const dayIndexInRoutine = days.findIndex(d => d.dayIndex === state.activeWorkout!.dayIndex);

                    if (dayIndexInRoutine === -1) return state;

                    const updatedDay = { ...days[dayIndexInRoutine] };
                    updatedDay.exercises = [...updatedDay.exercises, exercise];

                    days[dayIndexInRoutine] = updatedDay;
                    updatedRoutine.days = days;

                    const initialLogs = exercise.sets.map((set) => ({
                        setIndex: set.setIndex,
                        weight: set.targetWeight || 0,
                        reps: set.targetReps || 0,
                    }));

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            routine: updatedRoutine,
                            logs: {
                                ...state.activeWorkout.logs,
                                [exercise.id]: initialLogs
                            }
                        }
                    };
                });
            },

            removeExerciseFromSession: (exerciseId) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const newLogs = { ...state.activeWorkout.logs };
                    delete newLogs[exerciseId];

                    const newCompleted = { ...state.activeWorkout.completedSets };
                    Object.keys(newCompleted).forEach(key => {
                        if (key.startsWith(`${exerciseId}-`)) {
                            delete newCompleted[key];
                        }
                    });

                    const updatedRoutine = { ...state.activeWorkout.routine };
                    const days = [...updatedRoutine.days];
                    const dayIndex = days.findIndex(d => d.dayIndex === state.activeWorkout!.dayIndex);

                    if (dayIndex >= 0) {
                        const updatedDay = { ...days[dayIndex] };
                        updatedDay.exercises = updatedDay.exercises.filter(ex => ex.id !== exerciseId);
                        days[dayIndex] = updatedDay;
                        updatedRoutine.days = days;
                    }

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            routine: updatedRoutine,
                            logs: newLogs,
                            completedSets: newCompleted
                        }
                    };
                });
            },

            setIsMinimized: (minimized) => {
                set((state) => {
                    if (!state.activeWorkout || state.activeWorkout.isMinimized === minimized) return state;
                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            isMinimized: minimized
                        }
                    };
                });
            },

        }),
        {
            name: 'workout-storage', // key in MMKV
            storage: createJSONStorage(() => ({
                setItem: (name, value) => storage.set(name, value),
                getItem: (name) => storage.getString(name) || null,
                removeItem: (name) => storage.delete(name),
            })),
        }
    )
);
