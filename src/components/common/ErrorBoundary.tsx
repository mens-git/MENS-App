import { TriangleAlert } from 'lucide-react-native';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, TYPOGRAPHY } from '../../theme/theme';
import { PrimaryButton } from './PrimaryButton';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
    }

    public resetError = () => {
        this.setState({ hasError: false, error: null });
    };

    public render() {
        if (this.state.hasError) {
            return (
                <View style={styles.container}>
                    <TriangleAlert size={64} color={COLORS.error} style={{ marginBottom: 24 }} />
                    <Text style={styles.title}>Algo salió mal</Text>
                    <Text style={styles.message}>
                        Ocurrió un error inesperado. No te preocupes, tu progreso está a salvo.
                    </Text>

                    <View style={styles.buttonContainer}>
                        <PrimaryButton
                            title="Intentar de nuevo"
                            onPress={this.resetError}
                            style={{ width: '100%' }}
                        />
                    </View>
                </View>
            );
        }

        return this.props.children;
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    title: {
        ...TYPOGRAPHY.h2,
        color: COLORS.textPrimary,
        marginBottom: 8,
        textAlign: 'center',
    },
    message: {
        ...TYPOGRAPHY.body,
        color: COLORS.textSecondary,
        textAlign: 'center',
        marginBottom: 32,
    },
    buttonContainer: {
        width: '100%',
        maxWidth: 300,
    }
});
