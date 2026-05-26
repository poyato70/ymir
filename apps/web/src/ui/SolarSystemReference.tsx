import type { JSX } from "react";
import { useMemo } from "react";
import { AdditiveBlending, CanvasTexture, Color, SRGBColorSpace, Vector3 } from "three";

import { OrbitalLabel } from "./OrbitalLabel.js";
import { PlanetOrbitLine } from "./PlanetOrbitLine.js";

export type ReferenceBodyId = "sun" | "mercury" | "venus" | "earth" | "moon" | "mars" | "jupiter";

export interface ReferenceBodySummary {
  readonly id: ReferenceBodyId;
  readonly name: string;
  readonly type: "Star" | "Planet" | "Moon";
  readonly radiusKm: number;
  readonly shortInfo: string;
}

interface PlanetDefinition extends ReferenceBodySummary {
  readonly angleDeg: number;
  readonly color: string;
  readonly inclinationDeg: number;
  readonly orbitRadius: number;
  readonly radius: number;
  readonly texture: "earth" | "plain";
  readonly orbitalPeriodDays: number;
}

const PLANETS: readonly PlanetDefinition[] = [
  {
    angleDeg: 34,
    color: "#9ca3af",
    id: "mercury",
    inclinationDeg: 4,
    name: "Mercury",
    orbitRadius: 1.55,
    orbitalPeriodDays: 88,
    radius: 0.075,
    radiusKm: 2439.7,
    shortInfo: "Small rocky planet closest to the Sun.",
    type: "Planet",
    texture: "plain"
  },
  {
    angleDeg: 112,
    color: "#d6b27c",
    id: "venus",
    inclinationDeg: 3,
    name: "Venus",
    orbitRadius: 2.18,
    orbitalPeriodDays: 224.7,
    radius: 0.13,
    radiusKm: 6051.8,
    shortInfo: "Bright inner planet with a dense atmosphere.",
    type: "Planet",
    texture: "plain"
  },
  {
    angleDeg: 206,
    color: "#2563eb",
    id: "earth",
    inclinationDeg: 0,
    name: "Earth",
    orbitRadius: 3,
    orbitalPeriodDays: 365.25,
    radius: 0.2,
    radiusKm: 6371,
    shortInfo: "Reference planet for near-Earth object approaches.",
    type: "Planet",
    texture: "earth"
  },
  {
    angleDeg: 284,
    color: "#c26a3a",
    id: "mars",
    inclinationDeg: 2,
    name: "Mars",
    orbitRadius: 4.08,
    orbitalPeriodDays: 687,
    radius: 0.14,
    radiusKm: 3389.5,
    shortInfo: "Rocky outer neighbor used as an orbital scale reference.",
    type: "Planet",
    texture: "plain"
  },
  {
    angleDeg: 328,
    color: "#d1a26d",
    id: "jupiter",
    inclinationDeg: 1,
    name: "Jupiter",
    orbitRadius: 6.7,
    orbitalPeriodDays: 4332.6,
    radius: 0.36,
    radiusKm: 69911,
    shortInfo: "Largest planet, shown as a distant scale reference.",
    type: "Planet",
    texture: "plain"
  }
];

export const SUN_SUMMARY: ReferenceBodySummary = {
  id: "sun",
  name: "Sun",
  radiusKm: 696_340,
  shortInfo: "Central star and visual anchor for the orbital scene.",
  type: "Star"
};

export const MOON_SUMMARY: ReferenceBodySummary = {
  id: "moon",
  name: "Moon",
  radiusKm: 1737.4,
  shortInfo: "Earth's natural satellite, scaled up for visual legibility.",
  type: "Moon"
};

export const REFERENCE_BODIES: readonly ReferenceBodySummary[] = [
  SUN_SUMMARY,
  ...PLANETS,
  MOON_SUMMARY
];

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const daysSinceEpoch = (simulationTime: string): number => {
  const parsed = Date.parse(simulationTime);
  const timeMs = Number.isFinite(parsed) ? parsed : Date.now();

  return timeMs / 86_400_000;
};

