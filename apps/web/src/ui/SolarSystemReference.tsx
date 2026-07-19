import { useFrame } from "@react-three/fiber";
import type { JSX, MutableRefObject } from "react";
import { useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3
} from "three";
import type { Group, Mesh } from "three";

import { OrbitalLabel } from "./OrbitalLabel.js";
import { createEllipsePoints, OrbitPathLine } from "./OrbitPathLine.js";
import { PlanetOrbitLine } from "./PlanetOrbitLine.js";
import {
  applyOrbitOpacity,
  getOrbitRenderStyle,
  type OrbitVisibility
} from "./orbit-visibility.js";
import type { BodyRenderMode, RegionDisplayMode, ViewMode } from "./scene-style.js";
import type { SimulationClockRef } from "./simulation-clock.js";

export type ReferenceBodyId =
  | "sun"
  | "mercury"
  | "venus"
  | "earth"
  | "moon"
  | "mars"
  | "phobos"
  | "deimos"
  | "jupiter"
  | "io"
  | "europa"
  | "ganymede"
  | "callisto"
  | "saturn"
  | "titan"
  | "enceladus"
  | "uranus"
  | "neptune"
  | "triton"
  | "ceres"
  | "pluto"
  | "haumea"
  | "makemake"
  | "eris"
  | "halley"
  | "asteroid-belt"
  | "kuiper-belt"
  | "oort-cloud";

export type SolarScaleMode = "cognitive" | "compressed" | "logarithmic" | "realistic";
export type LabelDensity = "essential" | "all";

export interface ReferenceBodySummary {
  readonly displayColor: string;
  readonly id: ReferenceBodyId;
  readonly name: string;
  readonly radiusKm: number;
  readonly shortInfo: string;
  readonly type: "Star" | "Planet" | "Moon" | "Dwarf Planet" | "Comet" | "Region";
}

interface PlanetDefinition extends ReferenceBodySummary {
  readonly orbitAu: number;
  readonly orbitAngle: number;
  readonly orbitInclination: number;
  readonly inclinationDeg: number;
  readonly orbitRadius: number;
  readonly orbitSpeed: number;
  readonly orbitalPeriodDays: number;
  readonly radius: number;
  readonly rotationSpeed: number;
  readonly texture: "earth" | "plain";
}

interface MoonDefinition extends ReferenceBodySummary {
  readonly angleDeg: number;
  readonly orbitRadius: number;
  readonly orbitalPeriodDays: number;
  readonly parentPlanet: PlanetDefinition["id"];
  readonly radius: number;
}

interface MinorBodyDefinition extends ReferenceBodySummary {
  readonly angleDeg: number;
  readonly orbitAu: number;
  readonly orbitRadius: number;
  readonly orbitalPeriodDays: number;
  readonly radius: number;
}

interface OrbitalRuntime {
  orbitAngle: number;
  orbitInclination: number;
  orbitRadius: number;
  orbitSpeed: number;
}

interface RegionDefinition extends ReferenceBodySummary {
  readonly innerAu: number;
  readonly innerRadius: number;
  readonly outerAu: number;
  readonly outerRadius: number;
  readonly opacity: number;
}

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
const orbitSpeedFromPeriod = (periodDays: number): number => (Math.PI * 2) / periodDays;

const PLANET_ORBIT_ECCENTRICITY: Readonly<Partial<Record<ReferenceBodyId, number>>> = {
  earth: 0.017,
  jupiter: 0.049,
  mars: 0.093,
  mercury: 0.206,
  neptune: 0.009,
  saturn: 0.057,
  uranus: 0.047,
  venus: 0.007
};

const getPlanetOrbitEccentricity = (planet: PlanetDefinition): number =>
  PLANET_ORBIT_ECCENTRICITY[planet.id] ?? 0.04;

const SUN_RADIUS = 0.68;
const SUN_GLOW_RADIUS = 1.22;
const ASTEROID_BELT_PARTICLE_COUNT = 2400;
const ASTEROID_BELT_ROCK_COUNT = 520;
const KUIPER_BELT_PARTICLE_COUNT = 2200;
const OORT_PARTICLE_COUNT = 3600;

const INNER_PLANET_IDS = new Set<ReferenceBodyId>(["mercury", "venus", "earth", "mars"]);
const NORMAL_LABEL_BODY_IDS = new Set<ReferenceBodyId>([
  "earth",
  "mars",
  "jupiter",
  "saturn",
  "asteroid-belt",
  "kuiper-belt",
  "oort-cloud"
]);

const getPlanetOrbitColor = (planet: PlanetDefinition): string => {
  if (planet.id === "earth") {
    return "#67e8f9";
  }

  return INNER_PLANET_IDS.has(planet.id) ? "#a7f3d0" : "#64748b";
};

const getPlanetOrbitOpacity = (planet: PlanetDefinition): number => {
  if (planet.id === "earth") {
    return 0.68;
  }

  return INNER_PLANET_IDS.has(planet.id) ? 0.42 : 0.22;
};

const formatAu = (value: number): string =>
  value >= 1000
    ? value.toLocaleString("en-US", { maximumFractionDigits: 0 })
    : value.toLocaleString("en-US", { maximumFractionDigits: value < 10 ? 2 : 1 });

const formatPeriod = (periodDays: number): string =>
  periodDays >= 365
    ? `${(periodDays / 365.25).toLocaleString("en-US", { maximumFractionDigits: 1 })} yr`
    : `${periodDays.toLocaleString("en-US", { maximumFractionDigits: 0 })} d`;

const getPlanetLabelText = (planet: PlanetDefinition, viewMode: ViewMode): string => {
  if (viewMode === "scientific") {
    return [
      planet.name,
      `a: ${formatAu(planet.orbitAu)} AU`,
      `e: ${getPlanetOrbitEccentricity(planet).toFixed(3)}`,
      `P: ${formatPeriod(planet.orbitalPeriodDays)}`
    ].join("\n");
  }

  if (viewMode === "educational") {
    return [planet.name, `${formatAu(planet.orbitAu)} AU from the Sun`].join("\n");
  }

  return planet.name;
};

const getRegionLabelText = (region: RegionDefinition, viewMode: ViewMode): string => {
  if (viewMode === "scientific") {
    return [
      region.name,
      `${formatAu(region.innerAu)}-${formatAu(region.outerAu)} AU`,
      region.id === "oort-cloud" ? "compressed spherical shell" : "compressed orbital region"
    ].join("\n");
  }

  if (viewMode === "educational") {
    const explanation =
      region.id === "asteroid-belt"
        ? "rocky disk between Mars and Jupiter"
        : region.id === "kuiper-belt"
          ? "icy outer belt beyond Neptune"
          : "distant comet reservoir";

    return [region.name, explanation].join("\n");
  }

  return region.name;
};

interface RegionVisualStyle {
  readonly color: string;
  readonly labelSize: number;
  readonly particleColor: string;
  readonly particleOpacity: number;
  readonly particleSize: number;
  readonly ringOpacity: number;
}

const REGION_VISUAL_STYLES: Readonly<
  Record<"asteroid-belt" | "kuiper-belt" | "oort-cloud", RegionVisualStyle>
> = {
  "asteroid-belt": {
    color: "#d6b27c",
    labelSize: 0.12,
    particleColor: "#f1d6ad",
    particleOpacity: 0.72,
    particleSize: 0.026,
    ringOpacity: 0.08
  },
  "kuiper-belt": {
    color: "#67e8f9",
    labelSize: 0.125,
    particleColor: "#93c5fd",
    particleOpacity: 0.64,
    particleSize: 0.032,
    ringOpacity: 0.07
  },
  "oort-cloud": {
    color: "#c084fc",
    labelSize: 0.14,
    particleColor: "#c4b5fd",
    particleOpacity: 0.28,
    particleSize: 0.05,
    ringOpacity: 0.022
  }
};

