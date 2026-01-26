import { Exercise } from "../../types/exercise";
import { UserProfile } from "../../types/user";

/**
 * BiomechanicsProcessor (MENS Engine)
 * 
 * Responsibilities:
 * 1. Calculate Base Systemic Load from exercise mechanics.
 * 2. Apply User Modifiers (Age, Level, Injuries) to calculate MENS Personal Load (MPL).
 */
export class BiomechanicsProcessor {

    /**
     * Calculates the deterministic physical load of an exercise.
     * Formula: (JointCount * Stability) + (ActiveMass * 10) + (SpinalCompression * 2.5) * ForceModifier
     */
    static calculateBaseLoad(exercise: Exercise): number {
        const stabilityModifiers = {
            'Fixed': 1.0,
            'Stable': 1.3,
            'Unstable': 1.6
        };

        const spinalModifiers = {
            'None': 0,
            'Indirect': 1.0,
            'Axial': 2.0
        };

        const forceModifiers = {
            'Push': 1.0,
            'Pull': 1.0,
            'Isometric': 0.8,
            // 'Explosive': 1.3 (Future implementation in ForceType)
        };

        const stability = stabilityModifiers[exercise.stabilityRequirement] || 1.0;
        const spinal = spinalModifiers[exercise.spinalCompression] || 0;
        const force = forceModifiers[exercise.forceType || 'Push'] || 1.0;

        const load = (
            (exercise.jointCount * stability) +
            (exercise.activeMassIndex * 10) +
            (spinal * 2.5)
        ) * force;

        return parseFloat(load.toFixed(2));
    }

    /**
     * Transforms Base Load into a Personal Load based on User Physiology.
     * Formula: BaseLoad * ExperienceFactor * AgeFactor * InjuryFactor
     */
    static calculatePersonalLoad(exercise: Exercise, user: UserProfile): number {
        const baseLoad = this.calculateBaseLoad(exercise);

        // 1. Experience Modifier
        let experienceFactor = 1.0;
        switch (user.experienceLevel) {
            case 'newcomer': experienceFactor = 1.4; break;
            case 'beginner': experienceFactor = 1.2; break;
            case 'intermediate': experienceFactor = 1.0; break;
            case 'advanced': experienceFactor = 0.9; break;
            case 'expert': experienceFactor = 0.8; break;
        }

        // 2. Age Modifier
        const birthDate = user.biometrics.birthDate ? new Date(user.biometrics.birthDate) : null;
        let ageFactor = 1.0;
        if (birthDate) {
            const age = new Date().getFullYear() - birthDate.getFullYear();
            if (age > 60) ageFactor = 1.5;
            else if (age > 45) ageFactor = 1.25;
            else if (age > 30) ageFactor = 1.1;
        }

        // 3. Injury / Risk Modifier
        let injuryFactor = 1.0;

        // Logical cross-reference: Axial load + Back injury
        if (exercise.spinalCompression === 'Axial' && user.injuries.includes('lower_back')) {
            injuryFactor *= 2.5;
        }

        // Pattern Push Vertical + Shoulder injury
        if (exercise.movementPattern === 'Push_Vertical' && user.injuries.includes('shoulders')) {
            injuryFactor *= 3.0;
        }

        const mpl = baseLoad * experienceFactor * ageFactor * injuryFactor;
        return parseFloat(mpl.toFixed(2));
    }
}
