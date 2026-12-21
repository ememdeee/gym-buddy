import { useId } from "react";

export type BuddyMood = "wave" | "ready" | "cheer" | "rest" | "celebrate" | "idle";

const INK = "#2B2B31";

/** Buddy, the grey mochi coach with a yellow headband (design spec, viewBox 0 0 124 110). */
export function Buddy({ mood = "idle", size = 160, label }: { mood?: BuddyMood; size?: number; label?: string }) {
  const id = useId().replace(/:/g, "");
  const body = `url(#b${id})`;
  const band = `url(#h${id})`;
  const arms = (() => {
    switch (mood) {
      case "wave":
        return (
          <g className="buddy-arm">
            <ellipse cx="111" cy="58" rx="7" ry="10" fill={body} stroke={INK} strokeWidth="3" transform="rotate(-30 111 58)" />
          </g>
        );
      case "cheer":
      case "celebrate":
        return (
          <>
            <g className="buddy-pumpL">
              <ellipse cx="12" cy="40" rx="7" ry="10" fill={body} stroke={INK} strokeWidth="3" transform="rotate(25 12 40)" />
            </g>
            <g className="buddy-pumpR">
              <ellipse cx="108" cy="40" rx="7" ry="10" fill={body} stroke={INK} strokeWidth="3" transform="rotate(-25 108 40)" />
            </g>
          </>
        );
      case "ready":
        return <circle cx="108" cy="80" r="8" fill={body} stroke={INK} strokeWidth="3" />;
      default:
        return null;
    }
  })();

  const bottle =
    mood === "rest" ? (
      <g>
        <rect x="95" y="52" width="16" height="34" rx="6" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
        <rect x="95" y="64" width="16" height="12" fill="#FFC233" stroke={INK} strokeWidth="2.5" />
        <rect x="99" y="46" width="8" height="7" rx="2" fill={INK} />
      </g>
    ) : null;

  const face = (() => {
    switch (mood) {
      case "cheer":
        return (
          <>
            <circle cx="46" cy="69" r="5.5" fill={INK} />
            <circle cx="74" cy="69" r="5.5" fill={INK} />
            <circle cx="47.8" cy="67.2" r="1.9" fill="#FFFFFF" />
            <circle cx="75.8" cy="67.2" r="1.9" fill="#FFFFFF" />
            <path d="M53 78Q60 88 67 78Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <ellipse cx="60" cy="83.5" rx="3.6" ry="2" fill="#FFA3A3" />
          </>
        );
      case "ready":
        return (
          <>
            <circle cx="46" cy="69" r="5.5" fill={INK} />
            <circle cx="74" cy="69" r="5.5" fill={INK} />
            <circle cx="47.8" cy="67.2" r="1.9" fill="#FFFFFF" />
            <circle cx="75.8" cy="67.2" r="1.9" fill="#FFFFFF" />
            <path d="M39 59L51 62M81 59L69 62" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            <path d="M54 79Q60 84 66 79" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          </>
        );
      case "rest":
        return (
          <>
            <path d="M41 69Q46 73 51 69" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M69 69Q74 73 79 69" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
            <ellipse cx="66" cy="80" rx="3" ry="2.4" fill={INK} />
          </>
        );
      default:
        return (
          <>
            <path d="M41 70Q46 64 51 70" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M69 70Q74 64 79 70" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M53 78Q60 88 67 78Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <ellipse cx="60" cy="83.5" rx="3.6" ry="2" fill="#FFA3A3" />
          </>
        );
    }
  })();

  const spark = mood === "wave" || mood === "cheer" || mood === "celebrate";

  return (
    <svg
      width={size}
      height={(size * 110) / 124}
      viewBox="0 0 124 110"
      role="img"
      aria-label={label ?? "Buddy, coach kamu"}
      className={mood === "cheer" || mood === "celebrate" ? "buddy-hop" : undefined}
      style={{ overflow: "visible", flex: "none" }}
    >
      <defs>
        <radialGradient id={`b${id}`} cx="38%" cy="30%" r="78%">
          <stop offset="0" stopColor="#FAFAFB" />
          <stop offset=".55" stopColor="#D6D6DC" />
          <stop offset="1" stopColor="#A4A4AE" />
        </radialGradient>
        <linearGradient id={`h${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFC233" />
          <stop offset="1" stopColor="#E89F00" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="104" rx="34" ry="5" fill="#E2E2DE" />
      {spark && (
        <g className="buddy-spark">
          <path d="M116 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#FFC233" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      )}
      {mood === "celebrate" && (
        <g className="buddy-spark">
          <path d="M8 8l1.6 4.8 4.8 1.6-4.8 1.6L8 20.8l-1.6-4.8L1.6 14.4l4.8-1.6z" fill="#FFC233" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        </g>
      )}
      {arms}
      <g className="buddy-body">
        <path d="M60 14C92 14 108 40 108 66C108 90 88 100 60 100C32 100 12 90 12 66C12 40 28 14 60 14Z" fill={body} stroke={INK} strokeWidth="3" />
        <ellipse cx="60" cy="90" rx="27" ry="8" fill="#FAFAFB" opacity=".55" />
        <ellipse cx="42" cy="28" rx="10" ry="4.5" fill="#FFFFFF" opacity=".7" transform="rotate(-22 42 28)" />
        <path d="M15 47C40 37 80 37 105 47L106 57C80 47 40 47 14 57Z" fill={band} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M17 51.5C40 42.5 80 42.5 104 51.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" />
        <path d="M16 50L3 42L5 53Z" fill={band} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M16 53L3 62L12 64Z" fill={band} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="35" cy="79" rx="7" ry="4" fill="#FFA3A3" opacity=".85" />
        <ellipse cx="85" cy="79" rx="7" ry="4" fill="#FFA3A3" opacity=".85" />
        {face}
      </g>
      {bottle}
      {mood === "rest" && <ellipse cx="96" cy="80" rx="8" ry="7" fill={body} stroke={INK} strokeWidth="3" />}
    </svg>
  );
}
