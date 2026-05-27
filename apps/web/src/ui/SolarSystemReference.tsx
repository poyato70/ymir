import { useFrame } from "@react-three/fiber";
import type { JSX, MutableRefObject } from "react";
import { useMemo, useRef } from "react";
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, SRGBColorSpace, Vector3 } from "three";
import type { Group, Mesh } from "three";

import { OrbitalLabel } from "./OrbitalLabel.js";
import { PlanetOrbitLine } from "./PlanetOrbitLine.js";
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

export type SolarScaleMode = "cognitive" | "compressed" | "logarithmic";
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
  readonly orbitAngle: number;
  readonly orbitInclination: number;
  readonly orbitRadius: number;
  readonly orbitSpeed: number;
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
    displayColor: "#94a3b8",
    id: "asteroid-belt",
    innerAu: 2.2,
    innerRadius: 4.65,
    name: "Asteroid Belt",
    opacity: 0.045,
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
    opacity: 0.028,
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
    opacity: 0.018,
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

const createEarthTexture = (): CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");

  if (context === null) {
    return new CanvasTexture(canvas);
  }

  const ocean = context.createLinearGradient(0, 0, 0, canvas.height);
  ocean.addColorStop(0, "#0f3c8f");
  ocean.addColorStop(0.5, "#0b63b6");
  ocean.addColorStop(1, "#082f72");
  context.fillStyle = ocean;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#15803d";
  const continents = [
    [126, 84, 42, 30, -0.5],
    [150, 132, 28, 58, 0.15],
    [260, 84, 34, 24, 0.3],
    [286, 130, 32, 50, -0.15],
    [346, 88, 54, 26, 0.1],
    [388, 142, 46, 22, 0.2]
  ] as const;

  for (const [x, y, width, height, rotation] of continents) {
    context.beginPath();
    context.ellipse(x, y, width, height, rotation, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "#86efac";
  context.globalAlpha = 0.35;
  context.beginPath();
  context.ellipse(138, 82, 18, 10, -0.4, 0, Math.PI * 2);
  context.ellipse(370, 90, 24, 10, 0.2, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 1;

  context.strokeStyle = "rgba(255, 255, 255, 0.42)";
  context.lineWidth = 2;
  for (const y of [54, 118, 176]) {
    context.beginPath();
    context.moveTo(0, y);
    context.bezierCurveTo(112, y - 10, 230, y + 14, 512, y - 6);
    context.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  return texture;
};

interface PlanetMeshProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly moons: readonly MoonDefinition[];
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
  readonly planet: PlanetDefinition;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly simulationTime: string;
}

function PlanetMesh({
  clockRef,
  isSelected,
  labelDensity,
  moons,
  onSelect,
  planet,
  scaleMode,
  selectedBodyId,
  simulationTime
}: PlanetMeshProps): JSX.Element {
  const earthTexture = useMemo(() => createEarthTexture(), []);
  const position = getReferenceBodyPosition(planet.id, simulationTime, scaleMode);
  const bodyRef = useRef<Mesh | null>(null);
  const groupRef = useRef<Group | null>(null);
  const orbitAngleRef = useRef(
    getPlanetRuntime(planet, clockRef.current.orbitalElapsedSeconds, scaleMode).orbitAngle
  );
  const revisionRef = useRef(clockRef.current.revision);
  const labelPosition = [0, planet.radius + 0.18, 0] as const;

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;

    if (revisionRef.current !== clock.revision) {
      orbitAngleRef.current = getPlanetRuntime(planet, clock.orbitalElapsedSeconds, scaleMode).orbitAngle;
      revisionRef.current = clock.revision;
    } else {
      orbitAngleRef.current += planet.orbitSpeed * clock.scaledDeltaSeconds;
    }

    const nextPosition = getOrbitalPosition({
      orbitAngle: orbitAngleRef.current,
      orbitInclination: planet.orbitInclination,
      orbitRadius: getVisualOrbitRadius(planet, scaleMode),
      orbitSpeed: planet.orbitSpeed
    });
    group.position.set(nextPosition.x, nextPosition.y, nextPosition.z);

    if (bodyRef.current !== null) {
      bodyRef.current.rotation.y += planet.rotationSpeed * clock.scaledDeltaSeconds;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh
        ref={bodyRef}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(planet.id);
        }}
      >
        <sphereGeometry args={[planet.radius, 48, 48]} />
        <meshStandardMaterial
          color={planet.texture === "earth" ? "#ffffff" : planet.displayColor}
          map={planet.texture === "earth" ? earthTexture : null}
          metalness={0.04}
          roughness={0.66}
        />
      </mesh>
      {planet.id === "earth" ? (
        <mesh>
          <sphereGeometry args={[planet.radius * 1.04, 48, 48]} />
          <meshStandardMaterial color="#bfdbfe" opacity={0.11} transparent />
        </mesh>
      ) : null}
      {planet.id === "saturn" ? (
        <mesh rotation={[Math.PI / 2.55, 0, 0.18]}>
          <ringGeometry args={[planet.radius * 1.42, planet.radius * 2.15, 96]} />
          <meshBasicMaterial color="#e7c98f" opacity={0.46} side={DoubleSide} transparent />
        </mesh>
      ) : null}
      {isSelected ? (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[planet.radius * 1.55, planet.radius * 1.75, 64]} />
          <meshBasicMaterial color="#e0f2fe" opacity={0.72} transparent />
        </mesh>
      ) : null}
      {labelDensity === "all" || isSelected || planet.id !== "mercury" ? (
        <OrbitalLabel
          color={planet.displayColor}
          maxVisibleDistance={24}
          position={labelPosition}
          size={planet.id === "earth" ? 0.12 : 0.095}
          text={planet.name}
        />
      ) : null}
      {moons.map((moon) => (
        <MoonMesh
          clockRef={clockRef}
          isSelected={selectedBodyId === moon.id}
          key={moon.id}
          labelDensity={labelDensity}
          moon={moon}
          onSelect={onSelect}
        />
      ))}
    </group>
  );
}