export const getReferenceBodyPosition = (
  bodyId: ReferenceBodyId,
  simulationTime: string
): Vector3 => {
  if (bodyId === "sun") {
    return new Vector3(0, 0, 0);
  }

  const days = daysSinceEpoch(simulationTime);
  const earth = PLANETS.find((planet) => planet.id === "earth");

  if (bodyId === "moon" && earth !== undefined) {
    const earthPosition = getReferenceBodyPosition("earth", simulationTime);
    const moonAngle = toRadians((days / 27.3) * 360 + 24);

    return earthPosition.add(new Vector3(Math.cos(moonAngle) * 0.34, 0.02, Math.sin(moonAngle) * 0.22));
  }

  const planet = PLANETS.find((candidate) => candidate.id === bodyId);

  if (planet === undefined) {
    return new Vector3(0, 0, 0);
  }

  const angle = toRadians(planet.angleDeg + (days / planet.orbitalPeriodDays) * 360);
  const inclination = toRadians(planet.inclinationDeg);

  return new Vector3(
    Math.cos(angle) * planet.orbitRadius,
    Math.sin(angle) * planet.orbitRadius * Math.sin(inclination) * 0.22,
    Math.sin(angle) * planet.orbitRadius * 0.82
  );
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
  readonly isSelected: boolean;
  readonly onSelect: (bodyId: ReferenceBodyId) => void;
  readonly planet: PlanetDefinition;
  readonly simulationTime: string;
}

function PlanetMesh({
  isSelected,
  onSelect,
  planet,
  simulationTime
}: PlanetMeshProps): JSX.Element {
  const earthTexture = useMemo(() => createEarthTexture(), []);
  const position = getReferenceBodyPosition(planet.id, simulationTime);
  const labelPosition = [0, planet.radius + 0.18, 0] as const;

  return (
    <group position={position}>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect(planet.id);
        }}
      >
        <sphereGeometry args={[planet.radius, 48, 48]} />
        <meshStandardMaterial
          color={planet.texture === "earth" ? "#ffffff" : planet.color}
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
      {isSelected ? (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[planet.radius * 1.55, planet.radius * 1.75, 64]} />
          <meshBasicMaterial color="#e0f2fe" opacity={0.72} transparent />
        </mesh>
      ) : null}
      <OrbitalLabel
        color={planet.id === "earth" ? "#bfdbfe" : "#cbd5e1"}
        maxVisibleDistance={18}
        position={labelPosition}
        size={planet.id === "earth" ? 0.12 : 0.095}
        text={planet.name}
      />
    </group>
  );
}

interface SolarSystemReferenceProps {
  readonly onSelectBody: (bodyId: ReferenceBodyId) => void;
  readonly selectedBodyId: ReferenceBodyId | null;
  readonly simulationTime: string;
}

export function SolarSystemReference({
  onSelectBody,
  selectedBodyId,
  simulationTime
}: SolarSystemReferenceProps): JSX.Element {
  const moonPosition = getReferenceBodyPosition("moon", simulationTime);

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
      <OrbitalLabel color="#fde68a" maxVisibleDistance={30} position={[0, 0.72, 0]} size={0.12} text="Sun" />
      {PLANETS.map((planet) => (
        <PlanetOrbitLine
          color={planet.id === "earth" ? "#38bdf8" : "#64748b"}
          inclinationDeg={planet.inclinationDeg}
          key={`planet-orbit-${planet.name}`}
          opacity={planet.id === "earth" ? 0.38 : 0.18}
          radius={planet.orbitRadius}
        />
      ))}
      {PLANETS.map((planet) => (
        <PlanetMesh
          isSelected={selectedBodyId === planet.id}
          key={planet.id}
          onSelect={onSelectBody}
          planet={planet}
          simulationTime={simulationTime}
        />
      ))}
      <group position={moonPosition}>
        <mesh
          onClick={(event) => {
            event.stopPropagation();
            onSelectBody("moon");
          }}
        >
          <sphereGeometry args={[0.055, 24, 24]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.88} />
        </mesh>
        {selectedBodyId === "moon" ? (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.1, 0.12, 36]} />
            <meshBasicMaterial color="#e0f2fe" opacity={0.78} transparent />
          </mesh>
        ) : null}
        <OrbitalLabel color="#e5e7eb" maxVisibleDistance={10} position={[0, 0.11, 0]} size={0.08} text="Moon" />
      </group>
    </group>
  );
}
