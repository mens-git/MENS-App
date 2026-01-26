import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storage } from '../storage/mmkv';
import { Routine, RoutineExercise, SetType } from '../types/routine';
import { WorkoutSetLog } from '../types/workout';

// Define the shape of the Active Workout State
interface ActiveWorkoutState {
    routine: Routine;
    dayIndex: number;
    startTime: number;
    logs: Record<string, WorkoutSetLog[]>; // exerciseId -> sets
    completedSets: Record<string, boolean>; // "exerciseId-setIndex" -> true
    exerciseStates: Record<string, { isRangeMode: boolean }>; // UI state persistence (e.g. range mode)
    isMinimized: boolean;
    isPaused: boolean; // NEW
    accumulatedTime: number; // NEW: seconds accumulated before current pause/segment
    rpeEnabled: boolean; // NEW: Global toggle for RPE tracking
}

interface WorkoutStore {
    activeWorkout: ActiveWorkoutState | null;

    // Actions
    startWorkout: (routine: Routine, dayIndex: number) => void;
    cancelWorkout: () => void;
    finishWorkout: () => void;

    logSet: (exerciseId: string, setIndex: number, field: "weight" | "reps" | "repsTop" | "rpe", value: number | undefined | null) => void;
    updateSetType: (exerciseId: string, setIndex: number, type: SetType) => void;
    toggleExerciseRangeMode: (exerciseId: string) => void; // NEW ACTION
    toggleSetComplete: (exerciseId: string, setIndex: number) => void;
    addSet: (exerciseId: string) => void;
    removeSet: (exerciseId: string, setIndex: number) => void;

    replaceExercise: (oldExerciseId: string, newExerciseData: { id: string; name: string; targetZone?: any }) => void;
    reorderExercises: (orderedIds: string[]) => void;
    addExerciseToSession: (exercise: RoutineExercise) => void;
    removeExerciseFromSession: (exerciseId: string) => void;

    setIsMinimized: (minimized: boolean) => void;
    pauseWorkout: () => void; // NEW
    resumeWorkout: () => void; // NEW
    toggleRpeEnabled: () => void; // NEW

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
                        initialLogs[ex.id] = ex.sets.map((set) => {
                            const tr = set.targetReps || "";
                            let r = 0;
                            let rt: number | undefined;
                            if (tr.includes('-')) {
                                const parts = tr.split('-');
                                r = parseFloat(parts[0]) || 0;
                                rt = parseFloat(parts[1]);
                            } else {
                                r = parseFloat(tr) || 0;
                            }

                            return {
                                setIndex: set.setIndex,
                                weight: 0, // Start empty (user sees placeholder)
                                reps: 0,   // Start empty (user sees placeholder)
                                repsTop: undefined,
                                type: set.type || 'normal',
                            };
                        });
                    });
                }

                set({
                    activeWorkout: {
                        routine,
                        dayIndex,
                        startTime: Date.now(),
                        logs: initialLogs,
                        completedSets: {},
                        exerciseStates: {}, // Init empty
                        isMinimized: false,
                        isPaused: false,
                        accumulatedTime: 0,
                        rpeEnabled: false,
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

            pauseWorkout: () => {
                set((state) => {
                    if (!state.activeWorkout || state.activeWorkout.isPaused) return state;
                    const now = Date.now();
                    const currentSegmentDuration = Math.floor((now - state.activeWorkout.startTime) / 1000); // seconds
                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            isPaused: true,
                            accumulatedTime: state.activeWorkout.accumulatedTime + currentSegmentDuration,
                            startTime: 0 // Invalidate start time while paused
                        }
                    };
                });
            },

            resumeWorkout: () => {
                set((state) => {
                    if (!state.activeWorkout || !state.activeWorkout.isPaused) return state;
                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            isPaused: false,
                            startTime: Date.now() // Start new segment from NOW
                        }
                    };
                });
            },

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

            updateSetType: (exerciseId, setIndex, type) => {
                set((state) => {
                    if (!state.activeWorkout) return state;

                    const currentSets = state.activeWorkout.logs[exerciseId] || [];
                    const setLoc = currentSets.findIndex(s => s.setIndex === setIndex);

                    if (setLoc === -1) return state;

                    const newSets = [...currentSets];
                    newSets[setLoc] = { ...newSets[setLoc], type };

                    // SORTING LOGIC: Warmup first, then Normal. Stable sort by setIndex.
                    newSets.sort((a, b) => {
                        const typeScore = (type: string | undefined) => type === 'warmup' ? 0 : 1;
                        const scoreA = typeScore(a.type);
                        const scoreB = typeScore(b.type);

                        if (scoreA !== scoreB) return scoreA - scoreB;
                        return a.setIndex - b.setIndex;
                    });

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

            toggleExerciseRangeMode: (exerciseId) => {
                set((state) => {
                    if (!state.activeWorkout) return state;
                    const resultState = state.activeWorkout.exerciseStates || {}; // Safety check
                    const currentExerciseState = resultState[exerciseId] || { isRangeMode: false };

                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            exerciseStates: {
                                ...resultState,
                                [exerciseId]: {
                                    ...currentExerciseState,
                                    isRangeMode: !currentExerciseState.isRangeMode
                                }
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

                    // New sets are 'normal' by default. We append them, but to be safe we sort.
                    // Usually appending a 'normal' set to a list that is already [Warmups, Normals] maintains order.
                    const newSet = { setIndex: nextIndex, weight: 0, reps: 0, type: 'normal' as const };
                    const newSets = [...currentSets, newSet];

                    // Re-sort just in case
                    newSets.sort((a, b) => {
                        const typeScore = (type: string | undefined) => type === 'warmup' ? 0 : 1;
                        if (typeScore(a.type) !== typeScore(b.type)) return typeScore(a.type) - typeScore(b.type);
                        return a.setIndex - b.setIndex;
                    });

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

                    const initialLogs = exercise.sets.map((set) => {
                        const tr = set.targetReps || "";
                        let r = 0;
                        let rt: number | undefined;
                        if (tr.includes('-')) {
                            const parts = tr.split('-');
                            r = parseFloat(parts[0]) || 0;
                            rt = parseFloat(parts[1]);
                        } else {
                            r = parseFloat(tr) || 0;
                        }

                        return {
                            setIndex: set.setIndex,
                            weight: set.targetWeight || 0,
                            reps: r,
                            repsTop: rt,
                            type: set.type || 'normal',
                        };
                    });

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

            toggleRpeEnabled: () => {
                set((state) => {
                    if (!state.activeWorkout) return state;
                    return {
                        activeWorkout: {
                            ...state.activeWorkout,
                            rpeEnabled: !state.activeWorkout.rpeEnabled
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
