import { memo, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Buddy, type BuddyPlay, type BuddyProps } from "../components/Buddy";
import { pickLine } from "../coach/messages";

/** While the user plays with Buddy, his answer replaces `line` for a moment. */
export function useChatter(line: string, onPlay?: (kind: BuddyPlay) => void): { text: string; playing: boolean; play: (kind: BuddyPlay) => void } {
  const [answer, setAnswer] = useState<string | null>(null);
  const timer = useRef(0);
  const at = useRef(0);
  const cb = useRef(onPlay);
  cb.current = onPlay;

  // A new line about the workout always wins.
  useEffect(() => {
    clearTimeout(timer.current);
    setAnswer(null);
    return () => clearTimeout(timer.current);
  }, [line]);

  const play = useCallback((kind: BuddyPlay) => {
    cb.current?.(kind);
    const now = Date.now();
    // Quick taps: do not flash a new line on every one.
    if (kind === "tap" && now - at.current < 1300) return;
    at.current = now;
    setAnswer(pickLine(kind));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnswer(null), 3600);
  }, []);

  return { text: answer ?? line, playing: answer != null, play };
}

interface SaysProps extends Omit<BuddyProps, "onPlay"> {
  line: string;
  /** stack: bubble above a big Buddy. side: bubble left of him. */
  layout?: "stack" | "side";
  confetti?: boolean;
  onPlay?: (kind: BuddyPlay) => void;
}

/** Buddy with his speech bubble. Never changes height when the words change. */
export const BuddySays = memo(function BuddySays({ line, layout = "side", confetti, onPlay, ...buddy }: SaysProps) {
  const { text, playing, play } = useChatter(line, onPlay);
  return (
    <div className={`says ${layout}`}>
      <div className="slot">
        {playing && <div className="bubble hold" aria-hidden="true">{line}</div>}
        <div className="bubble pop" key={text}>{text}</div>
      </div>
      <div style={{ position: "relative", flex: "none", lineHeight: 0 }}>
        <Buddy {...buddy} onPlay={play} />
        {confetti && <Confetti spread={layout === "stack" ? 150 : 70} />}
      </div>
    </div>
  );
});

/** Small line of text that talks back when Buddy (next to it) is tapped. */
export function SaysText({ text }: { text: string }) {
  return (
    <div className="says-text small bold muted">
      <span key={text}>{text}</span>
    </div>
  );
}

const COLORS = ["#FFC233", "#2B2B31", "#FFA3A3", "#A4A4AE", "#E89F00", "#FFFFFF"];

export function Confetti({ spread = 150 }: { spread?: number }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => {
        // Fixed "random" numbers, so a re-render never restarts the paper.
        const a = ((i * 73) % 100) / 100;
        const b = ((i * 41 + 17) % 100) / 100;
        const style = {
          "--x": `${Math.round((a * 2 - 1) * spread)}px`,
          "--y": `${Math.round(-60 - b * 90)}px`,
          "--r": `${Math.round((b * 2 - 1) * 900)}deg`,
          "--d": `${(i % 6) * 60}ms`,
          background: COLORS[i % COLORS.length],
          ...(i % 3 === 0 ? { width: 9, height: 9, borderRadius: "50%" } : {}),
          ...(i % COLORS.length === 5 ? { boxShadow: "inset 0 0 0 1.5px #2B2B31" } : {}),
        } as CSSProperties;
        return <i key={i} style={style} />;
      })}
    </div>
  );
}