interface MoonMeshProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly moon: MoonDefinition;
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
}

function MoonMesh({
  clockRef,
  isSelected,
  labelDensity,
  moon,
  onSelect
}: MoonMeshProps): JSX.Element {
  const bodyRef = useRef<Mesh | null>(null);
  const groupRef = useRef<Group | null>(null);
  const orbitAngleRef = useRef(
    getMoonRuntime(moon, clockRef.current.orbitalElapsedSeconds).orbitAngle
  );
  const revisionRef = useRef(clockRef.current.revision);
  const moonOrbitSpeed = orbitSpeedFromPeriod(moon.orbitalPeriodDays);

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;

    if (revisionRef.current !== clock.revision) {
      orbitAngleRef.current = getMoonRuntime(moon, clock.orbitalElapsedSeconds).orbitAngle;
      revisionRef.current = clock.revision;
    } else {
      orbitAngleRef.current += moonOrbitSpeed * clock.scaledDeltaSeconds;
    }

    const moonOffset = getOrbitalPosition({
      orbitAngle: orbitAngleRef.current,
      orbitInclination: 0,
      orbitRadius: moon.orbitRadius,
      orbitSpeed: moonOrbitSpeed
    });
    group.position.set(moonOffset.x, moonOffset.y, moonOffset.z);

    if (bodyRef.current !== null) {
      bodyRef.current.rotation.y += 0.9 * clock.scaledDeltaSeconds;
    }
  });

  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[moon.orbitRadius, moon.orbitRadius + 0.006, 72]} />
        <meshBasicMaterial
          color={moon.displayColor}
          depthWrite={false}
          opacity={isSelected ? 0.36 : 0.16}
          side={DoubleSide}
          transparent
        />
      </mesh>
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
          <meshStandardMaterial color={moon.displayColor} roughness={0.88} />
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
            maxVisibleDistance={12}
            position={[0, moon.radius + 0.075, 0]}
            size={0.07}
            text={moon.name}
          />
        ) : null}
      </group>
    </group>
  );
}

interface MinorBodyMeshProps {
  readonly body: MinorBodyDefinition;
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly isSelected: boolean;
  readonly labelDensity: LabelDensity;
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
  readonly scaleMode: SolarScaleMode;
  readonly simulationTime: string;
}

