import type { Muscle } from "../data/types";

/** Muscle order used inside body.bin. Do not reorder without running `npm run demo-body`. */
export const MUSCLES: Muscle[] = [
  "chest", "frontDelts", "sideDelts", "rearDelts", "triceps", "biceps", "forearms",
  "lats", "upperBack", "lowerBack", "quads", "hamstrings", "glutes", "calves",
];
