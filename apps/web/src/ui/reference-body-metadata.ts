import type { ReferenceBodyId } from "./SolarSystemReference.js";

export interface MetadataFact {
  readonly label: string;
  readonly value: string;
}

interface ReferenceBodyMetadataBase {
  readonly id: ReferenceBodyId;
  readonly compactFacts: readonly MetadataFact[];
  readonly curiosity: string;
}

export interface PlanetReferenceBodyMetadata extends ReferenceBodyMetadataBase {
  readonly type: "planet";
  readonly averageDistanceFromSun: string;
  readonly averageTemperature: string;
  readonly mass: string;
  readonly moonCount: number;
  readonly orbitalPeriod: string;
  readonly radius: string;
  readonly rotationPeriod: string;
}

export interface MoonReferenceBodyMetadata extends ReferenceBodyMetadataBase {
  readonly type: "moon";
  readonly composition: string;
  readonly orbitalPeriod: string;
  readonly parentPlanet: string;
  readonly radius: string;
}

export interface StarReferenceBodyMetadata extends ReferenceBodyMetadataBase {
  readonly type: "star";
  readonly age: string;
  readonly mass: string;
  readonly radius: string;
  readonly stellarType: string;
  readonly temperature: string;
}

export type ReferenceBodyMetadata =
  | PlanetReferenceBodyMetadata
  | MoonReferenceBodyMetadata
  | StarReferenceBodyMetadata;

const createPlanetMetadata = (
  metadata: Omit<PlanetReferenceBodyMetadata, "compactFacts" | "type">
): PlanetReferenceBodyMetadata => ({
  ...metadata,
  type: "planet",
  compactFacts: [
    { label: "Radius", value: metadata.radius },
    { label: "Distance", value: metadata.averageDistanceFromSun },
    { label: "Orbit", value: metadata.orbitalPeriod },
    { label: "Moons", value: metadata.moonCount.toLocaleString("en-US") }
  ]
});

const createMoonMetadata = (
  metadata: Omit<MoonReferenceBodyMetadata, "compactFacts" | "type">
): MoonReferenceBodyMetadata => ({
  ...metadata,
  type: "moon",
  compactFacts: [
    { label: "Parent", value: metadata.parentPlanet },
    { label: "Radius", value: metadata.radius },
    { label: "Orbit", value: metadata.orbitalPeriod },
    { label: "Composition", value: metadata.composition }
  ]
});

const createStarMetadata = (
  metadata: Omit<StarReferenceBodyMetadata, "compactFacts" | "type">
): StarReferenceBodyMetadata => ({
  ...metadata,
  type: "star",
  compactFacts: [
    { label: "Class", value: metadata.stellarType },
    { label: "Radius", value: metadata.radius },
    { label: "Mass", value: metadata.mass },
    { label: "Temperature", value: metadata.temperature }
  ]
});