const PLANETS: readonly PlanetDefinition[] = [
  {
    displayColor: "#9ca3af",
    id: "mercury",
    inclinationDeg: 4,
    orbitAu: 0.387,
    orbitAngle: toRadians(34),
    orbitInclination: toRadians(4),
    name: "Mercury",
    orbitRadius: 1.55,
    orbitSpeed: orbitSpeedFromPeriod(88),
    orbitalPeriodDays: 88,
    radius: 0.075,
    radiusKm: 2439.7,
    rotationSpeed: 0.28,
    shortInfo: "Small rocky planet closest to the Sun.",
    texture: "plain",
    type: "Planet"
  },
  {
    displayColor: "#d6b27c",
    id: "venus",
    inclinationDeg: 3,
    orbitAu: 0.723,
    orbitAngle: toRadians(112),
    orbitInclination: toRadians(3),
    name: "Venus",
    orbitRadius: 2.18,
    orbitSpeed: orbitSpeedFromPeriod(224.7),
    orbitalPeriodDays: 224.7,
    radius: 0.13,
    radiusKm: 6051.8,
    rotationSpeed: -0.12,
    shortInfo: "Bright inner planet with a dense atmosphere.",
    texture: "plain",
    type: "Planet"
  },
  {
    displayColor: "#38bdf8",
    id: "earth",
    inclinationDeg: 0,
    orbitAu: 1,
    orbitAngle: toRadians(206),
    orbitInclination: 0,
    name: "Earth",
    orbitRadius: 3,
    orbitSpeed: orbitSpeedFromPeriod(365.25),
    orbitalPeriodDays: 365.25,
    radius: 0.2,
    radiusKm: 6371,
    rotationSpeed: 1.4,
    shortInfo: "Reference planet for near-Earth object approaches.",
    texture: "earth",
    type: "Planet"
  },
  {
    displayColor: "#c26a3a",
    id: "mars",
    inclinationDeg: 2,
    orbitAu: 1.524,
    orbitAngle: toRadians(284),
    orbitInclination: toRadians(2),
    name: "Mars",
    orbitRadius: 4.08,
    orbitSpeed: orbitSpeedFromPeriod(687),
    orbitalPeriodDays: 687,
    radius: 0.14,
    radiusKm: 3389.5,
    rotationSpeed: 1.2,
    shortInfo: "Rocky outer neighbor used as an orbital scale reference.",
    texture: "plain",
    type: "Planet"
  },
  {
    displayColor: "#d1a26d",
    id: "jupiter",
    inclinationDeg: 1,
    orbitAu: 5.203,
    orbitAngle: toRadians(328),
    orbitInclination: toRadians(1),
    name: "Jupiter",
    orbitRadius: 6.7,
    orbitSpeed: orbitSpeedFromPeriod(4332.6),
    orbitalPeriodDays: 4332.6,
    radius: 0.36,
    radiusKm: 69911,
    rotationSpeed: 2.4,
    shortInfo: "Largest planet, shown as a distant scale reference.",
    texture: "plain",
    type: "Planet"
  },
  {
    displayColor: "#c9a46a",
    id: "saturn",
    inclinationDeg: 2,
    orbitAu: 9.537,
    orbitAngle: toRadians(78),
    orbitInclination: toRadians(2),
    name: "Saturn",
    orbitRadius: 8.65,
    orbitSpeed: orbitSpeedFromPeriod(10_759),
    orbitalPeriodDays: 10_759,
    radius: 0.32,
    radiusKm: 58_232,
    rotationSpeed: 2.1,
    shortInfo: "Ringed gas giant and strong visual landmark in the outer system.",
    texture: "plain",
    type: "Planet"
  },
  {
    displayColor: "#7dd3fc",
    id: "uranus",
    inclinationDeg: 1,
    orbitAu: 19.191,
    orbitAngle: toRadians(156),
    orbitInclination: toRadians(1),
    name: "Uranus",
    orbitRadius: 10.7,
    orbitSpeed: orbitSpeedFromPeriod(30_687),
    orbitalPeriodDays: 30_687,
    radius: 0.23,
    radiusKm: 25_362,
    rotationSpeed: -1.4,
    shortInfo: "Ice giant represented as a pale blue outer reference body.",
    texture: "plain",
    type: "Planet"
  },
  {
    displayColor: "#2563eb",
    id: "neptune",
    inclinationDeg: 2,
    orbitAu: 30.07,
    orbitAngle: toRadians(238),
    orbitInclination: toRadians(2),
    name: "Neptune",
    orbitRadius: 12.7,
    orbitSpeed: orbitSpeedFromPeriod(60_190),
    orbitalPeriodDays: 60_190,
    radius: 0.23,
    radiusKm: 24_622,
    rotationSpeed: 1.5,
    shortInfo: "Outer ice giant that marks the far planetary boundary in this view.",
    texture: "plain",
    type: "Planet"
  }
];

const MOONS: readonly MoonDefinition[] = [
  {
    angleDeg: 24,
    displayColor: "#cbd5e1",
    id: "moon",
    name: "Moon",
    orbitRadius: 0.34,
    orbitalPeriodDays: 27.3,
    parentPlanet: "earth",
    radius: 0.055,
    radiusKm: 1737.4,
    shortInfo: "Earth's natural satellite, scaled up for visual legibility.",
    type: "Moon"
  },
  {
    angleDeg: 80,
    displayColor: "#a8a29e",
    id: "phobos",
    name: "Phobos",
    orbitRadius: 0.22,
    orbitalPeriodDays: 0.32,
    parentPlanet: "mars",
    radius: 0.035,
    radiusKm: 11.1,
    shortInfo: "Inner moon of Mars, rendered as a compact orbital marker.",
    type: "Moon"
  },
  {
    angleDeg: 240,
    displayColor: "#d6d3d1",
    id: "deimos",
    name: "Deimos",
    orbitRadius: 0.31,
    orbitalPeriodDays: 1.26,
    parentPlanet: "mars",
    radius: 0.032,
    radiusKm: 6.2,
    shortInfo: "Outer moon of Mars, included for local context around the planet.",
    type: "Moon"
  },
  {
    angleDeg: 40,
    displayColor: "#facc15",
    id: "io",
    name: "Io",
    orbitRadius: 0.52,
    orbitalPeriodDays: 1.77,
    parentPlanet: "jupiter",
    radius: 0.052,
    radiusKm: 1821.6,
    shortInfo: "Volcanically active Galilean moon of Jupiter.",
    type: "Moon"
  },
  {
    angleDeg: 116,
    displayColor: "#e5e7eb",
    id: "europa",
    name: "Europa",
    orbitRadius: 0.66,
    orbitalPeriodDays: 3.55,
    parentPlanet: "jupiter",
    radius: 0.047,
    radiusKm: 1560.8,
    shortInfo: "Icy Galilean moon, useful as a recognizable outer-system target.",
    type: "Moon"
  },
  {
    angleDeg: 205,
    displayColor: "#9ca3af",
    id: "ganymede",
    name: "Ganymede",
    orbitRadius: 0.82,
    orbitalPeriodDays: 7.15,
    parentPlanet: "jupiter",
    radius: 0.06,
    radiusKm: 2634.1,
    shortInfo: "Largest moon in the Solar System.",
    type: "Moon"
  },
  {
    angleDeg: 302,
    displayColor: "#cbd5e1",
    id: "callisto",
    name: "Callisto",
    orbitRadius: 1,
    orbitalPeriodDays: 16.69,
    parentPlanet: "jupiter",
    radius: 0.055,
    radiusKm: 2410.3,
    shortInfo: "Distant Galilean moon, used to show Jupiter's moon system.",
    type: "Moon"
  },
  {
    angleDeg: 126,
    displayColor: "#fcd34d",
    id: "titan",
    name: "Titan",
    orbitRadius: 0.68,
    orbitalPeriodDays: 15.95,
    parentPlanet: "saturn",
    radius: 0.058,
    radiusKm: 2574.7,
    shortInfo: "Saturn's largest moon, represented near the ringed planet.",
    type: "Moon"
  },
  {
    angleDeg: 280,
    displayColor: "#e0f2fe",
    id: "enceladus",
    name: "Enceladus",
    orbitRadius: 0.48,
    orbitalPeriodDays: 1.37,
    parentPlanet: "saturn",
    radius: 0.036,
    radiusKm: 252.1,
    shortInfo: "Small icy moon of Saturn, included as a scientific exploration cue.",
    type: "Moon"
  },
  {
    angleDeg: 70,
    displayColor: "#c7d2fe",
    id: "triton",
    name: "Triton",
    orbitRadius: 0.54,
    orbitalPeriodDays: 5.88,
    parentPlanet: "neptune",
    radius: 0.048,
    radiusKm: 1353.4,
    shortInfo: "Largest moon of Neptune, placed as an outer-system waypoint.",
    type: "Moon"
  }
];

