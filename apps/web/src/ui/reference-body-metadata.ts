import type { ReferenceBodyId } from "./SolarSystemReference.js";

export interface MetadataFact {
  readonly label: string;
  readonly value: string;
}

export interface EncyclopediaDetails {
  readonly atmosphere?: string;
  readonly axialTilt?: string;
  readonly composition?: string;
  readonly curiosities?: readonly string[];
  readonly density?: string;
  readonly description?: string;
  readonly gravity?: string;
  readonly moons?: string;
  readonly orbitalVelocity?: string;
  readonly temperature?: string;
}

interface ReferenceBodyMetadataBase {
  readonly id: ReferenceBodyId;
  readonly compactFacts: readonly MetadataFact[];
  readonly curiosity: string;
  readonly encyclopedia?: EncyclopediaDetails;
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

export interface RegionReferenceBodyMetadata extends ReferenceBodyMetadataBase {
  readonly type: "region";
  readonly composition: string;
  readonly distanceRange: string;
  readonly visualForm: string;
}

export type ReferenceBodyMetadata =
  | PlanetReferenceBodyMetadata
  | MoonReferenceBodyMetadata
  | StarReferenceBodyMetadata
  | RegionReferenceBodyMetadata;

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

const createRegionMetadata = (
  metadata: Omit<RegionReferenceBodyMetadata, "compactFacts" | "type">
): RegionReferenceBodyMetadata => ({
  ...metadata,
  type: "region",
  compactFacts: [
    { label: "Range", value: metadata.distanceRange },
    { label: "Visual", value: metadata.visualForm },
    { label: "Composition", value: metadata.composition }
  ]
});

export const REFERENCE_BODY_METADATA: Readonly<
  Partial<Record<ReferenceBodyId, ReferenceBodyMetadata>>
> = {
  sun: createStarMetadata({
    id: "sun",
    stellarType: "G2V main-sequence star",
    radius: "696,340 km",
    mass: "1.989 x 10^30 kg",
    temperature: "5,778 K photosphere",
    age: "about 4.6 billion years",
    curiosity: "The Sun contains about 99.86% of the Solar System's total mass.",
    encyclopedia: {
      atmosphere: "Layered plasma atmosphere: photosphere, chromosphere, corona",
      axialTilt: "7.25 deg relative to the ecliptic",
      composition: "Mostly hydrogen and helium plasma",
      curiosities: [
        "Its magnetic cycle drives sunspots, flares and coronal mass ejections.",
        "Solar radiation and gravity define the environment all Ymir orbits are anchored to."
      ],
      density: "1.41 g/cm^3 mean density",
      description:
        "The Sun is the central G-type main-sequence star of the Solar System and the dominant source of light, heat and gravity for every orbit in this scene.",
      gravity: "274 m/s^2 at the photosphere",
      moons: "0",
      orbitalVelocity: "about 220 km/s around the Milky Way",
      temperature: "5,778 K photosphere; about 15 million K core"
    }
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
    curiosity: "Mercury has the most eccentric orbit of the eight major planets.",
    encyclopedia: {
      atmosphere: "Extremely thin exosphere of oxygen, sodium, hydrogen, helium and potassium",
      axialTilt: "0.03 deg",
      composition: "Large iron core with silicate mantle and crust",
      curiosities: [
        "A day-night temperature swing on Mercury is one of the harshest among planets."
      ],
      density: "5.43 g/cm^3",
      description:
        "Mercury is the smallest major planet and the closest planet to the Sun, shown in Ymir as the fastest inner orbit.",
      gravity: "3.7 m/s^2",
      moons: "0",
      orbitalVelocity: "47.4 km/s",
      temperature: "-173 C to 427 C surface range"
    }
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
    curiosity: "Venus rotates more slowly than it orbits the Sun, so its solar day is unusual.",
    encyclopedia: {
      atmosphere: "Dense carbon dioxide atmosphere with sulfuric acid clouds",
      axialTilt: "177.4 deg",
      composition: "Rocky silicate planet with iron core",
      curiosities: [
        "Venus has a runaway greenhouse climate and surface pressure about 92 times Earth's."
      ],
      density: "5.24 g/cm^3",
      description:
        "Venus is an Earth-sized inner planet with a reflective cloud deck and extreme greenhouse heating.",
      gravity: "8.87 m/s^2",
      moons: "0",
      orbitalVelocity: "35.0 km/s",
      temperature: "about 464 C mean surface temperature"
    }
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
    curiosity: "Earth is the reference body for the NEO close-approach distances shown in Ymir.",
    encyclopedia: {
      atmosphere: "Nitrogen-oxygen atmosphere with water vapor, argon and trace gases",
      axialTilt: "23.44 deg",
      composition: "Iron-nickel core, silicate mantle and crust, global oceans",
      curiosities: [
        "Earth is the distance and risk reference for near-Earth object close approaches.",
        "Liquid surface water and plate tectonics make Earth the cognitive anchor of the scene."
      ],
      density: "5.51 g/cm^3",
      description:
        "Earth is the Solar System's habitable reference world and the body used by Ymir to contextualize NEO distances and risk.",
      gravity: "9.81 m/s^2",
      moons: "1 natural satellite",
      orbitalVelocity: "29.78 km/s",
      temperature: "about 15 C mean surface temperature"
    }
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
    curiosity: "Mars has the tallest known volcano in the Solar System, Olympus Mons.",
    encyclopedia: {
      atmosphere: "Thin carbon dioxide atmosphere with dust and trace nitrogen/argon",
      axialTilt: "25.19 deg",
      composition: "Basaltic rock, iron oxides, silicate mantle and metallic core",
      curiosities: ["Mars preserves ancient river valleys and polar ice caps."],
      density: "3.93 g/cm^3",
      description:
        "Mars is a cold rocky planet beyond Earth, used in Ymir as a clear outer-inner-system reference orbit.",
      gravity: "3.71 m/s^2",
      moons: "2: Phobos and Deimos",
      orbitalVelocity: "24.1 km/s",
      temperature: "about -63 C mean surface temperature"
    }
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
    curiosity: "Jupiter's gravity strongly shapes asteroid and comet populations.",
    encyclopedia: {
      atmosphere: "Hydrogen-helium atmosphere with ammonia, methane, water and storm bands",
      axialTilt: "3.13 deg",
      composition: "Mostly hydrogen and helium with a likely dense core",
      curiosities: [
        "Jupiter's gravity helps sculpt the asteroid belt and redirects many small bodies."
      ],
      density: "1.33 g/cm^3",
      description:
        "Jupiter is the largest planet and a gravitational landmark for small-body dynamics in the Solar System.",
      gravity: "24.79 m/s^2",
      moons: "95 known moons",
      orbitalVelocity: "13.1 km/s",
      temperature: "about -110 C cloud-top temperature"
    }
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
    curiosity: "Saturn's rings are mostly water ice with dust and rocky material.",
    encyclopedia: {
      atmosphere: "Hydrogen-helium atmosphere with methane, ammonia and layered haze",
      axialTilt: "26.73 deg",
      composition: "Mostly hydrogen and helium; rings are water ice with dust and rock",
      curiosities: [
        "Saturn's rings are broad but extremely thin compared with their diameter.",
        "Titan, Saturn's largest moon, has a dense nitrogen atmosphere."
      ],
      density: "0.69 g/cm^3",
      description:
        "Saturn is the ringed gas giant, rendered in Ymir as a visual landmark with a distinct ring plane.",
      gravity: "10.44 m/s^2",
      moons: "146 known moons",
      orbitalVelocity: "9.7 km/s",
      temperature: "about -140 C cloud-top temperature"
    }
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
    curiosity: "Uranus rotates on its side, with an axial tilt of about 98 degrees.",
    encyclopedia: {
      atmosphere: "Hydrogen, helium and methane atmosphere",
      axialTilt: "97.77 deg",
      composition: "Ice giant: water, ammonia and methane ices around a rocky core",
      curiosities: ["Uranus's extreme tilt makes its seasons unusually long and intense."],
      density: "1.27 g/cm^3",
      description:
        "Uranus is a pale blue ice giant whose sideways rotation marks it as an unusual outer planet.",
      gravity: "8.69 m/s^2",
      moons: "28 known moons",
      orbitalVelocity: "6.8 km/s",
      temperature: "about -195 C"
    }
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
    curiosity: "Neptune's moon Triton likely began as a captured Kuiper Belt object.",
    encyclopedia: {
      atmosphere: "Hydrogen, helium and methane atmosphere with high-speed winds",
      axialTilt: "28.32 deg",
      composition: "Ice giant: water, ammonia and methane ices around a rocky core",
      curiosities: ["Neptune has the fastest measured winds among the major planets."],
      density: "1.64 g/cm^3",
      description:
        "Neptune is the outermost major planet and a cold blue ice giant near the Kuiper Belt boundary.",
      gravity: "11.15 m/s^2",
      moons: "16 known moons",
      orbitalVelocity: "5.4 km/s",
      temperature: "about -200 C"
    }
  }),
  moon: createMoonMetadata({
    id: "moon",
    parentPlanet: "Earth",
    radius: "1,737.4 km",
    orbitalPeriod: "27.3 Earth days",
    composition: "silicate rock, regolith and a small metallic core",
    curiosity: "The Moon is slowly receding from Earth by about 3.8 cm per year.",
    encyclopedia: {
      atmosphere: "Trace exosphere",
      axialTilt: "about 6.68 deg to its orbital plane",
      composition: "Silicate rock, regolith, basaltic plains and a small metallic core",
      curiosities: [
        "The same lunar hemisphere always faces Earth because the Moon is tidally locked."
      ],
      density: "3.34 g/cm^3",
      description:
        "The Moon is Earth's natural satellite and the nearest large body in the scene hierarchy.",
      gravity: "1.62 m/s^2",
      moons: "0",
      orbitalVelocity: "1.02 km/s around Earth",
      temperature: "-173 C to 127 C surface range"
    }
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
  }),
  "asteroid-belt": createRegionMetadata({
    id: "asteroid-belt",
    distanceRange: "about 2.2-3.3 AU",
    visualForm: "granular disk between Mars and Jupiter",
    composition: "rocky and metallic small bodies with dust families",
    curiosity:
      "The asteroid belt is sparse in reality, but Ymir renders it denser so its location is readable.",
    encyclopedia: {
      composition: "Rocky, carbon-rich and metallic asteroids plus dust-size debris",
      curiosities: [
        "Ceres is the largest object in this region and is classified as a dwarf planet.",
        "Jupiter's gravity helps shape gaps and families across the belt."
      ],
      description:
        "The asteroid belt is the main rocky small-body region between Mars and Jupiter. Ymir represents it as a granular disk so users can see the boundary between the inner rocky planets and the outer giant planets.",
      orbitalVelocity: "typical orbital periods from about 3 to 6 Earth years"
    }
  }),
  "kuiper-belt": createRegionMetadata({
    id: "kuiper-belt",
    distanceRange: "about 30-50 AU",
    visualForm: "cold blue outer ring beyond Neptune",
    composition: "icy planetesimals, dwarf planets and comet-like bodies",
    curiosity: "Pluto, Haumea, Makemake and many icy bodies belong to this distant region.",
    encyclopedia: {
      composition: "Ices of water, methane, ammonia and rock-rich dwarf planet material",
      curiosities: [
        "The Kuiper Belt begins near Neptune's orbit and is much wider than the planetary zone.",
        "Some short-period comets likely originate from trans-Neptunian reservoirs."
      ],
      description:
        "The Kuiper Belt is a broad icy population beyond Neptune. Ymir colors it cold blue and gives it its own particle density so it reads as a real outer Solar System structure rather than a background effect.",
      orbitalVelocity: "hundreds of Earth years for many known objects"
    }
  }),
  "oort-cloud": createRegionMetadata({
    id: "oort-cloud",
    distanceRange: "conceptually thousands to 100,000 AU",
    visualForm: "distant diffuse spherical shell",
    composition: "hypothetical icy comet reservoir",
    curiosity:
      "The Oort Cloud is inferred from long-period comets rather than directly imaged as a resolved cloud.",
    encyclopedia: {
      composition: "Icy comet nuclei distributed in a huge distant reservoir",
      curiosities: [
        "Nearby stars and galactic tides may disturb objects from this reservoir.",
        "Ymir compresses the Oort Cloud dramatically; a true linear scale would place it far beyond this scene."
      ],
      description:
        "The Oort Cloud is a conceptual spherical reservoir of long-period comets surrounding the Solar System at extreme distances. In Ymir it appears as a diffuse outer shell, intentionally compressed so users can compare it with the planetary system.",
      orbitalVelocity: "extremely long-period comet orbits, often thousands to millions of years"
    }
  })
};

export const getReferenceBodyMetadata = (bodyId: ReferenceBodyId): ReferenceBodyMetadata | null =>
  REFERENCE_BODY_METADATA[bodyId] ?? null;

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

