import { Exercise } from "../../types/exercise";
import { UserProfile } from "../../types/user";
import { StressAnalyzer } from "../history/StressAnalyzer";

/**
 * InjuryPredictor (MENS Engine - Predictors)
 * 
 * Responsibilities:
 * 1. Identify "Red Flag" exercises for a specific user profile.
 * 2. Predict injury risk based on overtraining (ACWR).
 */
export class InjuryPredictor {

    /**
     * Checks if an exercise is high-risk for a specific user.
     */
    static getExerciseRisk(exercise: Exercise, user: UserProfile): { isHighRisk: boolean; reason?: string } {
        // Rule 1: Spinal Compression + Back Injury
        if (exercise.spinalCompression === 'Axial' && user.injuries.includes('lower_back')) {
            return {
                isHighRisk: true,
                reason: 'Carga axial sobre columna con historial de lesión lumbar. Alta compresión.'
            };
        }

        // Rule 2: Vertical Push + Shoulder Injury
        if (exercise.movementPattern === 'Push_Vertical' && user.injuries.includes('shoulders')) {
            return {
                isHighRisk: true,
                reason: 'Patrón de empuje vertical agresivo para tus hombros lesionados.'
            };
        }

        // Rule 3: High Impact + High BMI or Knee Injury
        const weight = user.biometrics.weight || 70;
        const height = user.biometrics.height || 170;
        const bmi = weight / Math.pow(height / 100, 2);

        if (exercise.impactLevel === 'High' && (bmi > 30 || user.injuries.includes('knees'))) {
            return {
                isHighRisk: true,
                reason: 'Ejercicio de alto impacto con riesgo para rodillas (basado en IMC/historial).'
            };
        }

        return { isHighRisk: false };
    }

    /**
     * Predicts general injury risk based on workload trends.
     */
    static predictSystemicRisk(acuteLoad: number, chronicLoad: number) {
        const acwr = StressAnalyzer.calculateACWR(acuteLoad, chronicLoad);
        return StressAnalyzer.getSafetyStatus(acwr);
    }
}
