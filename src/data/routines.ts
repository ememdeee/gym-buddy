import type { DayType, Routine } from "./types";

export const ROUTINES: Record<DayType, Routine> = {
  push: {
    dayType: "push",
    version: 6,
    title: "Push Day",
    muscles: "dada, bahu, trisep",
    items: [
      { exerciseId: "dumbbell-bench-press", sets: 3, repMin: 6, repMax: 10, restSec: 150, warmups: [[0.5, 8], [0.75, 4]], alternativeExerciseIds: ["barbell-bench-press"] },
      { exerciseId: "incline-dumbbell-press", sets: 3, repMin: 8, repMax: 12, restSec: 90, alternativeExerciseIds: ["incline-machine-press"] },
      { exerciseId: "seated-dumbbell-shoulder-press", sets: 2, repMin: 8, repMax: 12, restSec: 90, alternativeExerciseIds: ["machine-shoulder-press"] },
      { exerciseId: "dumbbell-lateral-raise", sets: 4, repMin: 12, repMax: 20, restSec: 60, alternativeExerciseIds: ["cable-lateral-raise"] },
      { exerciseId: "pec-deck", sets: 2, repMin: 12, repMax: 15, restSec: 60, alternativeExerciseIds: ["cable-fly"] },
      { exerciseId: "triceps-rope-pushdown", sets: 3, repMin: 10, repMax: 15, restSec: 60, alternativeExerciseIds: ["straight-bar-pushdown"] },
      { exerciseId: "overhead-cable-triceps-extension", sets: 2, repMin: 10, repMax: 15, restSec: 60, alternativeExerciseIds: ["dumbbell-overhead-extension"] },
      { exerciseId: "face-pull", sets: 2, repMin: 12, repMax: 20, restSec: 60, alternativeExerciseIds: ["band-pull-apart"] },
    ],
  },
  pull: {
    dayType: "pull",
    version: 4,
    title: "Pull Day",
    muscles: "punggung, bahu belakang, bisep",
    items: [
      { exerciseId: "chest-supported-row", sets: 3, repMin: 8, repMax: 12, restSec: 120, warmups: [[0.6, 6]], alternativeExerciseIds: ["one-arm-dumbbell-row"] },
      { exerciseId: "lat-pulldown", sets: 4, repMin: 8, repMax: 12, restSec: 90, alternativeExerciseIds: ["assisted-pull-up"] },
      { exerciseId: "wide-grip-seated-cable-row", sets: 3, repMin: 10, repMax: 12, restSec: 90, alternativeExerciseIds: ["machine-row"] },
      { exerciseId: "reverse-pec-deck", sets: 3, repMin: 12, repMax: 20, restSec: 60, alternativeExerciseIds: ["bent-over-dumbbell-rear-delt-fly"] },
      { exerciseId: "face-pull", sets: 3, repMin: 12, repMax: 20, restSec: 60, alternativeExerciseIds: ["band-pull-apart"] },
      { exerciseId: "ez-bar-curl", sets: 3, repMin: 8, repMax: 12, restSec: 60, alternativeExerciseIds: ["dumbbell-curl"] },
      { exerciseId: "hammer-curl", sets: 2, repMin: 10, repMax: 15, restSec: 60, alternativeExerciseIds: ["cable-rope-curl"] },
    ],
  },
  legs: {
    dayType: "legs",
    version: 4,
    title: "Leg Day",
    muscles: "kaki, bokong, betis",
    items: [
      { exerciseId: "barbell-back-squat", sets: 3, repMin: 6, repMax: 10, restSec: 150, warmups: [[0.5, 8], [0.75, 4]], alternativeExerciseIds: ["hack-squat", "smith-machine-squat"] },
      { exerciseId: "romanian-deadlift", sets: 3, repMin: 8, repMax: 10, restSec: 120, warmups: [[0.6, 6]], alternativeExerciseIds: ["dumbbell-romanian-deadlift"] },
      { exerciseId: "leg-press", sets: 3, repMin: 10, repMax: 12, restSec: 90, alternativeExerciseIds: ["goblet-squat"] },
      { exerciseId: "leg-curl", sets: 4, repMin: 10, repMax: 15, restSec: 60, alternativeExerciseIds: ["seated-leg-curl"] },
      { exerciseId: "leg-extension", sets: 2, repMin: 12, repMax: 15, restSec: 60, alternativeExerciseIds: ["bulgarian-split-squat"] },
      { exerciseId: "standing-calf-raise", sets: 3, repMin: 10, repMax: 15, restSec: 60, alternativeExerciseIds: ["seated-calf-raise"] },
    ],
  },
};

export const DAY_LABEL: Record<DayType, string> = { push: "Push", pull: "Pull", legs: "Leg" };
export const DAY_TITLE: Record<DayType, string> = { push: "Push Day", pull: "Pull Day", legs: "Leg Day" };
export const DAY_SHORT: Record<DayType, string> = { push: "Ps", pull: "Pl", legs: "Lg" };