const MINOR_BODIES: readonly MinorBodyDefinition[] = [
  {
    angleDeg: 18,
    displayColor: "#a8a29e",
    id: "ceres",
    name: "Ceres",
    orbitAu: 2.77,
    orbitRadius: 5.25,
    orbitalPeriodDays: 1682,
    radius: 0.07,
    radiusKm: 473,
    shortInfo: "Largest object in the asteroid belt and a recognized dwarf planet.",
    type: "Dwarf Planet"
  },
  {
    angleDeg: 306,
    displayColor: "#cbd5e1",
    id: "pluto",
    name: "Pluto",
    orbitAu: 39.48,
    orbitRadius: 13.8,
    orbitalPeriodDays: 90_560,
    radius: 0.085,
    radiusKm: 1188.3,
    shortInfo: "Dwarf planet in the Kuiper belt, included as an outer-system waypoint.",
    type: "Dwarf Planet"
  },
  {
    angleDeg: 132,
    displayColor: "#e5e7eb",
    id: "haumea",
    name: "Haumea",
    orbitAu: 43.13,
    orbitRadius: 14.25,
    orbitalPeriodDays: 103_774,
    radius: 0.065,
    radiusKm: 816,
    shortInfo: "Fast-rotating dwarf planet in the trans-Neptunian region.",
    type: "Dwarf Planet"
  },
  {
    angleDeg: 216,
    displayColor: "#f8fafc",
    id: "makemake",
    name: "Makemake",
    orbitAu: 45.79,
    orbitRadius: 14.55,
    orbitalPeriodDays: 112_897,
    radius: 0.07,
    radiusKm: 715,
    shortInfo: "Bright Kuiper belt dwarf planet.",
    type: "Dwarf Planet"
  },
  {
    angleDeg: 54,
    displayColor: "#dbeafe",
    id: "eris",
    name: "Eris",
    orbitAu: 67.86,
    orbitRadius: 15.8,
    orbitalPeriodDays: 203_830,
    radius: 0.078,
    radiusKm: 1163,
    shortInfo: "Massive distant dwarf planet used as a far outer-system marker.",
    type: "Dwarf Planet"
  },
  {
    angleDeg: 252,
    displayColor: "#a7f3d0",
    id: "halley",
    name: "Halley's Comet",
    orbitAu: 17.8,
    orbitRadius: 11.4,
    orbitalPeriodDays: 27_375,
    radius: 0.045,
    radiusKm: 5.5,
    shortInfo: "Periodic comet marker with an intentionally simplified orbit.",
    type: "Comet"
  }
];

const REGIONS: readonly RegionDefinition[] = [
  {
    displayColor: "#d6b27c",
    id: "asteroid-belt",
    innerAu: 2.2,
    innerRadius: 4.65,
    name: "Asteroid Belt",
    opacity: 0.08,
    outerAu: 3.3,
    outerRadius: 5.95,
    radiusKm: 0,
    shortInfo: "Dense population of rocky bodies between Mars and Jupiter.",
    type: "Region"
  },
  {
    displayColor: "#67e8f9",
    id: "kuiper-belt",
    innerAu: 30,
    innerRadius: 12.6,
    name: "Kuiper Belt",
    opacity: 0.07,
    outerAu: 50,
    outerRadius: 15.2,
    radiusKm: 0,
    shortInfo: "Outer belt of icy bodies beyond Neptune, including Pluto-like objects.",
    type: "Region"
  },
  {
    displayColor: "#c084fc",
    id: "oort-cloud",
    innerAu: 2000,
    innerRadius: 18.4,
    name: "Oort Cloud",
    opacity: 0.024,
    outerAu: 100_000,
    outerRadius: 22.8,
    radiusKm: 0,
    shortInfo: "Conceptual far comet reservoir, shown compressed as an outer halo.",
    type: "Region"
  }
];

export const SUN_SUMMARY: ReferenceBodySummary = {
  displayColor: "#facc15",
  id: "sun",
  name: "Sun",
  radiusKm: 696_340,
  shortInfo: "Central star and visual anchor for the orbital scene.",
  type: "Star"
};

export const REFERENCE_BODIES: readonly ReferenceBodySummary[] = [
  SUN_SUMMARY,
  ...PLANETS,
  ...MOONS,
  ...MINOR_BODIES,
  ...REGIONS
];

export const getReferenceBodyBreadcrumb = (bodyId: ReferenceBodyId): readonly string[] => {
  const moon = MOONS.find((candidate) => candidate.id === bodyId);

  if (moon !== undefined) {
    const parent = PLANETS.find((planet) => planet.id === moon.parentPlanet);

    return ["Solar System", parent?.name ?? "Planet", moon.name];
  }

  const minorBody = MINOR_BODIES.find((candidate) => candidate.id === bodyId);

  if (minorBody !== undefined) {
    if (minorBody.id === "ceres") {
      return ["Solar System", "Asteroid Belt", minorBody.name];
    }

    if (minorBody.type === "Comet") {
      return ["Solar System", "Comets", minorBody.name];
    }

    return ["Solar System", "Kuiper Belt", minorBody.name];
  }

  const planet = PLANETS.find((candidate) => candidate.id === bodyId);

  if (planet !== undefined) {
    return ["Solar System", "Sun", planet.name];
  }

  const region = REGIONS.find((candidate) => candidate.id === bodyId);

  if (region !== undefined) {
    return ["Solar System", region.name];
  }

  return ["Solar System", "Sun"];
};

const orbitalElapsedSecondsFromTimeMs = (timeMs: number): number => timeMs / 86_400_000;

const getVisualOrbitRadius = (
  orbit: Pick<PlanetDefinition | MinorBodyDefinition, "orbitAu" | "orbitRadius">,
  scaleMode: SolarScaleMode
): number => {
  if (scaleMode === "compressed") {
    return Math.max(0.95, orbit.orbitAu ** 0.62 * 1.9);
  }

  if (scaleMode === "logarithmic") {
    return Math.log1p(orbit.orbitAu) * 4.2;
  }

  if (scaleMode === "realistic") {
    return Math.min(58, Math.max(1.05, orbit.orbitAu * 0.52 + 0.92));
  }

  return orbit.orbitRadius;
};

const getOrbitalPosition = ({
  orbitAngle,
  orbitInclination,
  orbitRadius
}: OrbitalRuntime): Vector3 => {
  const y = Math.sin(orbitAngle) * orbitRadius * Math.sin(orbitInclination) * 0.22;

  return new Vector3(Math.cos(orbitAngle) * orbitRadius, y, Math.sin(orbitAngle) * orbitRadius);
};

const getBodyHitRadius = (radius: number, multiplier: number, minimum: number): number =>
  Math.max(radius * multiplier, minimum);

const getPlanetRuntime = (
  planet: PlanetDefinition,
  elapsedSeconds: number,
  scaleMode: SolarScaleMode
): OrbitalRuntime => {
  const orbitRadius = getVisualOrbitRadius(planet, scaleMode);

  return {
    orbitAngle: planet.orbitAngle + planet.orbitSpeed * elapsedSeconds,
    orbitInclination: planet.orbitInclination,
    orbitRadius,
    orbitSpeed: planet.orbitSpeed
  };
};

const getMoonRuntime = (moon: MoonDefinition, elapsedSeconds: number): OrbitalRuntime => ({
  orbitAngle:
    toRadians(moon.angleDeg) + orbitSpeedFromPeriod(moon.orbitalPeriodDays) * elapsedSeconds,
  orbitInclination: 0,
  orbitRadius: moon.orbitRadius,
  orbitSpeed: orbitSpeedFromPeriod(moon.orbitalPeriodDays)
});

const getMinorBodyRuntime = (
  body: MinorBodyDefinition,
  elapsedSeconds: number,
  scaleMode: SolarScaleMode
): OrbitalRuntime => ({
  orbitAngle:
    toRadians(body.angleDeg) + orbitSpeedFromPeriod(body.orbitalPeriodDays) * elapsedSeconds,
  orbitInclination: 0.035,
  orbitRadius: getVisualOrbitRadius(body, scaleMode),
  orbitSpeed: orbitSpeedFromPeriod(body.orbitalPeriodDays)
});

const getPlanetPosition = (
  planet: PlanetDefinition,
  elapsedSeconds: number,
  scaleMode: SolarScaleMode
): Vector3 => getOrbitalPosition(getPlanetRuntime(planet, elapsedSeconds, scaleMode));

const getMoonPosition = (
  moon: MoonDefinition,
  elapsedSeconds: number,
  scaleMode: SolarScaleMode
): Vector3 => {
  const parent = PLANETS.find((planet) => planet.id === moon.parentPlanet);

  if (parent === undefined) {
    return new Vector3(0, 0, 0);
  }

  const parentPosition = getPlanetPosition(parent, elapsedSeconds, scaleMode);

  return parentPosition.add(getOrbitalPosition(getMoonRuntime(moon, elapsedSeconds)));
};

const getMinorBodyPosition = (
  body: MinorBodyDefinition,
  elapsedSeconds: number,
  scaleMode: SolarScaleMode
): Vector3 => getOrbitalPosition(getMinorBodyRuntime(body, elapsedSeconds, scaleMode));

export const getReferenceBodyPosition = (
  bodyId: ReferenceBodyId,
  simulationTime: string,
  scaleMode: SolarScaleMode = "cognitive"
): Vector3 => getReferenceBodyPositionAtMs(bodyId, Date.parse(simulationTime), scaleMode);

export const getReferenceBodyPositionAtMs = (
  bodyId: ReferenceBodyId,
  timeMs: number,
  scaleMode: SolarScaleMode = "cognitive"
): Vector3 => {
  const safeTimeMs = Number.isFinite(timeMs) ? timeMs : Date.now();
  const elapsedSeconds = orbitalElapsedSecondsFromTimeMs(safeTimeMs);

  return getReferenceBodyPositionAtElapsedSeconds(bodyId, elapsedSeconds, scaleMode);
};

