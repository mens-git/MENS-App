
import Toast from 'react-native-toast-message';

type ToastType = 'success' | 'error' | 'info' | 'warning';

/**
 * Intelligent Toast Helper
 * Automatically calculates the optimal display duration based on text length.
 */
const showSmartToast = (type: ToastType, title: string, message?: string) => {
    const fullText = `${title} ${message || ''}`;
    const wordCount = fullText.split(/\s+/).length;

    // Calculation logic
    const baseTime = 1500;
    const timePerWord = 300;

    // Bounds: Min 2.5s, Max 6s
    let duration = Math.min(Math.max(baseTime + (wordCount * timePerWord), 2500), 6000);

    Toast.show({
        type: type,
        text1: title,
        text2: message,
        visibilityTime: duration,
        autoHide: true,
        topOffset: 60,
    });
};

// Export an object compatible with previous usage (showToast.success, etc.)
export const showToast = {
    success: (title: string, message?: string) => showSmartToast('success', title, message),
    error: (title: string, message?: string) => showSmartToast('error', title, message),
    info: (title: string, message?: string) => showSmartToast('info', title, message),
    warning: (title: string, message?: string) => showSmartToast('warning', title, message),
    // Fallback for direct usage just in case: showToast('type', ...) would fail with this object structure, 
    // but TS would complain anyway. This restores the method calls.
};
