export type MuscleGroup =
    | 'Chest'
    | 'Back'
    | 'Quads'
    | 'Hamstrings'
    | 'Glutes'
    | 'Calves'
    | 'Shoulders'
    | 'Biceps'
    | 'Triceps'
    | 'Forearms'
    | 'Core'
    | 'Neck'
    | 'Traps'
    | 'Cardio';

export type MovementPattern =
    | 'Push_Horizontal'
    | 'Push_Vertical'
    | 'Pull_Horizontal'
    | 'Pull_Vertical'
    | 'Squat'
    | 'Hinge'
    | 'Lunge'
    | 'Rotation'
    | 'Carry'
    | 'Gait' // Walking/Running
    | 'Isolation' // Single joint
    | 'Other';

export type Equipment =
    | 'Barbell'
    | 'Dumbbell'
    | 'Kettlebell'
    | 'Machine'
    | 'Cable'
    | 'Bodyweight'
    | 'Band'
    | 'Smith_Machine'
    | 'Cardio_Machine'
    | 'None';

export type DifficultyLevel = 1 | 2 | 3 | 4 | 5; // To be removed soon, using MPL instead
export type ImpactLevel = 'Low' | 'Medium' | 'High';
export type ResistanceProfile = 'Lengthened' | 'Mid' | 'Shortened' | 'Linear';

export interface Exercise {
    id: string; // Unique slug (e.g., 'bench_press_barbell')
    name: {
        es: string;
        en: string;
    };
    aliases?: string[];

    // Taxonomía
    category: 'Strength' | 'Hypertrophy' | 'Power' | 'Cardio' | 'Mobility';
    bodyPart: MuscleGroup; // Main Target
    synergists?: MuscleGroup[]; // Secondary muscles
    stabilizers?: MuscleGroup[]; // Support muscles

    // Biomecánica (CRITICAL for Algorithm)
    movementPattern: MovementPattern;
    planeOfMotion?: 'Sagittal' | 'Frontal' | 'Transverse' | 'Multi';
    mechanics: 'Compound' | 'Isolation';
    forceType?: 'Push' | 'Pull' | 'Isometric';
    resistanceProfile?: ResistanceProfile;
    isUnilateral: boolean;

    // Equipamiento
    equipment: Equipment[];

    // Metadata Científica (Objetiva para el algoritmo)
    impactLevel: ImpactLevel;

    // Parámetros Biomecánicos para cálculo de Fatiga Sistémica
    jointCount: number; // Cantidad de articulaciones involucradas
    spinalCompression: 'None' | 'Indirect' | 'Axial'; // Tipo de carga sobre la columna
    activeMassIndex: number; // 0.0 - 1.0 (Porcentaje de masa muscular total estimulada)
    stabilityRequirement: 'Fixed' | 'Stable' | 'Unstable'; // Grados de libertad a controlar

    // Multimedia / Instructions
    setupCues?: string[];
    executionCues?: string[];

    // System Metadata
    version: number;
    isCommunity?: boolean;
    authorId?: string;
    status?: 'approved' | 'pending' | 'rejected';
}

// Legacy type for backward compatibility during migration
export interface CatalogExercise {
    id: string;
    nameKey: string;
    primaryMuscles: string[]; // Converted to bodyPart + synergists in new schema
    secondaryMuscles: string[];
    equipment: string; // Converted to equipment[] in new schema
    mechanic: string; // Converted to mechanics
    force: string; // Converted to forceType
}