export const getReferenceBodyPositionAtElapsedSeconds = (
  bodyId: ReferenceBodyId,
  elapsedSeconds: number,
  scaleMode: SolarScaleMode = "cognitive"
): Vector3 => {
  if (bodyId === "sun") {
    return new Vector3(0, 0, 0);
  }

  const planet = PLANETS.find((candidate) => candidate.id === bodyId);

  if (planet !== undefined) {
    return getPlanetPosition(planet, elapsedSeconds, scaleMode);
  }

  const moon = MOONS.find((candidate) => candidate.id === bodyId);

  if (moon !== undefined) {
    return getMoonPosition(moon, elapsedSeconds, scaleMode);
  }

  const minorBody = MINOR_BODIES.find((candidate) => candidate.id === bodyId);

  if (minorBody !== undefined) {
    return getMinorBodyPosition(minorBody, elapsedSeconds, scaleMode);
  }

  const region = REGIONS.find((candidate) => candidate.id === bodyId);

  if (region !== undefined) {
    const radius = getRegionRadius(region, "outer", scaleMode);

    return new Vector3(radius * 0.62, 0, radius * 0.36);
  }

  return new Vector3(0, 0, 0);
};

const getRegionRadius = (
  region: Pick<RegionDefinition, "innerAu" | "innerRadius" | "outerAu" | "outerRadius">,
  edge: "inner" | "outer",
  scaleMode: SolarScaleMode
): number => {
  const orbitAu = edge === "inner" ? region.innerAu : region.outerAu;
  const orbitRadius = edge === "inner" ? region.innerRadius : region.outerRadius;

  return getVisualOrbitRadius({ orbitAu, orbitRadius }, scaleMode);
};

const seededNoise = (index: number): number => {
  const value = Math.sin(index * 12.9898 + 78.233) * 43_758.5453;

  return value - Math.floor(value);
};

const createOortCloudGeometry = (
  innerRadius: number,
  outerRadius: number,
  particleCount: number
): BufferGeometry => {
  const vertices = new Float32Array(particleCount * 3);
  const shellThickness = Math.max(0.1, outerRadius - innerRadius);

  for (let index = 0; index < particleCount; index += 1) {
    const u = seededNoise(index * 4 + 1);
    const v = seededNoise(index * 4 + 2);
    const radialJitter = seededNoise(index * 4 + 3);
    const waveNoise = Math.sin(index * 0.73) * 0.5 + Math.cos(index * 0.37) * 0.5;
    const theta = Math.PI * 2 * u;
    const phi = Math.acos(2 * v - 1);
    const radius =
      innerRadius +
      shellThickness * (0.16 + radialJitter * 0.84) +
      waveNoise * shellThickness * 0.035;
    const sinPhi = Math.sin(phi);
    const vertexIndex = index * 3;

    vertices[vertexIndex] = Math.cos(theta) * sinPhi * radius;
    vertices[vertexIndex + 1] = Math.cos(phi) * radius * 0.62;
    vertices[vertexIndex + 2] = Math.sin(theta) * sinPhi * radius;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

const createAsteroidBeltGeometry = (
  innerRadius: number,
  outerRadius: number,
  particleCount: number
): BufferGeometry => {
  const vertices = new Float32Array(particleCount * 3);
  const radiusRange = Math.max(0.1, outerRadius - innerRadius);

  for (let index = 0; index < particleCount; index += 1) {
    const angle = Math.PI * 2 * seededNoise(index * 5 + 11);
    const radialNoise = seededNoise(index * 5 + 12);
    const clumpNoise = seededNoise(index * 5 + 13);
    const radius = innerRadius + radiusRange * (0.08 + radialNoise * 0.92);
    const verticalNoise = seededNoise(index * 5 + 14) - 0.5;
    const spiralOffset = Math.sin(angle * 7 + clumpNoise * 3.4) * 0.045;
    const vertexIndex = index * 3;

    vertices[vertexIndex] = Math.cos(angle + spiralOffset) * radius;
    vertices[vertexIndex + 1] = verticalNoise * 0.08;
    vertices[vertexIndex + 2] = Math.sin(angle + spiralOffset) * radius;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

const createAsteroidBeltRockGeometry = (
  innerRadius: number,
  outerRadius: number,
  particleCount: number
): BufferGeometry => {
  const vertices = new Float32Array(particleCount * 3);
  const radiusRange = Math.max(0.1, outerRadius - innerRadius);

  for (let index = 0; index < particleCount; index += 1) {
    const angle = Math.PI * 2 * seededNoise(index * 7 + 51);
    const radialNoise = seededNoise(index * 7 + 52);
    const familyNoise = seededNoise(index * 7 + 53);
    const radius = innerRadius + radiusRange * (0.14 + radialNoise * 0.78);
    const clump = Math.sin(angle * 11 + familyNoise * 6.2) * 0.08;
    const vertexIndex = index * 3;

    vertices[vertexIndex] = Math.cos(angle + clump) * radius;
    vertices[vertexIndex + 1] = (seededNoise(index * 7 + 54) - 0.5) * 0.16;
    vertices[vertexIndex + 2] = Math.sin(angle + clump) * radius;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

const createKuiperBeltGeometry = (
  innerRadius: number,
  outerRadius: number,
  particleCount: number
): BufferGeometry => {
  const vertices = new Float32Array(particleCount * 3);
  const radiusRange = Math.max(0.1, outerRadius - innerRadius);

  for (let index = 0; index < particleCount; index += 1) {
    const angle = Math.PI * 2 * seededNoise(index * 9 + 101);
    const radialNoise = seededNoise(index * 9 + 102);
    const coldFamilyNoise = seededNoise(index * 9 + 103);
    const radius = innerRadius + radiusRange * (0.06 + radialNoise * 0.94);
    const verticalNoise = seededNoise(index * 9 + 104) - 0.5;
    const resonanceRipple = Math.sin(angle * 5 + coldFamilyNoise * 8.4) * 0.09;
    const vertexIndex = index * 3;

    vertices[vertexIndex] = Math.cos(angle + resonanceRipple) * radius;
    vertices[vertexIndex + 1] = verticalNoise * 0.28;
    vertices[vertexIndex + 2] = Math.sin(angle + resonanceRipple) * radius;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();

  return geometry;
};

interface EarthTextures {
  readonly cloudMap: CanvasTexture;
  readonly diffuseMap: CanvasTexture;
  readonly emissiveMap: CanvasTexture;
  readonly normalMap: CanvasTexture;
}

interface SaturnTextures {
  readonly diffuseMap: CanvasTexture;
  readonly ringColorMap: CanvasTexture;
  readonly ringAlphaMap: CanvasTexture;
}

const createTexture = (
  canvas: HTMLCanvasElement,
  colorSpace?: typeof SRGBColorSpace
): CanvasTexture => {
  const texture = new CanvasTexture(canvas);

  if (colorSpace !== undefined) {
    texture.colorSpace = colorSpace;
  }

  return texture;
};

const drawLandMass = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  rotation: number
): void => {
  context.beginPath();
  context.ellipse(x, y, width, height, rotation, 0, Math.PI * 2);
  context.fill();
};

const drawCloudBand = (
  context: CanvasRenderingContext2D,
  y: number,
  alpha: number,
  offset: number
): void => {
  context.globalAlpha = alpha;
  context.beginPath();
  context.moveTo(0, y);
  context.bezierCurveTo(120, y - 18 + offset, 250, y + 20, 512, y - 10 - offset);
  context.stroke();
  context.globalAlpha = 1;
};

const createEarthDiffuseMap = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");

  if (context === null) {
    return createTexture(canvas, SRGBColorSpace);
  }

  const ocean = context.createLinearGradient(0, 0, 0, canvas.height);
  ocean.addColorStop(0, "#113c91");
  ocean.addColorStop(0.45, "#0b63b6");
  ocean.addColorStop(1, "#062b66");
  context.fillStyle = ocean;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "rgba(8, 47, 73, 0.34)";
  for (let y = 22; y < canvas.height; y += 38) {
    context.fillRect(0, y, canvas.width, 4);
  }

  context.fillStyle = "#166534";
  const continents = [
    [92, 90, 34, 52, -0.45],
    [130, 142, 24, 54, 0.2],
    [214, 92, 52, 28, 0.08],
    [264, 128, 28, 56, -0.1],
    [324, 94, 72, 32, 0.02],
    [386, 150, 46, 22, 0.22],
    [454, 168, 20, 14, -0.1]
  ] as const;

  for (const [x, y, width, height, rotation] of continents) {
    drawLandMass(context, x, y, width, height, rotation);
  }

  context.fillStyle = "#84cc16";
  context.globalAlpha = 0.32;
  drawLandMass(context, 96, 74, 16, 9, -0.4);
  drawLandMass(context, 318, 82, 22, 9, 0.18);
  drawLandMass(context, 364, 108, 34, 10, 0.05);
  context.globalAlpha = 1;

  context.fillStyle = "rgba(255, 255, 255, 0.8)";
  context.fillRect(0, 0, canvas.width, 16);
  context.fillRect(0, canvas.height - 18, canvas.width, 18);

  const terminator = context.createLinearGradient(0, 0, canvas.width, 0);
  terminator.addColorStop(0, "rgba(0, 0, 0, 0.24)");
  terminator.addColorStop(0.42, "rgba(0, 0, 0, 0)");
  terminator.addColorStop(0.82, "rgba(0, 0, 0, 0.18)");
  terminator.addColorStop(1, "rgba(0, 0, 0, 0.36)");
  context.fillStyle = terminator;
  context.fillRect(0, 0, canvas.width, canvas.height);

  return createTexture(canvas, SRGBColorSpace);
};

const createEarthNormalMap = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");

  if (context === null) {
    return createTexture(canvas);
  }

  context.fillStyle = "rgb(128, 128, 255)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(92, 116, 236, 0.34)";

  for (const [x, y, width, height, rotation] of [
    [46, 44, 17, 25, -0.45],
    [65, 71, 12, 27, 0.2],
    [107, 46, 26, 14, 0.08],
    [132, 64, 14, 28, -0.1],
    [162, 47, 36, 16, 0.02],
    [193, 75, 23, 11, 0.22]
  ] as const) {
    drawLandMass(context, x, y, width, height, rotation);
  }

  return createTexture(canvas);
};

const createEarthEmissiveMap = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");

  if (context === null) {
    return createTexture(canvas, SRGBColorSpace);
  }

  context.fillStyle = "#000000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(255, 214, 126, 0.72)";

  for (const [x, y, radius] of [
    [108, 44, 1.4],
    [118, 48, 1.1],
    [130, 58, 1.2],
    [154, 50, 1.3],
    [170, 54, 1.1],
    [186, 67, 1.2],
    [58, 44, 1.2],
    [68, 58, 1],
    [216, 78, 1]
  ] as const) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "rgba(255, 236, 175, 0.42)";
  for (let index = 0; index < 36; index += 1) {
    const x = seededNoise(index * 3 + 41) * canvas.width;
    const y = seededNoise(index * 3 + 42) * canvas.height;
    const radius = 0.55 + seededNoise(index * 3 + 43) * 0.9;

    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  return createTexture(canvas, SRGBColorSpace);
};

const createEarthCloudMap = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");

  if (context === null) {
    return createTexture(canvas, SRGBColorSpace);
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "rgba(255, 255, 255, 0.74)";
  context.lineWidth = 4;
  drawCloudBand(context, 58, 0.42, 4);
  drawCloudBand(context, 120, 0.34, -6);
  drawCloudBand(context, 184, 0.38, 8);
  context.lineWidth = 2;
  drawCloudBand(context, 84, 0.24, -10);
  drawCloudBand(context, 154, 0.26, 11);

  context.fillStyle = "rgba(255, 255, 255, 0.44)";
  for (const [x, y, width, height, rotation] of [
    [80, 92, 28, 10, -0.2],
    [172, 58, 42, 12, 0.1],
    [302, 142, 38, 11, -0.12],
    [414, 92, 46, 13, 0.18]
  ] as const) {
    drawLandMass(context, x, y, width, height, rotation);
  }

  return createTexture(canvas, SRGBColorSpace);
};

const createEarthTextures = (): EarthTextures => ({
  cloudMap: createEarthCloudMap(),
  diffuseMap: createEarthDiffuseMap(),
  emissiveMap: createEarthEmissiveMap(),
  normalMap: createEarthNormalMap()
});

const createSaturnDiffuseMap = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");

  if (context === null) {
    return createTexture(canvas, SRGBColorSpace);
  }

  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#f3d69b");
  gradient.addColorStop(0.22, "#b8874d");
  gradient.addColorStop(0.34, "#e8c982");
  gradient.addColorStop(0.48, "#a36d38");
  gradient.addColorStop(0.58, "#f2d59a");
  gradient.addColorStop(0.76, "#c6965a");
  gradient.addColorStop(1, "#8f6237");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 18; y < canvas.height; y += 18) {
    const alpha = 0.12 + seededNoise(y) * 0.16;
    context.fillStyle = `rgba(255, 244, 214, ${alpha.toFixed(3)})`;
    context.fillRect(0, y, canvas.width, 4 + seededNoise(y + 4) * 5);
  }

  for (let y = 10; y < canvas.height; y += 9) {
    const alpha = 0.06 + seededNoise(y + 81) * 0.09;
    context.fillStyle = `rgba(90, 54, 24, ${alpha.toFixed(3)})`;
    context.fillRect(0, y, canvas.width, 1 + seededNoise(y + 82) * 2);
  }

  context.fillStyle = "rgba(116, 72, 32, 0.18)";
  drawLandMass(context, 372, 112, 62, 18, -0.08);
  drawLandMass(context, 406, 130, 34, 8, 0.12);

  const texture = createTexture(canvas, SRGBColorSpace);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;

  return texture;
};

const createSaturnRingColorMap = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 16;
  const context = canvas.getContext("2d");

  if (context === null) {
    return createTexture(canvas, SRGBColorSpace);
  }

  const gradient = context.createLinearGradient(0, 0, canvas.width, 0);
  gradient.addColorStop(0, "#4b3828");
  gradient.addColorStop(0.16, "#d7bd86");
  gradient.addColorStop(0.28, "#f2dfb1");
  gradient.addColorStop(0.42, "#8f6d43");
  gradient.addColorStop(0.49, "#2c2118");
  gradient.addColorStop(0.58, "#c6a36f");
  gradient.addColorStop(0.76, "#f5dfac");
  gradient.addColorStop(0.92, "#9a774d");
  gradient.addColorStop(1, "#3b2b1f");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const texture = createTexture(canvas, SRGBColorSpace);
  texture.anisotropy = 4;

  return texture;
};

const createSaturnRingAlphaMap = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 16;
  const context = canvas.getContext("2d");

  if (context === null) {
    return createTexture(canvas);
  }

  const gradient = context.createLinearGradient(0, 0, canvas.width, 0);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0)");
  gradient.addColorStop(0.14, "rgba(255, 255, 255, 0.38)");
  gradient.addColorStop(0.24, "rgba(255, 255, 255, 0.72)");
  gradient.addColorStop(0.34, "rgba(255, 255, 255, 0.26)");
  gradient.addColorStop(0.42, "rgba(255, 255, 255, 0.58)");
  gradient.addColorStop(0.48, "rgba(255, 255, 255, 0.06)");
  gradient.addColorStop(0.54, "rgba(255, 255, 255, 0.36)");
  gradient.addColorStop(0.62, "rgba(255, 255, 255, 0.74)");
  gradient.addColorStop(0.76, "rgba(255, 255, 255, 0.52)");
  gradient.addColorStop(0.92, "rgba(255, 255, 255, 0.24)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");

  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const texture = createTexture(canvas);
  texture.anisotropy = 4;

  return texture;
};

