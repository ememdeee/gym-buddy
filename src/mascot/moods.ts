export type BuddyMood =
  | "idle" | "wave" | "soft" | "thinking" | "ready" | "cheer" | "rest" | "alert"
  | "proud" | "celebrate" | "sleepy" | "worried" | "tired";

/** One-shot reactions: played once, then Buddy goes back to the mood. */
export type BuddyReaction = "boing" | "giggle" | "lean" | "flip" | "dizzy" | "pet" | "drag" | "up" | "down" | "nod" | "pop";

export type Eyes = "open" | "happy" | "closed" | "wide" | "squeeze" | "dizzy";
export type Mouth = "smile" | "grin" | "o" | "wavy" | "cat" | "pant" | "small";
export type Fx = "sparkle" | "stars" | "zzz" | "sweat" | "bang" | "dots" | "hearts" | "swirl";

export interface Face {
  eyes: Eyes;
  mouth: Mouth;
  brows?: "fierce" | "worry";
}

/** Picture layers (src/mascot/art) that can be shown on top of the body. */
export type Part = "armL" | "armR" | "nubL" | "nubR" | "chin" | "worry" | "bottle" | "barbell";

export interface Look extends Face {
  parts: Part[];
  /** Looping body movement (class name in buddy.css). */
  loop: "calm" | "lift" | "dance" | "jump" | "doze" | "tilt" | "puff" | "pant";
  arms?: "wave" | "pump";
  fx?: Fx;
  /** Which way the eyes rest when nobody touches the screen, in viewBox units. */
  gaze?: [number, number];
}

const NUBS: Part[] = ["nubL", "nubR"];
const ARMS: Part[] = ["armL", "armR"];

export const LOOKS: Record<BuddyMood, Look> = {
  idle: { eyes: "open", mouth: "smile", parts: NUBS, loop: "calm" },
  wave: { eyes: "happy", mouth: "grin", parts: ["nubL", "armR"], loop: "calm", arms: "wave" },
  soft: { eyes: "open", mouth: "small", parts: NUBS, loop: "calm" },
  thinking: { eyes: "open", mouth: "small", parts: ["nubL", "chin"], loop: "tilt", fx: "dots", gaze: [2.5, -4] },
  ready: { eyes: "open", mouth: "small", brows: "fierce", parts: NUBS, loop: "calm" },
  cheer: { eyes: "open", mouth: "small", brows: "fierce", parts: ["barbell"], loop: "lift" },
  rest: { eyes: "closed", mouth: "o", parts: ["nubL", "bottle"], loop: "calm" },
  alert: { eyes: "wide", mouth: "grin", parts: ARMS, loop: "jump", arms: "pump", fx: "bang" },
  proud: { eyes: "happy", mouth: "cat", parts: NUBS, loop: "puff", fx: "stars" },
  celebrate: { eyes: "happy", mouth: "grin", parts: ARMS, loop: "dance", arms: "pump", fx: "stars" },
  sleepy: { eyes: "closed", mouth: "o", parts: NUBS, loop: "doze", fx: "zzz" },
  worried: { eyes: "open", mouth: "wavy", brows: "worry", parts: ["worry"], loop: "tilt" },
  tired: { eyes: "squeeze", mouth: "pant", parts: NUBS, loop: "pant", fx: "sweat" },
};

/** Face shown while a reaction plays. */
export const REACTION: Partial<Record<BuddyReaction, Face & { fx?: Fx; ms: number }>> = {
  boing: { eyes: "wide", mouth: "o", ms: 420 },
  giggle: { eyes: "squeeze", mouth: "grin", ms: 900 },
  lean: { eyes: "happy", mouth: "grin", ms: 800 },
  flip: { eyes: "happy", mouth: "grin", fx: "sparkle", ms: 1300 },
  dizzy: { eyes: "dizzy", mouth: "wavy", fx: "swirl", ms: 2600 },
  pet: { eyes: "happy", mouth: "cat", fx: "hearts", ms: 1600 },
  drag: { eyes: "squeeze", mouth: "grin", ms: 900 },
};