export const REFERENCE_BODY_METADATA: Readonly<Partial<Record<ReferenceBodyId, ReferenceBodyMetadata>>> = {
  sun: createStarMetadata({
    id: "sun",
    stellarType: "G2V main-sequence star",
    radius: "696,340 km",
    mass: "1.989 x 10^30 kg",
    temperature: "5,778 K photosphere",
    age: "about 4.6 billion years",
    curiosity: "The Sun contains about 99.86% of the Solar System's total mass."
  }),
  mercury: createPlanetMetadata({
    id: "mercury",
    radius: "2,439.7 km",
    mass: "3.301 x 10^23 kg",
    averageDistanceFromSun: "0.387 AU",
    orbitalPeriod: "88 Earth days",
    rotationPeriod: "58.6 Earth days",
    averageTemperature: "about 167 C",
    moonCount: 0,
    curiosity: "Mercury has the most eccentric orbit of the eight major planets."
  }),
  venus: createPlanetMetadata({
    id: "venus",
    radius: "6,051.8 km",
    mass: "4.867 x 10^24 kg",
    averageDistanceFromSun: "0.723 AU",
    orbitalPeriod: "224.7 Earth days",
    rotationPeriod: "243 Earth days, retrograde",
    averageTemperature: "about 464 C",
    moonCount: 0,
    curiosity: "Venus rotates more slowly than it orbits the Sun, so its solar day is unusual."
  }),
  earth: createPlanetMetadata({
    id: "earth",
    radius: "6,371 km",
    mass: "5.972 x 10^24 kg",
    averageDistanceFromSun: "1.000 AU",
    orbitalPeriod: "365.25 days",
    rotationPeriod: "23.93 hours",
    averageTemperature: "about 15 C",
    moonCount: 1,
    curiosity: "Earth is the reference body for the NEO close-approach distances shown in Ymir."
  }),
  mars: createPlanetMetadata({
    id: "mars",
    radius: "3,389.5 km",
    mass: "6.417 x 10^23 kg",
    averageDistanceFromSun: "1.524 AU",
    orbitalPeriod: "687 Earth days",
    rotationPeriod: "24.6 hours",
    averageTemperature: "about -63 C",
    moonCount: 2,
    curiosity: "Mars has the tallest known volcano in the Solar System, Olympus Mons."
  }),
  jupiter: createPlanetMetadata({
    id: "jupiter",
    radius: "69,911 km",
    mass: "1.898 x 10^27 kg",
    averageDistanceFromSun: "5.203 AU",
    orbitalPeriod: "11.86 Earth years",
    rotationPeriod: "9.9 hours",
    averageTemperature: "about -110 C cloud tops",
    moonCount: 95,
    curiosity: "Jupiter's gravity strongly shapes asteroid and comet populations."
  }),
  saturn: createPlanetMetadata({
    id: "saturn",
    radius: "58,232 km",
    mass: "5.683 x 10^26 kg",
    averageDistanceFromSun: "9.537 AU",
    orbitalPeriod: "29.45 Earth years",
    rotationPeriod: "10.7 hours",
    averageTemperature: "about -140 C cloud tops",
    moonCount: 146,
    curiosity: "Saturn's rings are mostly water ice with dust and rocky material."
  }),
  uranus: createPlanetMetadata({
    id: "uranus",
    radius: "25,362 km",
    mass: "8.681 x 10^25 kg",
    averageDistanceFromSun: "19.19 AU",
    orbitalPeriod: "84 Earth years",
    rotationPeriod: "17.2 hours, retrograde",
    averageTemperature: "about -195 C",
    moonCount: 28,
    curiosity: "Uranus rotates on its side, with an axial tilt of about 98 degrees."
  }),
  neptune: createPlanetMetadata({
    id: "neptune",
    radius: "24,622 km",
    mass: "1.024 x 10^26 kg",
    averageDistanceFromSun: "30.07 AU",
    orbitalPeriod: "164.8 Earth years",
    rotationPeriod: "16.1 hours",
    averageTemperature: "about -200 C",
    moonCount: 16,
    curiosity: "Neptune's moon Triton likely began as a captured Kuiper Belt object."
  }),
  moon: createMoonMetadata({
    id: "moon",
    parentPlanet: "Earth",
    radius: "1,737.4 km",
    orbitalPeriod: "27.3 Earth days",
    composition: "silicate rock, regolith and a small metallic core",
    curiosity: "The Moon is slowly receding from Earth by about 3.8 cm per year."
  }),
  phobos: createMoonMetadata({
    id: "phobos",
    parentPlanet: "Mars",
    radius: "about 11.1 km",
    orbitalPeriod: "7.7 hours",
    composition: "dark carbon-rich rock and regolith",
    curiosity: "Phobos orbits Mars faster than Mars rotates, so it rises in the west."
  }),
  deimos: createMoonMetadata({
    id: "deimos",
    parentPlanet: "Mars",
    radius: "about 6.2 km",
    orbitalPeriod: "1.26 Earth days",
    composition: "carbon-rich rock and regolith",
    curiosity: "Deimos is smoother and more distant than Phobos."
  }),
  io: createMoonMetadata({
    id: "io",
    parentPlanet: "Jupiter",
    radius: "1,821.6 km",
    orbitalPeriod: "1.77 Earth days",
    composition: "silicate rock with sulfur-rich volcanic surface",
    curiosity: "Io is the most volcanically active world known."
  }),
  europa: createMoonMetadata({
    id: "europa",
    parentPlanet: "Jupiter",
    radius: "1,560.8 km",
    orbitalPeriod: "3.55 Earth days",
    composition: "water-ice crust over a likely subsurface ocean",
    curiosity: "Europa is one of the strongest targets in the search for habitable oceans."
  }),
  ganymede: createMoonMetadata({
    id: "ganymede",
    parentPlanet: "Jupiter",
    radius: "2,634.1 km",
    orbitalPeriod: "7.15 Earth days",
    composition: "ice, silicate rock and metallic core",
    curiosity: "Ganymede is larger than Mercury and has its own magnetic field."
  }),
  callisto: createMoonMetadata({
    id: "callisto",
    parentPlanet: "Jupiter",
    radius: "2,410.3 km",
    orbitalPeriod: "16.69 Earth days",
    composition: "roughly equal parts rock and ice",
    curiosity: "Callisto's ancient surface preserves a long impact history."
  }),
  titan: createMoonMetadata({
    id: "titan",
    parentPlanet: "Saturn",
    radius: "2,574.7 km",
    orbitalPeriod: "15.95 Earth days",
    composition: "water ice, rock and dense nitrogen atmosphere",
    curiosity: "Titan has lakes and seas of liquid methane and ethane."
  }),
  enceladus: createMoonMetadata({
    id: "enceladus",
    parentPlanet: "Saturn",
    radius: "252.1 km",
    orbitalPeriod: "1.37 Earth days",
    composition: "water ice shell over a salty subsurface ocean",
    curiosity: "Enceladus vents icy plumes from fractures near its south pole."
  }),
  triton: createMoonMetadata({
    id: "triton",
    parentPlanet: "Neptune",
    radius: "1,353.4 km",
    orbitalPeriod: "5.88 Earth days, retrograde",
    composition: "nitrogen ice, water ice and rock",
    curiosity: "Triton orbits backward, a clue that Neptune likely captured it."
  })
};