const createSaturnTextures = (): SaturnTextures => ({
  diffuseMap: createSaturnDiffuseMap(),
  ringColorMap: createSaturnRingColorMap(),
  ringAlphaMap: createSaturnRingAlphaMap()
});

interface PlanetMeshProps {
  readonly bodyRenderMode: BodyRenderMode;
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly moons: readonly MoonDefinition[];
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
  readonly orbitVisibility: OrbitVisibility;
  readonly planet: PlanetDefinition;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly viewMode: ViewMode;
}

function PlanetMesh({
  bodyRenderMode,
  clockRef,
  isSelected,
  labelDensity,
  moons,
  onSelect,
  orbitVisibility,
  planet,
  scaleMode,
  selectedBodyId,
  viewMode
}: PlanetMeshProps): JSX.Element {
  const earthTextures = useMemo(
    () => (planet.texture === "earth" ? createEarthTextures() : null),
    [planet.texture]
  );
  const saturnTextures = useMemo(
    () => (planet.id === "saturn" ? createSaturnTextures() : null),
    [planet.id]
  );
  const earthNormalScale = useMemo(() => new Vector2(0.26, 0.26), []);
  const initialRuntime = useMemo(
    () => getPlanetRuntime(planet, clockRef.current.orbitalElapsedSeconds, scaleMode),
    [clockRef, planet, scaleMode]
  );
  const initialPositionRef = useRef<Vector3>(getOrbitalPosition(initialRuntime));
  const bodyRef = useRef<Mesh | null>(null);
  const cloudRef = useRef<Mesh | null>(null);
  const groupRef = useRef<Group | null>(null);
  const ringRef = useRef<Mesh | null>(null);
  const runtimeRef = useRef<OrbitalRuntime>(initialRuntime);
  const runtimeRevisionRef = useRef(clockRef.current.revision);
  const [isHovered, setIsHovered] = useState(false);
  const labelPosition = [0, planet.radius + 0.18, 0] as const;
  const usesRealisticMaterial = bodyRenderMode === "realistic";
  const usesBlueprintMaterial = bodyRenderMode === "blueprint";
  const usesWireframeMaterial = bodyRenderMode === "wireframe" || usesBlueprintMaterial;

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;
    const runtime = runtimeRef.current;

    if (runtimeRevisionRef.current !== clock.revision) {
      runtime.orbitAngle = planet.orbitAngle + planet.orbitSpeed * clock.orbitalElapsedSeconds;
      runtimeRevisionRef.current = clock.revision;
    }

    const orbitDelta =
      clock.mode === "realtime" ? clock.smoothedDeltaSeconds : clock.scaledDeltaSeconds;
    runtime.orbitAngle += runtime.orbitSpeed * orbitDelta;
    runtime.orbitInclination = planet.orbitInclination;
    runtime.orbitRadius = getVisualOrbitRadius(planet, scaleMode);
    runtime.orbitSpeed = planet.orbitSpeed;

    const nextPosition = getOrbitalPosition(runtime);
    group.position.set(nextPosition.x, nextPosition.y, nextPosition.z);

    if (bodyRef.current !== null) {
      bodyRef.current.rotation.y += planet.rotationSpeed * clock.scaledDeltaSeconds;
    }

    if (cloudRef.current !== null) {
      cloudRef.current.rotation.y += planet.rotationSpeed * 1.18 * clock.scaledDeltaSeconds;
    }

    if (ringRef.current !== null) {
      ringRef.current.rotation.z += 0.08 * clock.scaledDeltaSeconds;
    }
  });

  return (
    <group ref={groupRef} position={initialPositionRef.current}>
      <mesh
        ref={bodyRef}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(planet.id);
        }}
        onPointerOut={() => {
          setIsHovered(false);
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          setIsHovered(true);
        }}
      >
        <sphereGeometry args={[planet.radius, 48, 48]} />
        {usesWireframeMaterial ? (
          <meshBasicMaterial
            color={usesBlueprintMaterial ? "#67e8f9" : planet.displayColor}
            opacity={usesBlueprintMaterial ? 0.82 : 0.72}
            transparent
            wireframe
          />
        ) : (
          <meshStandardMaterial
            color={
              usesRealisticMaterial && (planet.texture === "earth" || planet.id === "saturn")
                ? "#ffffff"
                : planet.displayColor
            }
            emissive={usesRealisticMaterial && planet.texture === "earth" ? "#fbbf24" : "#000000"}
            emissiveIntensity={usesRealisticMaterial && planet.texture === "earth" ? 0.16 : 0}
            emissiveMap={usesRealisticMaterial ? (earthTextures?.emissiveMap ?? null) : null}
            map={
              usesRealisticMaterial
                ? (earthTextures?.diffuseMap ?? saturnTextures?.diffuseMap ?? null)
                : null
            }
            metalness={planet.texture === "earth" ? 0.12 : 0.04}
            normalMap={usesRealisticMaterial ? (earthTextures?.normalMap ?? null) : null}
            roughness={planet.texture === "earth" ? 0.42 : planet.id === "saturn" ? 0.72 : 0.66}
            {...(usesRealisticMaterial && earthTextures !== null
              ? { normalScale: earthNormalScale }
              : {})}
          />
        )}
      </mesh>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect(planet.id);
        }}
      >
        <sphereGeometry args={[getBodyHitRadius(planet.radius, 2.25, 0.18), 20, 20]} />
        <meshBasicMaterial depthWrite={false} opacity={0} transparent />
      </mesh>
      {planet.id === "earth" && earthTextures !== null && usesRealisticMaterial ? (
        <>
          <mesh ref={cloudRef}>
            <sphereGeometry args={[planet.radius * 1.035, 48, 48]} />
            <meshStandardMaterial
              color="#f8fafc"
              depthWrite={false}
              map={earthTextures.cloudMap}
              opacity={0.42}
              transparent
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[planet.radius * 1.075, 48, 48]} />
            <meshStandardMaterial color="#93c5fd" opacity={0.08} transparent />
          </mesh>
        </>
      ) : null}
      {planet.id === "saturn" && saturnTextures !== null ? (
        <>
          <mesh ref={ringRef} rotation={[Math.PI / 2.55, 0.12, 0.24]}>
            <ringGeometry args={[planet.radius * 1.36, planet.radius * 2.56, 160]} />
            {usesWireframeMaterial ? (
              <meshBasicMaterial
                color={usesBlueprintMaterial ? "#67e8f9" : "#cbd5e1"}
                opacity={usesBlueprintMaterial ? 0.58 : 0.34}
                side={DoubleSide}
                transparent
                wireframe
              />
            ) : (
              <meshStandardMaterial
                alphaMap={usesRealisticMaterial ? saturnTextures.ringAlphaMap : null}
                color={usesRealisticMaterial ? "#ffffff" : planet.displayColor}
                depthWrite={false}
                map={usesRealisticMaterial ? saturnTextures.ringColorMap : null}
                opacity={0.78}
                roughness={0.82}
                side={DoubleSide}
                transparent
              />
            )}
          </mesh>
          <mesh rotation={[Math.PI / 2.55, 0.12, 0.24]}>
            <ringGeometry args={[planet.radius * 1.05, planet.radius * 1.22, 96]} />
            <meshBasicMaterial color="#7c4a1f" opacity={0.18} side={DoubleSide} transparent />
          </mesh>
        </>
      ) : null}
      {isSelected ? (
        <>
          <mesh>
            <sphereGeometry args={[planet.radius * 1.92, 36, 36]} />
            <meshBasicMaterial
              blending={AdditiveBlending}
              color="#7dd3fc"
              depthWrite={false}
              opacity={0.22}
              transparent
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[planet.radius * 1.82, planet.radius * 2.12, 96]} />
            <meshBasicMaterial color="#e0f2fe" opacity={0.86} transparent />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[planet.radius * 1.56, planet.radius * 1.68, 72]} />
            <meshBasicMaterial color={planet.displayColor} opacity={0.62} transparent />
          </mesh>
        </>
      ) : null}
      {labelDensity === "all" ||
      isSelected ||
      isHovered ||
      (viewMode === "normal" && NORMAL_LABEL_BODY_IDS.has(planet.id)) ? (
        <OrbitalLabel
          color={planet.displayColor}
          fadeNearDistance={planet.id === "earth" ? 1.2 : 1.6}
          maxVisibleDistance={planet.id === "earth" ? 32 : 26}
          minVisibleDistance={planet.radius * 2.2}
          position={labelPosition}
          priority={planet.id === "earth" || planet.id === "saturn" ? 8 : 6}
          size={planet.id === "earth" ? 0.12 : 0.095}
          text={getPlanetLabelText(planet, viewMode)}
        />
      ) : null}
      {moons.map((moon) => (
        <MoonMesh
          bodyRenderMode={bodyRenderMode}
          clockRef={clockRef}
          isSelected={selectedBodyId === moon.id}
          key={moon.id}
          labelDensity={labelDensity}
          moon={moon}
          onSelect={onSelect}
          orbitVisibility={orbitVisibility}
        />
      ))}
    </group>
  );
}

