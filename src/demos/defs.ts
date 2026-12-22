import { LEG_DEMOS } from "./legs";
import { PULL_DEMOS } from "./pull";
import { PUSH_DEMOS } from "./push";
import type { Demo } from "./types";

/** One demo per exercise in src/data/exercises.ts (a test checks this). */
export const DEMOS: Record<string, Demo> = { ...PUSH_DEMOS, ...PULL_DEMOS, ...LEG_DEMOS };
