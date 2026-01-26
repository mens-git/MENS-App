import { WorkoutSession } from "../../types/workout";

/**
 * StressAnalyzer (MENS Engine - History)
 * 
 * Responsibilities:
 * 1. Calculate MTS (MENS Training Stress) for individual sets and sessions.
 * 2. Calculate ACWR (Acute:Chronic Workload Ratio).
 */
export class StressAnalyzer {

    /**
     * Calculates the stress of a single set.
     * Formula: MPL * Reps * IntensityModifier(RPE)
     */
    static calculateSetStress(mpl: number, reps: number, rpe: number = 8): number {
        // Intensity Modifier based on RPE
        // RPE 10: 1.5x (Failure)
        // RPE 9: 1.2x
        // RPE 8: 1.0x (Optimal target)
        // RPE 7: 0.8x
        // RPE < 7: 0.5x
        let intensityModifier = 1.0;
        if (rpe >= 10) intensityModifier = 1.5;
        else if (rpe === 9) intensityModifier = 1.2;
        else if (rpe === 8) intensityModifier = 1.0;
        else if (rpe === 7) intensityModifier = 0.8;
        else intensityModifier = 0.5;

        return mpl * reps * intensityModifier;
    }

    /**
     * Calculates total MTS for a full workout session.
     * Requires pre-calculated MPL for each exercise.
     */
    static calculateSessionStress(session: WorkoutSession, exerciseMplMap: Record<string, number>): number {
        let totalStress = 0;

        for (const exercise of session.exercises) {
            const mpl = exerciseMplMap[exercise.exerciseId || ''] || 5; // Fallback to low MPL
            for (const set of exercise.sets) {
                totalStress += this.calculateSetStress(mpl, set.reps, set.rpe);
            }
        }

        return parseFloat(totalStress.toFixed(2));
    }

    /**
     * Calculates the Acute:Chronic Workload Ratio.
     * @param acuteLoad Total MTS of the last 7 days.
     * @param chronicLoad Average weekly MTS of the last 28 days (Chronic = TotalMonthStress / 4).
     */
    static calculateACWR(acuteLoad: number, chronicLoad: number): number {
        if (chronicLoad === 0) return 1.0;
        const ratio = acuteLoad / chronicLoad;
        return parseFloat(ratio.toFixed(2));
    }

    /**
     * Returns a safety status based on ACWR.
     */
    static getSafetyStatus(ratio: number): { status: 'safe' | 'warning' | 'danger'; message: string } {
        if (ratio < 0.8) {
            return {
                status: 'warning',
                message: 'Bajo estímulo. Podrías aumentar un poco la carga para progresar.'
            };
        }
        if (ratio <= 1.3) {
            return {
                status: 'safe',
                message: 'Zona óptima. Estás progresando de forma segura.'
            };
        }
        if (ratio <= 1.5) {
            return {
                status: 'warning',
                message: 'Carga elevada. Presta atención a la recuperación.'
            };
        }
        return {
            status: 'danger',
            message: 'Riesgo de lesión alto. Has subido el volumen demasiado rápido. Recomendamos una semana de descarga (deload).'
        };
    }
}