interface MoonMeshProps {
  readonly bodyRenderMode: BodyRenderMode;
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly moon: MoonDefinition;
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
  readonly orbitVisibility: OrbitVisibility;
}

function MoonMesh({
  bodyRenderMode,
  clockRef,
  isSelected,
  labelDensity,
  moon,
  onSelect,
  orbitVisibility
}: MoonMeshProps): JSX.Element {
  const bodyRef = useRef<Mesh | null>(null);
  const groupRef = useRef<Group | null>(null);
  const orbitPoints = useMemo(
    () => createEllipsePoints(moon.orbitRadius, 0.025, 0, 72),
    [moon.orbitRadius]
  );
  const moonOrbitSpeed = orbitSpeedFromPeriod(moon.orbitalPeriodDays);
  const orbitStyle = getOrbitRenderStyle(orbitVisibility, isSelected);
  const usesBlueprintMaterial = bodyRenderMode === "blueprint";
  const usesWireframeMaterial = bodyRenderMode === "wireframe" || usesBlueprintMaterial;

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;

    const runtime = getMoonRuntime(moon, clock.orbitalElapsedSeconds);
    const moonOffset = getOrbitalPosition({
      orbitAngle: runtime.orbitAngle,
      orbitInclination: runtime.orbitInclination,
      orbitRadius: runtime.orbitRadius,
      orbitSpeed: moonOrbitSpeed
    });
    group.position.set(moonOffset.x, moonOffset.y, moonOffset.z);

    if (bodyRef.current !== null) {
      bodyRef.current.rotation.y += 0.9 * clock.scaledDeltaSeconds;
    }
  });

  return (
    <group>
      <OrbitPathLine
        cacheKey={`moon:${moon.id}:${moon.orbitRadius}`}
        color={moon.displayColor}
        glowOpacity={orbitStyle.glowOpacity}
        glowWidth={orbitStyle.glowWidth}
        lineWidth={orbitStyle.lineWidth}
        opacity={applyOrbitOpacity(isSelected ? 0.36 : 0.18, orbitStyle)}
        points={orbitPoints}
        showGlow={orbitStyle.showGlow}
      />
      <group
        ref={groupRef}
        position={getOrbitalPosition(getMoonRuntime(moon, clockRef.current.orbitalElapsedSeconds))}
      >
        <mesh
          ref={bodyRef}
          onClick={(event) => {
            event.stopPropagation();
            onSelect(moon.id);
          }}
        >
          <sphereGeometry args={[moon.radius, 24, 24]} />
          {usesWireframeMaterial ? (
            <meshBasicMaterial
              color={usesBlueprintMaterial ? "#67e8f9" : moon.displayColor}
              opacity={usesBlueprintMaterial ? 0.78 : 0.68}
              transparent
              wireframe
            />
          ) : (
            <meshStandardMaterial color={moon.displayColor} roughness={0.88} />
          )}
        </mesh>
        <mesh
          onClick={(event) => {
            event.stopPropagation();
            onSelect(moon.id);
          }}
        >
          <sphereGeometry args={[getBodyHitRadius(moon.radius, 3.2, 0.07), 14, 14]} />
          <meshBasicMaterial depthWrite={false} opacity={0} transparent />
        </mesh>
        {isSelected ? (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[moon.radius * 1.8, moon.radius * 2.15, 36]} />
            <meshBasicMaterial color="#e0f2fe" opacity={0.78} transparent />
          </mesh>
        ) : null}
        {labelDensity === "all" || isSelected ? (
          <OrbitalLabel
            color={moon.displayColor}
            fadeNearDistance={0.8}
            maxVisibleDistance={isSelected ? 18 : 10}
            minVisibleDistance={moon.radius * 2.4}
            position={[0, moon.radius + 0.075, 0]}
            priority={isSelected ? 7 : 3}
            size={0.07}
            text={moon.name}
          />
        ) : null}
      </group>
    </group>
  );
}

