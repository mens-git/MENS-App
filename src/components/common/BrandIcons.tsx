import React from 'react';
import Svg, { Circle, Path, SvgProps } from 'react-native-svg';
import { COLORS } from '../../theme/theme';

/**
 * BrandIcons.tsx
 * 
 * Use esta base para integrar sus propios vectores de marca.
 * 1. Copie los paths de su SVG (desde Figma/Illustrator).
 * 2. Cámbielos por componentes aquí.
 * 3. Use 'currentColor' o las props de color para mantener la consistencia dinámica.
 */

export interface IconProps extends SvgProps {
    size?: number;
    color?: string;
}

/**
 * Logotipo de Marca MENS (Símbolo decorativo)
 */
export const MensBrandSymbol = ({
    size = 24,
    color = COLORS.primary,
    ...props
}: IconProps) => (
    <Svg
        width={size}
        height={size}
        viewBox="0 0 375 375"
        fill="none"
        {...props}
    >
        <Path
            d="M 219.367188 366.730469 C 217.796875 366.769531 189.75 262.882812 180.824219 233.582031 C 165.78125 184.226562 145.890625 126.246094 128.503906 101.523438 C 123.539062 94.464844 112.351562 81.183594 110.761719 81.328125 C 109.128906 81.472656 94.539062 97.011719 87.0625 121.210938 C 78.28125 149.644531 75.4375 163.125 85.734375 203.457031 C 88.1875 213.070312 97.761719 240.589844 99.148438 242.027344 C 99.402344 242.355469 99.265625 242.722656 98.644531 242.835938 C 96.742188 243.253906 77.105469 220.859375 70.527344 210.785156 C 40.476562 164.773438 36.792969 113.816406 61.320312 60.335938 C 83.292969 12.441406 115.089844 6.953125 115.089844 6.953125 C 116.875 6.304688 143.960938 24.5 167.5 55.523438 C 188.707031 83.472656 192.039062 91.710938 192.125 91.617188 C 192.222656 91.523438 201.457031 76.40625 214.265625 61.328125 C 238.632812 32.636719 261.515625 27.507812 262.613281 27.582031 C 262.613281 27.582031 307.183594 63.359375 315.066406 128.1875 C 320.621094 173.859375 309.945312 218.597656 308.742188 221.058594 C 307.953125 222.671875 298.691406 180.875 291.695312 160.3125 C 271.441406 100.785156 260.03125 90.96875 259.28125 90.894531 C 234.25 103.960938 210.304688 131.972656 208.902344 160.628906 C 228.253906 248.136719 233.65625 277.625 219.375 366.726562 Z M 219.367188 366.730469"
            fill={color}
            fill-opacity="1"
            fill-rule="nonzero"
        />
    </Svg>
);

/**
 * Logotipo Completo MENS para Pantallas de Inicio/Auth
 */
export const MensLogo = ({
    size = 120,
    color = COLORS.textPrimary,
    ...props
}: IconProps) => (
    <MensBrandSymbol size={size} color={color} {...props} />
);


/**
 * EJEMPLO: Icono de Corona Premium (Custom)
 */
export const MensEliteCrown = ({
    size = 24,
    color = "#FFD700", // Gold default
    ...props
}: IconProps) => (
    <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...props}
    >
        <Path
            d="M2 4L5 12L12 4L19 12L22 4V20H2V4Z"
            fill={color}
            stroke={color}
            strokeWidth="1.5"
            strokeLinejoin="round"
        />
    </Svg>
);

/**
 * EJEMPLO: Isotipo Circular (Para perfiles o badges)
 */
export const MensBadgeIcon = ({
    size = 24,
    color = COLORS.primary,
    ...props
}: IconProps) => (
    <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...props}
    >
        <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" />
        <Path
            d="M8 12L11 15L16 9"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
);

/**
 * Google "G" Logo (Official Multicolor)
 */
export const GoogleLogo = ({
    size = 24,
    ...props
}: IconProps) => (
    <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        {...props}
    >
        <Path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
        />
        <Path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
        />
        <Path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            fill="#FBBC05"
        />
        <Path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
        />
    </Svg>
);

/**
 * Apple Logo (Official Silhouette - 1:1 Ratio)
 */
export const AppleLogo = ({
    size = 24,
    color = "white",
    ...props
}: IconProps) => (
    <Svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill={color}
        {...props}
    >
        <Path
            d="M11.182.008C11.148-.03 9.923.023 8.857 1.18c-1.066 1.156-.902 2.482-.878 2.516s1.52.087 2.475-1.258.762-2.391.728-2.43m3.314 11.733c-.048-.096-2.325-1.234-2.113-3.422s1.675-2.789 1.698-2.854-.597-.79-1.254-1.157a3.7 3.7 0 0 0-1.563-.434c-.108-.003-.483-.095-1.254.116-.508.139-1.653.589-1.968.607-.316.018-1.256-.522-2.267-.665-.647-.125-1.333.131-1.824.328-.49.196-1.422.754-2.074 2.237-.652 1.482-.311 3.83-.067 4.56s.625 1.924 1.273 2.796c.576.984 1.34 1.667 1.659 1.899s1.219.386 1.843.067c.502-.308 1.408-.485 1.766-.472.357.013 1.061.154 1.782.539.571.197 1.111.115 1.652-.105.541-.221 1.324-1.059 2.238-2.758q.52-1.185.473-1.282"
        />
    </Svg>
);
