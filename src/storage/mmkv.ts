
// Strict MMKV Storage Adapter with In-Memory Fallback
// This approach ensures the app works in Expo Go (non-persistent) and Dev Builds (persistent)


interface StorageAdapter {
    set: (key: string, value: string) => void;
    getString: (key: string) => string | undefined;
    delete: (key: string) => void;
    clearAll: () => void;
}

let storage!: StorageAdapter;

try {
    // Try to import the MMKV module
    const mmkvModule = require('react-native-mmkv');

    let mmkv: any = null;

    // MMKV v4.x with Nitro uses createMMKV()
    if (typeof mmkvModule.createMMKV === 'function') {
        mmkv = mmkvModule.createMMKV();
        console.log('[Storage] MMKV initialized via createMMKV (Nitro Mode)');
    }
    // MMKV v3.x uses new MMKV()
    else if (mmkvModule.MMKV) {
        mmkv = new mmkvModule.MMKV();
        console.log('[Storage] MMKV initialized via new MMKV() (Standard Mode)');
    }
    // Some versions export default
    else if (mmkvModule.default) {
        mmkv = new mmkvModule.default();
        console.log('[Storage] MMKV initialized via default export');
    }

    if (mmkv) {
        // MMKV v4 Nitro uses different method names
        const hasDelete = typeof mmkv.delete === 'function';
        const hasRemove = typeof mmkv.remove === 'function';

        storage = {
            set: (key, value) => mmkv.set(key, value),
            getString: (key) => mmkv.getString(key),
            delete: (key) => {
                if (hasDelete) {
                    mmkv.delete(key);
                } else if (hasRemove) {
                    mmkv.remove(key);
                } else {
                    // Workaround: set to empty then clear
                    console.warn('[Storage] No delete method available, setting key to empty');
                    mmkv.set(key, '');
                }
            },
            clearAll: () => {
                if (typeof mmkv.clearAll === 'function') {
                    mmkv.clearAll();
                }
            },
        };
    } else {
        throw new Error('Could not initialize MMKV with any known pattern');
    }
} catch (e) {
    console.warn('[Storage] MMKV native initialization failed. Using in-memory fallback.');
    console.warn('[Storage] For persistent storage, use a Development Build (not Expo Go).');

    // In-Memory Fallback - works in Expo Go but data is not persisted
    const memoryStore = new Map<string, string>();
    storage = {
        set: (key, value) => memoryStore.set(key, value),
        getString: (key) => memoryStore.get(key),
        delete: (key) => { memoryStore.delete(key); },
        clearAll: () => memoryStore.clear(),
    };
}

// Export storage for use in QueryContext and elsewhere
export { storage };

export const MMKVStorage = {
    setItem: (key: string, value: any) => {
        try {
            storage.set(key, JSON.stringify(value));
        } catch (e) {
            console.error('Storage setItem error', e);
        }
    },
    getItem: <T>(key: string): T | null => {
        try {
            const value = storage.getString(key);
            return value ? JSON.parse(value) : null;
        } catch (e) {
            console.error('Storage getItem error', e);
            return null;
        }
    },
    removeItem: (key: string) => {
        try {
            storage.delete(key);
        } catch (e) {
            console.error('Storage removeItem error', e);
        }
    },
    clearAll: () => {
        try {
            storage.clearAll();
        } catch (e) {
            console.error('Storage clearAll error', e);
        }
    }
};

// Workout-specific storage helpers
const ACTIVE_WORKOUT_KEY = 'active_workout';

export const workoutStorage = {
    saveActiveWorkout: (workout: any) => {
        if (!workout) {
            storage.delete(ACTIVE_WORKOUT_KEY);
            return;
        }
        try {
            // Convert Set to Array for JSON serialization
            const serializable = {
                ...workout,
                completedSets: Array.from(workout.completedSets || [])
            };
            storage.set(ACTIVE_WORKOUT_KEY, JSON.stringify(serializable));
        } catch (e) {
            console.error('Storage saveActiveWorkout error', e);
        }
    },
    getActiveWorkout: (): any | null => {
        try {
            const value = storage.getString(ACTIVE_WORKOUT_KEY);
            if (!value) return null;
            const parsed = JSON.parse(value);
            // Convert Array back to Set
            return {
                ...parsed,
                completedSets: new Set(parsed.completedSets || [])
            };
        } catch (e) {
            console.error('Storage getActiveWorkout error', e);
            return null;
        }
    },
    clearActiveWorkout: () => {
        try {
            storage.delete(ACTIVE_WORKOUT_KEY);
        } catch (e) {
            console.error('Storage clearActiveWorkout error', e);
        }
    }
};