interface MinorBodyMeshProps {
  readonly bodyRenderMode: BodyRenderMode;
  readonly body: MinorBodyDefinition;
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
  readonly scaleMode: SolarScaleMode;
  readonly simulationTime: string;
}

function MinorBodyMesh({
  bodyRenderMode,
  body,
  clockRef,
  isSelected,
  labelDensity,
  onSelect,
  scaleMode,
  simulationTime
}: MinorBodyMeshProps): JSX.Element {
  const position = getReferenceBodyPosition(body.id, simulationTime, scaleMode);
  const bodyRef = useRef<Mesh | null>(null);
  const groupRef = useRef<Group | null>(null);
  const orbitSpeed = orbitSpeedFromPeriod(body.orbitalPeriodDays);
  const usesBlueprintMaterial = bodyRenderMode === "blueprint";
  const usesWireframeMaterial = bodyRenderMode === "wireframe" || usesBlueprintMaterial;

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;

    const runtime = getMinorBodyRuntime(body, clock.orbitalElapsedSeconds, scaleMode);
    const nextPosition = getOrbitalPosition({
      orbitAngle: runtime.orbitAngle,
      orbitInclination: runtime.orbitInclination,
      orbitRadius: runtime.orbitRadius,
      orbitSpeed
    });
    group.position.set(nextPosition.x, nextPosition.y, nextPosition.z);

    if (bodyRef.current !== null) {
      bodyRef.current.rotation.y += 0.45 * clock.scaledDeltaSeconds;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh
        ref={bodyRef}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(body.id);
        }}
      >
        <icosahedronGeometry args={[body.radius, 1]} />
        {usesWireframeMaterial ? (
          <meshBasicMaterial
            color={usesBlueprintMaterial ? "#67e8f9" : body.displayColor}
            opacity={usesBlueprintMaterial ? 0.82 : 0.7}
            transparent
            wireframe
          />
        ) : (
          <meshStandardMaterial color={body.displayColor} roughness={0.92} />
        )}
      </mesh>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect(body.id);
        }}
      >
        <sphereGeometry args={[getBodyHitRadius(body.radius, 2.8, 0.11), 14, 14]} />
        <meshBasicMaterial depthWrite={false} opacity={0} transparent />
      </mesh>
      {body.type === "Comet" ? (
        <mesh rotation={[0.2, 0.8, -0.35]} position={[-body.radius * 1.7, 0, 0]}>
          <coneGeometry args={[body.radius * 0.85, body.radius * 4.8, 18]} />
          <meshBasicMaterial color="#a7f3d0" opacity={0.2} transparent />
        </mesh>
      ) : null}
      {isSelected ? (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[body.radius * 1.9, body.radius * 2.25, 36]} />
          <meshBasicMaterial color="#e0f2fe" opacity={0.78} transparent />
        </mesh>
      ) : null}
      {labelDensity === "all" || isSelected ? (
        <OrbitalLabel
          color={body.displayColor}
          fadeNearDistance={1}
          maxVisibleDistance={isSelected ? 24 : 16}
          minVisibleDistance={body.radius * 2.2}
          position={[0, body.radius + 0.08, 0]}
          priority={isSelected ? 7 : body.type === "Comet" ? 4 : 2}
          size={0.07}
          text={body.name}
        />
      ) : null}
    </group>
  );
}

interface RegionBandProps {
  readonly labelDensity: LabelDensity;
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
  readonly regionDisplayMode: RegionDisplayMode;
  readonly region: RegionDefinition;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly viewMode: ViewMode;
}

function RegionBand({
  labelDensity,
  onSelect,
  regionDisplayMode,
  region,
  scaleMode,
  selectedBodyId,
  viewMode
}: RegionBandProps): JSX.Element {
  const innerRadius = getRegionRadius(region, "inner", scaleMode);
  const outerRadius = getRegionRadius(region, "outer", scaleMode);
  const isSelected = selectedBodyId === region.id;
  const [isHovered, setIsHovered] = useState(false);
  const isHighlighted = regionDisplayMode === "highlight" || isSelected || isHovered;
  const regionStyle = REGION_VISUAL_STYLES[region.id as keyof typeof REGION_VISUAL_STYLES];
  const asteroidBeltGeometry = useMemo(
    () =>
      region.id === "asteroid-belt"
        ? createAsteroidBeltGeometry(innerRadius, outerRadius, ASTEROID_BELT_PARTICLE_COUNT)
        : null,
    [innerRadius, outerRadius, region.id]
  );
  const asteroidBeltRockGeometry = useMemo(
    () =>
      region.id === "asteroid-belt"
        ? createAsteroidBeltRockGeometry(innerRadius, outerRadius, ASTEROID_BELT_ROCK_COUNT)
        : null,
    [innerRadius, outerRadius, region.id]
  );
  const kuiperBeltGeometry = useMemo(
    () =>
      region.id === "kuiper-belt"
        ? createKuiperBeltGeometry(innerRadius, outerRadius, KUIPER_BELT_PARTICLE_COUNT)
        : null,
    [innerRadius, outerRadius, region.id]
  );

  return (
    <group>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect(region.id);
        }}
        onPointerOut={() => {
          setIsHovered(false);
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          setIsHovered(true);
        }}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[innerRadius, outerRadius, 192]} />
        <meshBasicMaterial
          color={regionStyle.color}
          depthWrite={false}
          opacity={isHighlighted ? regionStyle.ringOpacity * 2.1 : regionStyle.ringOpacity}
          side={DoubleSide}
          transparent
        />
      </mesh>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect(region.id);
        }}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[innerRadius * 0.99, outerRadius * 1.01, 96]} />
        <meshBasicMaterial depthWrite={false} opacity={0} side={DoubleSide} transparent />
      </mesh>
      {asteroidBeltGeometry === null ? null : (
        <points geometry={asteroidBeltGeometry}>
          <pointsMaterial
            color="#c7b198"
            depthWrite={false}
            opacity={isHighlighted ? 0.88 : 0.54}
            size={isHighlighted ? 0.034 : 0.024}
            sizeAttenuation
            transparent
          />
        </points>
      )}
      {asteroidBeltRockGeometry === null ? null : (
        <points geometry={asteroidBeltRockGeometry}>
          <pointsMaterial
            color={regionStyle.particleColor}
            depthWrite={false}
            opacity={isHighlighted ? 0.96 : 0.68}
            size={isHighlighted ? 0.062 : 0.042}
            sizeAttenuation
            transparent
          />
        </points>
      )}
      {kuiperBeltGeometry === null ? null : (
        <points geometry={kuiperBeltGeometry}>
          <pointsMaterial
            blending={AdditiveBlending}
            color={regionStyle.particleColor}
            depthWrite={false}
            opacity={isHighlighted ? 0.86 : regionStyle.particleOpacity}
            size={isHighlighted ? 0.045 : regionStyle.particleSize}
            sizeAttenuation
            transparent
          />
        </points>
      )}
      {labelDensity === "all" ||
      isHighlighted ||
      (viewMode === "normal" && NORMAL_LABEL_BODY_IDS.has(region.id)) ? (
        <OrbitalLabel
          color={regionStyle.color}
          fadeNearDistance={7}
          maxVisibleDistance={60}
          minVisibleDistance={2}
          position={[outerRadius * 0.68, 0.14, outerRadius * 0.39]}
          priority={isHighlighted ? 8 : viewMode === "normal" ? 6 : 5}
          size={isHighlighted ? regionStyle.labelSize * 1.08 : regionStyle.labelSize}
          text={getRegionLabelText(region, viewMode)}
        />
      ) : null}
    </group>
  );
}

