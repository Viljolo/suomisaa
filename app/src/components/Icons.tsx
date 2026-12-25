import Svg, { Circle, Path } from "react-native-svg";

interface IconProps {
  size?: number;
  color: string;
}

export function SearchIcon({ size = 20, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="10.5" cy="10.5" r="6.5" stroke={color} strokeWidth="2.2" fill="none" />
      <Path d="M15.5 15.5L20.5 20.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  );
}

export function LocateIcon({ size = 20, color, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M21 3L3 10.5l7.5 3 3 7.5z" stroke={color} strokeWidth="2" strokeLinejoin="round" fill={filled ? color : "none"} />
    </Svg>
  );
}

export function HeartIcon({ size = 20, color, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.8 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.4 0 5.6 3.3 4.4 6.7-1.7 4.7-9.2 9.3-9.2 9.3z"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        fill={filled ? color : "none"}
      />
    </Svg>
  );
}

export function ChevronIcon({ size = 16, color, direction = "down" }: IconProps & { direction?: "down" | "up" | "right" }) {
  const d = direction === "down" ? "M6 9l6 6 6-6" : direction === "up" ? "M6 15l6-6 6 6" : "M9 6l6 6-6 6";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function PlayIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 4.5v15l12.5-7.5z" fill={color} />
    </Svg>
  );
}

export function PauseIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill={color} />
    </Svg>
  );
}

export function PlusIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 5v14M5 12h14" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </Svg>
  );
}

export function CheckIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function SunLineIcon({ size = 16, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="4.5" fill={color} />
      <Path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

/** Tab bar glyphs. */
export function TabIcon({ name, size = 22, color }: IconProps & { name: "weather" | "radar" | "warnings" | "favorites" }) {
  if (name === "weather") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx="9" cy="8.5" r="3.5" stroke={color} strokeWidth="1.9" fill="none" />
        <Path d="M8 19.5h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.4 1.3A2.9 2.9 0 0 0 8 19.5z" stroke={color} strokeWidth="1.9" strokeLinejoin="round" fill="none" />
      </Svg>
    );
  }
  if (name === "radar") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth="1.9" fill="none" />
        <Circle cx="12" cy="12" r="4.5" stroke={color} strokeWidth="1.9" fill="none" />
        <Path d="M12 12l6-6" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
        <Circle cx="12" cy="12" r="1.4" fill={color} />
      </Svg>
    );
  }
  if (name === "warnings") {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 3.5l9.5 16.5h-19z" stroke={color} strokeWidth="1.9" strokeLinejoin="round" fill="none" />
        <Path d="M12 10v4.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
        <Circle cx="12" cy="17.3" r="1.2" fill={color} />
      </Svg>
    );
  }
  return <HeartIcon size={size} color={color} />;
}

/** Warning triangle for severity chips; `color` is the glyph (light on red/orange, dark on yellow). */
export function SeverityIcon({ size = 14, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3.6l9.2 16.2H2.8z" stroke={color} strokeWidth="2" strokeLinejoin="round" fill="none" />
      <Path d="M12 9.4v5" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
      <Path d="M12 17.2v.15" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
    </Svg>
  );
}


/** Settings row glyphs (SF Symbols style, drawn on a 24pt grid). */
export function GlobeIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" fill="none" />
      <Path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" stroke={color} strokeWidth="1.8" fill="none" />
    </Svg>
  );
}

/** Half-filled circle: appearance / theme. */
export function AppearanceIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" fill="none" />
      <Path d="M12 3a9 9 0 0 1 0 18z" fill={color} />
    </Svg>
  );
}

export function ShareIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3.5v11M8 7l4-4 4 4" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v7A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" stroke={color} strokeWidth="1.9" strokeLinecap="round" fill="none" />
    </Svg>
  );
}

export function EnvelopeIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 6.5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" fill="none" />
      <Path d="M3.5 7.5L12 13l8.5-5.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function StarIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** Up/down chevrons shown on rows that open a menu. */
export function MenuIndicatorIcon({ size = 14, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 9.5l5-5 5 5M7 14.5l5 5 5-5" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function CloseIcon({ size = 16, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </Svg>
  );
}
