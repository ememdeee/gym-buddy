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

/** Arm position in viewBox units, plus rotation and size. */
type Pose = [x: number, y: number, rot: number, scale?: number];

export interface Look extends Face {
  armL: Pose;
  armR: Pose;
  /** Paws drawn in front of the body. */
  front?: "chin" | "worry" | "bottle";
  /** Looping body movement (class name in buddy.css). */
  loop: "calm" | "hop" | "dance" | "jump" | "doze" | "tilt" | "puff" | "pant";
  arms?: "wave" | "pump";
  fx?: Fx;
  /** Which way the eyes rest when nobody touches the screen, in viewBox units. */
  gaze?: [number, number];
}

const LOW_L: Pose = [13, 78, 22, 0.92];
const LOW_R: Pose = [107, 78, -22, 0.92];

export const LOOKS: Record<BuddyMood, Look> = {
  idle: { eyes: "open", mouth: "smile", armL: LOW_L, armR: LOW_R, loop: "calm" },
  wave: { eyes: "happy", mouth: "grin", armL: LOW_L, armR: [111, 56, -30], loop: "calm", arms: "wave", fx: "sparkle" },
  soft: { eyes: "open", mouth: "small", armL: LOW_L, armR: LOW_R, loop: "calm" },
  thinking: { eyes: "open", mouth: "small", armL: LOW_L, armR: [104, 84, -20, 0.8], front: "chin", loop: "tilt", fx: "dots", gaze: [2.5, -4] },
  ready: { eyes: "open", mouth: "smile", brows: "fierce", armL: [13, 80, 0], armR: [107, 80, 0], loop: "calm" },
  cheer: { eyes: "open", mouth: "grin", armL: [12, 38, 25], armR: [108, 38, -25], loop: "hop", arms: "pump", fx: "sparkle" },
  rest: { eyes: "closed", mouth: "o", armL: LOW_L, armR: [104, 84, -20, 0.8], front: "bottle", loop: "calm" },
  alert: { eyes: "wide", mouth: "grin", armL: [9, 40, -20], armR: [111, 40, 20], loop: "jump", fx: "bang" },
  proud: { eyes: "happy", mouth: "cat", armL: [11, 72, 60], armR: [109, 72, -60], loop: "puff", fx: "stars" },
  celebrate: { eyes: "happy", mouth: "grin", armL: [11, 36, 25], armR: [109, 36, -25], loop: "dance", arms: "pump", fx: "stars" },
  sleepy: { eyes: "closed", mouth: "o", armL: [16, 86, 30, 0.85], armR: [104, 86, -30, 0.85], loop: "doze", fx: "zzz" },
  worried: { eyes: "open", mouth: "wavy", brows: "worry", armL: LOW_L, armR: LOW_R, front: "worry", loop: "tilt" },
  tired: { eyes: "squeeze", mouth: "pant", armL: [14, 88, 25], armR: [106, 88, -25], loop: "pant", fx: "sweat" },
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