function MinorBodyMesh({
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
  const orbitAngleRef = useRef(
    getMinorBodyRuntime(body, clockRef.current.orbitalElapsedSeconds, scaleMode).orbitAngle
  );
  const revisionRef = useRef(clockRef.current.revision);

  useFrame(() => {
    const group = groupRef.current;

    if (group === null) {
      return;
    }

    const clock = clockRef.current;

    if (revisionRef.current !== clock.revision) {
      orbitAngleRef.current = getMinorBodyRuntime(body, clock.orbitalElapsedSeconds, scaleMode).orbitAngle;
      revisionRef.current = clock.revision;
    } else {
      orbitAngleRef.current += orbitSpeed * clock.scaledDeltaSeconds;
    }

    const nextPosition = getOrbitalPosition({
      orbitAngle: orbitAngleRef.current,
      orbitInclination: 0.035,
      orbitRadius: getVisualOrbitRadius(body, scaleMode),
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
        <meshStandardMaterial color={body.displayColor} roughness={0.92} />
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
          maxVisibleDistance={18}
          position={[0, body.radius + 0.08, 0]}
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
  readonly region: RegionDefinition;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
}

function RegionBand({
  labelDensity,
  onSelect,
  region,
  scaleMode,
  selectedBodyId
}: RegionBandProps): JSX.Element {
  const innerRadius = getRegionRadius(region, "inner", scaleMode);
  const outerRadius = getRegionRadius(region, "outer", scaleMode);
  const isSelected = selectedBodyId === region.id;

  return (
    <group>
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(region.id);
        }}
      >
        <ringGeometry args={[innerRadius, outerRadius, 192]} />
        <meshBasicMaterial
          color={region.displayColor}
          depthWrite={false}
          opacity={isSelected ? region.opacity * 2.5 : region.opacity}
          side={DoubleSide}
          transparent
        />
      </mesh>
      {labelDensity === "all" || isSelected || region.id === "asteroid-belt" ? (
        <OrbitalLabel
          color={region.displayColor}
          maxVisibleDistance={48}
          position={[outerRadius * 0.68, 0.04, outerRadius * 0.39]}
          size={0.08}
          text={region.name}
        />
      ) : null}
    </group>
  );
}

interface SolarSystemReferenceProps {
  readonly clockRef: MutableRefObject<SimulationClockRef>;
  readonly labelDensity: LabelDensity;
  readonly onSelectBody: (bodyId: ReferenceBodyId) => void;
  readonly scaleMode: SolarScaleMode;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly simulationTime: string;
}

export function SolarSystemReference({
  clockRef,
  labelDensity,
  onSelectBody,
  scaleMode,
  selectedBodyId,
  simulationTime
}: SolarSystemReferenceProps): JSX.Element {
  return (
    <group>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelectBody("sun");
        }}
      >
        <sphereGeometry args={[0.46, 64, 64]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#f59e0b"
          emissiveIntensity={2.4}
          roughness={0.36}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.74, 64, 64]} />
        <meshBasicMaterial
          blending={AdditiveBlending}
          color={new Color("#facc15")}
          depthWrite={false}
          opacity={0.16}
          transparent
        />
      </mesh>
      <OrbitalLabel
        color="#fde68a"
        maxVisibleDistance={36}
        position={[0, 0.72, 0]}
        size={0.12}
        text="Sun"
      />
      {REGIONS.map((region) => (
        <RegionBand
          key={region.id}
          labelDensity={labelDensity}
          onSelect={onSelectBody}
          region={region}
          scaleMode={scaleMode}
          selectedBodyId={selectedBodyId}
        />
      ))}
      {PLANETS.map((planet) => (
        <PlanetOrbitLine
          color={planet.id === "earth" ? "#38bdf8" : "#64748b"}
          inclinationDeg={planet.inclinationDeg}
          key={`planet-orbit-${planet.name}`}
          opacity={planet.id === "earth" ? 0.38 : 0.15}
          radius={getVisualOrbitRadius(planet, scaleMode)}
        />
      ))}
      {PLANETS.map((planet) => (
        <PlanetMesh
          clockRef={clockRef}
          isSelected={selectedBodyId === planet.id}
          key={planet.id}
          labelDensity={labelDensity}
          moons={MOONS.filter((moon) => moon.parentPlanet === planet.id)}
          onSelect={onSelectBody}
          planet={planet}
          scaleMode={scaleMode}
          selectedBodyId={selectedBodyId}
          simulationTime={simulationTime}
        />
      ))}
      {MINOR_BODIES.map((body) => (
        <MinorBodyMesh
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