export const getReferenceBodyMetadata = (
  bodyId: ReferenceBodyId
): ReferenceBodyMetadata | null => REFERENCE_BODY_METADATA[bodyId] ?? null;

export const getExpandedFacts = (metadata: ReferenceBodyMetadata): readonly MetadataFact[] => {
  if (metadata.type === "star") {
    return [
      { label: "Type", value: metadata.stellarType },
      { label: "Radius", value: metadata.radius },
      { label: "Mass", value: metadata.mass },
      { label: "Temperature", value: metadata.temperature },
      { label: "Age", value: metadata.age }
    ];
  }

  if (metadata.type === "planet") {
    return [
      { label: "Radius", value: metadata.radius },
      { label: "Mass", value: metadata.mass },
      { label: "Mean distance", value: metadata.averageDistanceFromSun },
      { label: "Orbital period", value: metadata.orbitalPeriod },
      { label: "Rotation period", value: metadata.rotationPeriod },
      { label: "Mean temperature", value: metadata.averageTemperature },
      { label: "Known moons", value: metadata.moonCount.toLocaleString("en-US") }
    ];
  }

  return [
    { label: "Parent planet", value: metadata.parentPlanet },
    { label: "Radius", value: metadata.radius },
    { label: "Orbital period", value: metadata.orbitalPeriod },
    { label: "Composition", value: metadata.composition }
  ];
};
