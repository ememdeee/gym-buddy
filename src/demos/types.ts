import type { Part } from "./scene";
import type { Pose } from "./skeleton";
import type { View } from "./renderer";

export interface Demo {
  view: View;
  /** Seconds: start→end, hold at end, end→start, hold at start. */
  tempo: [number, number, number, number];
  /** Names of the two positions, e.g. "Bar di atas" and "Bar di dada". */
  labels: [string, string];
  /** The whole picture at position t (0 = start, 1 = end). */
  at: (t: number) => { pose: Pose; parts: Part[] };
}
