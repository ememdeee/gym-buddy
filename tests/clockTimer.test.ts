import { describe, expect, it } from "vitest";
import { clockTimerUrl, SHORTCUT_NAME } from "../src/platform/clockTimer";

describe("iPhone Clock timer via Shortcuts", () => {
  it("runs the named Shortcut with the rest seconds as text input", () => {
    expect(SHORTCUT_NAME).toBe("Gym Buddy Timer");
    expect(clockTimerUrl(150)).toBe("shortcuts://run-shortcut?name=Gym%20Buddy%20Timer&input=text&text=150");
    expect(clockTimerUrl(89.4)).toBe("shortcuts://run-shortcut?name=Gym%20Buddy%20Timer&input=text&text=89");
    expect(clockTimerUrl(0)).toContain("text=5");
  });
});
