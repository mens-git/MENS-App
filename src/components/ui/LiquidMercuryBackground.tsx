import { Canvas, Fill, Shader, Skia } from "@shopify/react-native-skia";
import React, { useEffect } from "react";
import { StyleSheet, ViewProps, useWindowDimensions } from "react-native";
import { Easing, useDerivedValue, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { COLORS } from "../../theme/theme";

interface Props extends ViewProps {
    children?: React.ReactNode;
}

// GLSL Shader for Liquid Mercury / Silver Surfer effect
const LIQUID_METAL_SHADER = Skia.RuntimeEffect.Make(`
uniform float u_time;
uniform vec2 u_resolution;

// ----- STANDARD NOISE -----
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                        -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy) );
    vec2 x0 = v -   i + dot(i, C.xx);
    vec2 i1;
    i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
            + i.x + vec3(0.0, i1.x, 1.0 ));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m*m ;
    m = m*m ;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
}

// ----- SIMPLIFIED FBM -----
float fbm(vec2 st) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.50));
    
    // REDUCED OCTAVES: Just 2 for smoothness
    for (int i = 0; i < 2; ++i) { 
        v += a * snoise(st);
        st = rot * st * 2.0;
        a *= 0.5;
    }
    return v;
}

vec4 main(vec2 xy) {
    vec2 st = xy / u_resolution.xy;
    float time = u_time * 0.05; // Very slow

    // ZOOM IN MASSIVELY: 
    vec2 pos = st * 0.7; 

    // Domain Warping (Morphing)
    vec2 q = vec2(0.);
    q.x = fbm(pos + 0.05 * time);
    q.y = fbm(pos + vec2(1.0));

    vec2 r = vec2(0.);
    r.x = fbm(pos + 1.0 * q + vec2(1.7, 9.2) + 0.15 * time);
    r.y = fbm(pos + 1.0 * q + vec2(8.3, 2.8) + 0.126 * time);

    float f = fbm(pos + r);

    // --- DARKER & SOFTER COLORS ---
    vec3 color = vec3(0.0, 0.0, 0.0);
    
    // Soft Grey mix
    color = mix(color, vec3(0.2, 0.2, 0.25), clamp(length(q), 0.0, 1.0));

    // Highlights 
    color = mix(color, vec3(0.35, 0.35, 0.40), clamp(length(r.x), 0.0, 1.0));
    
    // Specular
    float specular = pow(f * f, 2.0); 
    color += vec3(specular * 0.15); 

    // --- VIGNETTE EFFECT ---
    // Calculates distance from center (0.5, 0.5)
    float dist = distance(st, vec2(0.5));
    // Soft darkening at edges: 1.0 at center, fading out towards cornres
    float vignette = smoothstep(1.0, 0.2, dist); 
    color *= vignette;

    return vec4(color, 1.0);
}
`);

export const LiquidMercuryBackground: React.FC<Props> = ({ children, style, ...props }) => {
    const { width, height } = useWindowDimensions();

    // Using Reanimated for the clock
    const time = useSharedValue(0);

    useEffect(() => {
        // Run specific animation loop
        time.value = withRepeat(
            withTiming(1000, { duration: 60000, easing: Easing.linear }), // 1 minute cycle (arbitrary large number)
            -1 // Infinite
        );
    }, []);

    const uniforms = useDerivedValue(() => {
        return {
            u_time: time.value,
            // FIX: Pass FULL resolution here so the coordinate system (st) covers the whole screen 0.0 -> 1.0
            // We removed the artificial scaling that pushed content to the corner
            u_resolution: [width, height],
        };
    }, [width, height]);

    // If shader compilation failed (e.g. wrong syntax), return fallback
    if (!LIQUID_METAL_SHADER) {
        return <>{children}</>;
    }

    return (
        <Canvas
            style={[styles.canvas, style]}
            {...props}
        >
            {/* Scale everything up to fill the screen space while rendering at lower res */}
            <Fill>
                <Shader source={LIQUID_METAL_SHADER} uniforms={uniforms} />
            </Fill>
        </Canvas>
    );
};

// Wrapper Component that handles the layering
export const MercuryContainer: React.FC<Props> = ({ children, style, ...props }) => {
    return (
        <React.Fragment>
            <LiquidMercuryBackground style={StyleSheet.absoluteFill} {...props} />
            {children}
        </React.Fragment>
    )
}

const styles = StyleSheet.create({
    canvas: {
        flex: 1,
        backgroundColor: COLORS.background ?? '#000000',
    },
});
