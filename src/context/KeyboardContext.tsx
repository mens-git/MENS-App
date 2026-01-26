import React, { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { Keyboard } from 'react-native';

type KeyboardType = 'weight' | 'reps';

// Context 1: Actions & Stable State (Low Frequency Updates)
interface KeyboardActionsType {
    isVisible: boolean;
    activeInputId: string | null;
    activeType: KeyboardType;
    openKeyboard: (id: string, initialValue: string, type: KeyboardType, onUpdate: (val: string, rpe: number | null) => void, onNext?: () => void) => void;
    closeKeyboard: () => void;
    updateValue: (val: string) => void;
    updateRpe: (rpe: number | null) => void;
    onNext: (() => void) | null;
}

// Context 2: Volatile Data (High Frequency Updates - only for Keyboard UI)
interface KeyboardValueType {
    activeValue: string;
    activeRpe: number | null;
}

const KeyboardActionsContext = createContext<KeyboardActionsType | undefined>(undefined);
const KeyboardValueContext = createContext<KeyboardValueType | undefined>(undefined);

export const KeyboardProvider = ({ children }: { children: ReactNode }) => {
    // Stable State
    const [isVisible, setIsVisible] = useState(false);
    const [activeInputId, setActiveInputId] = useState<string | null>(null);
    const [activeType, setActiveType] = useState<KeyboardType>('weight');
    const [onNextCallback, setOnNextCallback] = useState<(() => void) | null>(null);
    const [updateCallback, setUpdateCallback] = useState<((val: string, rpe: number | null) => void) | null>(null);

    // Volatile State
    const [activeValue, setActiveValue] = useState("");
    const [activeRpe, setActiveRpe] = useState<number | null>(null);

    const openKeyboard = useCallback((
        id: string,
        initialValue: string,
        type: KeyboardType,
        onUpdate: (val: string, rpe: number | null) => void,
        onNext?: () => void
    ) => {
        Keyboard.dismiss();

        // Parse initial value
        let val = initialValue;
        let rpeValue: number | null = null;
        if (initialValue.includes('@')) {
            const parts = initialValue.split('@');
            val = parts[0].trim();
            rpeValue = parseFloat(parts[1]?.trim()) || null;
        }

        // Batch updates where possible (React 18 auto-batches, but intent is clear)
        setActiveInputId(id);
        setActiveValue(val === "0" ? "" : val);
        setActiveRpe(rpeValue);
        setActiveType(type);
        setUpdateCallback(() => onUpdate);
        setOnNextCallback(() => onNext || null);
        setIsVisible(true);
    }, []);

    const closeKeyboard = useCallback(() => {
        setIsVisible(false);
        setActiveInputId(null);
        setUpdateCallback(null);
        setActiveRpe(null);
        Keyboard.dismiss();
    }, []);

    // These update the Volatile State
    const updateValue = useCallback((val: string) => {
        setActiveValue(val);
        // We use the Ref-like pattern for callback to avoid dependency loops if we were inside useEffect
        // But here we rely on closure or state. 
        // CAUTION: 'updateCallback' state might be stale if closure captures it? 
        // 'setUpdateCallback' updates the generic state. 
        // To ensure we get the CURRENT callback, we should use a Ref for the callback or rely on the fact 
        // that 'updateValue' is recreated when 'updateCallback' changes.
        // However, 'updateCallback' changes only on Open.
    }, []);

    const updateRpe = useCallback((rpe: number | null) => {
        setActiveRpe(rpe);
    }, []);

    // Effect to trigger the External Callback when Volatile State changes. 
    // We do this inside a useEffect to sync 'outside' world, or we can do it in the setter functions.
    // Doing it in setter functions (updateValue) is faster / more synchronous.
    // However, 'updateValue' needs to know 'activeRpe' and vice-versa.
    // If we use 'activeRpe' in 'updateValue' dependency array, 'updateValue' changes often.
    // Let's use Refs for the values to access them in the handlers without recreating handlers.

    // BETTER APPROACH: Just trigger callback in the same place we set state.
    // But we need the 'other' value.
    // We can pass `val` and `activeRpe`. But `activeRpe` is state.

    // Solution: wrapper functions that access current state via setState callback? No, that's for setting.
    // We will use the direct approach:
    // When updateValue(val) is called, we call callback(val, activeRpe).
    // BUT 'activeRpe' might be stale in the closure.
    // So 'updateValue' must depend on 'activeRpe'.
    // This makes 'updateValue' change every time RPE changes. That's rare (RPE changes rarely).
    // Similar for 'updateRpe' depending on 'activeValue'. 'activeValue' changes OFTEN.
    // So 'updateRpe' would change OFTEN. That's bad for consumers of 'updateRpe'.

    // OPTIMIZATION: Use Refs for current values.
    const activeValueRef = React.useRef(activeValue);
    const activeRpeRef = React.useRef(activeRpe);
    const updateCallbackRef = React.useRef(updateCallback);

    React.useEffect(() => { activeValueRef.current = activeValue; }, [activeValue]);
    React.useEffect(() => { activeRpeRef.current = activeRpe; }, [activeRpe]);
    React.useEffect(() => { updateCallbackRef.current = updateCallback; }, [updateCallback]);

    const updateValueOptimized = useCallback((val: string) => {
        setActiveValue(val);
        if (updateCallbackRef.current) {
            updateCallbackRef.current(val, activeRpeRef.current);
        }
    }, []);

    const updateRpeOptimized = useCallback((rpe: number | null) => {
        setActiveRpe(rpe);
        if (updateCallbackRef.current) {
            updateCallbackRef.current(activeValueRef.current, rpe);
        }
    }, []);

    const actionsValue = useMemo(() => ({
        isVisible,
        activeInputId,
        activeType,
        openKeyboard,
        closeKeyboard,
        updateValue: updateValueOptimized,
        updateRpe: updateRpeOptimized,
        onNext: onNextCallback
    }), [isVisible, activeInputId, activeType, openKeyboard, closeKeyboard, updateValueOptimized, updateRpeOptimized, onNextCallback]);

    const dataValue = useMemo(() => ({
        activeValue,
        activeRpe
    }), [activeValue, activeRpe]);

    return (
        <KeyboardActionsContext.Provider value={actionsValue}>
            <KeyboardValueContext.Provider value={dataValue}>
                {children}
            </KeyboardValueContext.Provider>
        </KeyboardActionsContext.Provider>
    );
};

// CONSUMER HOOKS

// For Inputs (Stable - doesn't re-render on typing)
export const useKeyboard = () => {
    const context = useContext(KeyboardActionsContext);
    if (!context) {
        throw new Error('useKeyboard must be used within a KeyboardProvider');
    }
    // We mock the old interface for compatibility, but omitting activeValue/Rpe meant for display
    // Consumers needing those should use useKeyboardState
    return {
        ...context,
        // Fallbacks if some component strictly destructured them (though they should not rely on them for high-freq updates)
        activeValue: "",
        activeRpe: null,
    };
};

// For Keyboard UI (Volatile - re-renders on typing)
export const useKeyboardState = () => {
    const context = useContext(KeyboardValueContext);
    const actions = useContext(KeyboardActionsContext);

    if (!context || !actions) {
        throw new Error('useKeyboardState must be used within a KeyboardProvider');
    }

    return {
        ...actions,
        ...context
    };
};
