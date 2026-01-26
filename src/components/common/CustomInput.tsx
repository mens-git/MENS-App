import React from "react";
import { StyleSheet, TextInput, TextInputProps, View } from "react-native";
import { COLORS, COMPONENTS } from "../../theme/theme";

interface CustomInputProps extends TextInputProps {
    icon?: React.ReactNode;
}

export const CustomInput: React.FC<CustomInputProps> = ({ icon, style, ...props }) => {
    return (
        <View style={[styles.container, style as any]}>
            {icon && <View style={styles.iconContainer}>{icon}</View>}
            <TextInput
                placeholderTextColor={COMPONENTS.input.placeholder || 'rgba(255,255,255,0.4)'}
                {...props}
                style={[styles.input, icon ? styles.inputWithIcon : null]}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.08)', // Slightly transparent background
        borderRadius: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        height: 56, // Fixed height for consistency
    },
    iconContainer: {
        paddingLeft: 16,
        paddingRight: 8,
    },
    input: {
        flex: 1,
        height: '100%',
        color: COLORS.textPrimary,
        paddingHorizontal: 16,
        fontSize: 16,
    },
    inputWithIcon: {
        paddingLeft: 4, // Reduce padding if icon is present
    },
});
