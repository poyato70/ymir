export type OrbitVisibility = "high" | "low" | "medium" | "scientific";

export interface OrbitRenderStyle {
  readonly glowOpacity: number;
  readonly glowWidth: number;
  readonly lineWidth: number;
  readonly opacityMultiplier: number;
  readonly showGlow: boolean;
}

export const ORBIT_VISIBILITY_OPTIONS: readonly {
  readonly label: string;
  readonly value: OrbitVisibility;
}[] = [
  { label: "Low", value: "low" },
  { label: "Medium", value: "medium" },
  { label: "High", value: "high" },
  { label: "Scientific", value: "scientific" }
];

const ORBIT_VISIBILITY_STYLES: Record<OrbitVisibility, OrbitRenderStyle> = {
  high: {
    glowOpacity: 0.18,
    glowWidth: 4.2,
    lineWidth: 2.05,
    opacityMultiplier: 1.55,
    showGlow: true
  },
  low: {
    glowOpacity: 0,
    glowWidth: 0,
    lineWidth: 0.82,
    opacityMultiplier: 0.58,
    showGlow: false
  },
  medium: {
    glowOpacity: 0.1,
    glowWidth: 2.8,
    lineWidth: 1.35,
    opacityMultiplier: 1,
    showGlow: true
  },
  scientific: {
    glowOpacity: 0.08,
    glowWidth: 3.2,
    lineWidth: 1.65,
    opacityMultiplier: 1.28,
    showGlow: true
  }
};

export const getOrbitRenderStyle = (
  visibility: OrbitVisibility,
  isSelected: boolean
): OrbitRenderStyle => {
  const baseStyle = ORBIT_VISIBILITY_STYLES[visibility];

  if (!isSelected) {
    return baseStyle;
  }

  return {
    glowOpacity: Math.max(baseStyle.glowOpacity, 0.24),
    glowWidth: Math.max(baseStyle.glowWidth, 4.8),
    lineWidth: Math.max(baseStyle.lineWidth, 2.3),
    opacityMultiplier: Math.max(baseStyle.opacityMultiplier, 1.7),
    showGlow: true
  };
};

export const applyOrbitOpacity = (opacity: number, style: OrbitRenderStyle): number =>
  Math.max(0.02, Math.min(0.96, opacity * style.opacityMultiplier));
