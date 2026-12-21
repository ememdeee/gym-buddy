export type DayType = "push" | "pull" | "legs";
export const DAY_TYPES: DayType[] = ["pull", "push", "legs"];

export type Equipment = "barbell" | "dumbbell" | "machine" | "cable" | "bodyweight" | "ezbar" | "band";

export type Muscle =
  | "chest" | "frontDelts" | "sideDelts" | "rearDelts" | "triceps" | "biceps" | "forearms"
  | "lats" | "upperBack" | "lowerBack" | "quads" | "hamstrings" | "glutes" | "calves";

export interface Exercise {
  id: string;
  name: string;
  description: string;
  cues: string[];
  commonMistakes: string[];
  safetyNotes?: string[];
  /** Bench & squat: don't recommend training to failure. */
  minRir?: number;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  category: "compound" | "isolation";
  weightIncrementKg: number;
  weightMode: "total" | "perHand";
  /** Assisted machines: the number is help, so less is harder. */
  assisted?: boolean;
  barWeightKg?: number;
  /** Hint text only for an empty weight field. Never stored or used in math. */
  placeholder?: string;
}

export interface RoutineItem {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** Warm-up sets as [fraction of working weight, reps]. */
  warmups?: [number, number][];
  alternativeExerciseIds: string[];
}

export interface Routine {
  dayType: DayType;
  version: number;
  title: string;
  muscles: string;
  items: RoutineItem[];
}

export type Rir = "0" | "1-2" | "3+";