interface OortCloudShellProps {
  readonly labelDensity: LabelDensity;
  readonly regionDisplayMode: RegionDisplayMode;
  readonly region: RegionDefinition;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly viewMode: ViewMode;
}

function OortCloudShell({
  labelDensity,
  regionDisplayMode,
  region,
  scaleMode,
  selectedBodyId,
  viewMode
}: OortCloudShellProps): JSX.Element {
  const innerRadius = getRegionRadius(region, "inner", scaleMode);
  const outerRadius = getRegionRadius(region, "outer", scaleMode);
  const isSelected = selectedBodyId === region.id;
  const isHighlighted = regionDisplayMode === "highlight" || isSelected;
  const regionStyle = REGION_VISUAL_STYLES["oort-cloud"];
  const geometry = useMemo(
    () => createOortCloudGeometry(innerRadius, outerRadius, OORT_PARTICLE_COUNT),
    [innerRadius, outerRadius]
  );

  return (
    <group>
      <points geometry={geometry}>
        <pointsMaterial
          blending={AdditiveBlending}
          color={regionStyle.particleColor}
          depthWrite={false}
          opacity={isHighlighted ? 0.4 : regionStyle.particleOpacity}
          size={isHighlighted ? 0.07 : regionStyle.particleSize}
          sizeAttenuation
          transparent
        />
      </points>
      <mesh>
        <sphereGeometry args={[outerRadius, 48, 24]} />
        <meshBasicMaterial
          color="#a78bfa"
          depthWrite={false}
          opacity={isHighlighted ? 0.072 : 0.026}
          transparent
          wireframe
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[innerRadius, 40, 20]} />
        <meshBasicMaterial
          color="#67e8f9"
          depthWrite={false}
          opacity={isHighlighted ? 0.028 : 0.008}
          transparent
          wireframe
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[innerRadius, outerRadius, 192]} />
        <meshBasicMaterial
          color="#c084fc"
          depthWrite={false}
          opacity={isHighlighted ? 0.07 : regionStyle.ringOpacity}
          side={DoubleSide}
          transparent
        />
      </mesh>
      {labelDensity === "all" ||
      isHighlighted ||
      (viewMode === "normal" && NORMAL_LABEL_BODY_IDS.has(region.id)) ? (
        <OrbitalLabel
          color={regionStyle.color}
          fadeNearDistance={12}
          maxVisibleDistance={96}
          minVisibleDistance={4}
          position={[outerRadius * 0.56, outerRadius * 0.05, outerRadius * 0.34]}
          priority={isHighlighted ? 9 : viewMode === "normal" ? 6 : 4}
          size={isHighlighted ? regionStyle.labelSize * 1.08 : regionStyle.labelSize}
          text={getRegionLabelText(region, viewMode)}
        />
      ) : null}
    </group>
  );
}

interface SolarSystemReferenceProps {
  readonly bodyRenderMode: BodyRenderMode;
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly labelDensity: LabelDensity;
  readonly onSelectBody: (bodyId: ReferenceBodyId) => void;
  readonly orbitVisibility: OrbitVisibility;
  readonly regionDisplayMode: RegionDisplayMode;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly simulationTime: string;
  readonly viewMode: ViewMode;
}

export function SolarSystemReference({
  bodyRenderMode,
  clockRef,
  labelDensity,
  onSelectBody,
  orbitVisibility,
  regionDisplayMode,
  scaleMode,
  selectedBodyId,
  simulationTime,
  viewMode
}: SolarSystemReferenceProps): JSX.Element {
  const isSunSelected = selectedBodyId === "sun";
  const usesBlueprintMaterial = bodyRenderMode === "blueprint";
  const usesWireframeMaterial = bodyRenderMode === "wireframe" || usesBlueprintMaterial;

  return (
    <group>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelectBody("sun");
        }}
      >
        <sphereGeometry args={[SUN_RADIUS, 72, 72]} />
        {usesWireframeMaterial ? (
          <meshBasicMaterial
            color={usesBlueprintMaterial ? "#67e8f9" : "#fef3c7"}
            opacity={usesBlueprintMaterial ? 0.86 : 0.72}
            transparent
            wireframe
          />
        ) : (
          <meshStandardMaterial
            color={bodyRenderMode === "simplified" ? "#fde047" : "#fff86b"}
            emissive="#facc15"
            emissiveIntensity={bodyRenderMode === "simplified" ? 2.2 : 3.8}
            roughness={0.22}
          />
        )}
      </mesh>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelectBody("sun");
        }}
      >
        <sphereGeometry args={[SUN_RADIUS * 1.18, 32, 32]} />
        <meshBasicMaterial depthWrite={false} opacity={0} transparent />
      </mesh>
      <mesh>
        <sphereGeometry args={[SUN_GLOW_RADIUS, 72, 72]} />
        <meshBasicMaterial
          blending={AdditiveBlending}
          color={new Color("#fde047")}
          depthWrite={false}
          opacity={0.14}
          transparent
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[SUN_GLOW_RADIUS * 1.42, 72, 72]} />
        <meshBasicMaterial
          blending={AdditiveBlending}
          color={new Color("#f97316")}
          depthWrite={false}
          opacity={0.045}
          transparent
        />
      </mesh>
      {isSunSelected ? (
        <mesh>
          <sphereGeometry args={[SUN_GLOW_RADIUS * 1.7, 72, 72]} />
          <meshBasicMaterial
            blending={AdditiveBlending}
            color={new Color("#fff7ad")}
            depthWrite={false}
            opacity={0.11}
            transparent
          />
        </mesh>
      ) : null}
      <OrbitalLabel
        color="#fef3c7"
        fadeNearDistance={2.2}
        maxVisibleDistance={36}
        minVisibleDistance={0.95}
        position={[0, 1.08, 0]}
        priority={10}
        size={0.15}
        text="Sun"
      />
      {regionDisplayMode === "hidden"
        ? null
        : REGIONS.map((region) =>
            region.id === "oort-cloud" ? (
              <OortCloudShell
                key={region.id}
                labelDensity={labelDensity}
                regionDisplayMode={regionDisplayMode}
                region={region}
                scaleMode={scaleMode}
                selectedBodyId={selectedBodyId}
                viewMode={viewMode}
              />
            ) : (
              <RegionBand
                key={region.id}
                labelDensity={labelDensity}
                onSelect={onSelectBody}
                regionDisplayMode={regionDisplayMode}
                region={region}
                scaleMode={scaleMode}
                selectedBodyId={selectedBodyId}
                viewMode={viewMode}
              />
            )
          )}
      {PLANETS.map((planet) => (
        <PlanetOrbitLine
          cacheKey={`planet:${planet.id}:${scaleMode}`}
          color={getPlanetOrbitColor(planet)}
          eccentricity={getPlanetOrbitEccentricity(planet)}
          inclinationDeg={planet.inclinationDeg}
          key={`planet-orbit-${planet.name}`}
          opacity={getPlanetOrbitOpacity(planet)}
          radius={getVisualOrbitRadius(planet, scaleMode)}
          visibility={orbitVisibility}
        />
      ))}
      {PLANETS.map((planet) => (
        <PlanetMesh
          bodyRenderMode={bodyRenderMode}
          clockRef={clockRef}
          isSelected={selectedBodyId === planet.id}
          key={planet.id}
          labelDensity={labelDensity}
          moons={MOONS.filter((moon) => moon.parentPlanet === planet.id)}
          onSelect={onSelectBody}
          orbitVisibility={orbitVisibility}
          planet={planet}
          scaleMode={scaleMode}
          selectedBodyId={selectedBodyId}
          viewMode={viewMode}
        />
      ))}
      {MINOR_BODIES.map((body) => (
        <MinorBodyMesh
          bodyRenderMode={bodyRenderMode}
          body={body}
          clockRef={clockRef}
          isSelected={selectedBodyId === body.id}
          key={body.id}
          labelDensity={labelDensity}
          onSelect={onSelectBody}
          scaleMode={scaleMode}
          simulationTime={simulationTime}
        />
      ))}
    </group>
  );
}