  if (metadata.type === "region") {
    return [
      { label: "Range", value: metadata.distanceRange },
      { label: "Visual form", value: metadata.visualForm },
      { label: "Composition", value: metadata.composition }
    ];
  }

  return [
    { label: "Parent planet", value: metadata.parentPlanet },
    { label: "Radius", value: metadata.radius },
    { label: "Orbital period", value: metadata.orbitalPeriod },
    { label: "Composition", value: metadata.composition }
  ];
};

export const getEncyclopediaDescription = (metadata: ReferenceBodyMetadata): string =>
  metadata.encyclopedia?.description ?? metadata.curiosity;

export const getEncyclopediaCuriosities = (metadata: ReferenceBodyMetadata): readonly string[] =>
  metadata.encyclopedia?.curiosities ?? [metadata.curiosity];

export const getEncyclopediaFacts = (metadata: ReferenceBodyMetadata): readonly MetadataFact[] => {
  if (metadata.type === "region") {
    return [
      ...getExpandedFacts(metadata),
      { label: "Orbital context", value: metadata.encyclopedia?.orbitalVelocity ?? "n/a" },
      { label: "Scale note", value: metadata.curiosity }
    ];
  }

  const details = metadata.encyclopedia;
  const physicalFacts: readonly MetadataFact[] = [
    { label: "Gravity", value: details?.gravity ?? "n/a" },
    { label: "Density", value: details?.density ?? "n/a" },
    { label: "Orbital velocity", value: details?.orbitalVelocity ?? "n/a" },
    { label: "Axial tilt", value: details?.axialTilt ?? "n/a" },
    { label: "Composition", value: details?.composition ?? "n/a" },
    { label: "Atmosphere", value: details?.atmosphere ?? "n/a" },
    { label: "Temperature", value: details?.temperature ?? "n/a" },
    { label: "Moons", value: details?.moons ?? "n/a" }
  ];

  return [...getExpandedFacts(metadata), ...physicalFacts];
};
