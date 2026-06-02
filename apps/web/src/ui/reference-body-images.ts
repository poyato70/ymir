import type { ReferenceBodyId } from "./SolarSystemReference.js";

export interface ReferenceBodyImage {
  readonly alt: string;
  readonly credit: string;
  readonly description: string;
  readonly nasaId: string | null;
  readonly source: "nasa" | "fallback";
  readonly title: string;
  readonly url: string;
}

interface NasaSearchResponse {
  readonly collection?: {
    readonly items?: readonly NasaSearchItem[];
  };
}

interface NasaSearchItem {
  readonly data?: readonly NasaSearchData[];
  readonly links?: readonly NasaSearchLink[];
}

interface NasaSearchData {
  readonly description?: string;
  readonly nasa_id?: string;
  readonly title?: string;
}

interface NasaSearchLink {
  readonly href?: string;
  readonly rel?: string;
  readonly render?: string;
}

interface CachedReferenceBodyImage {
  readonly expiresAt: number;
  readonly image: ReferenceBodyImage;
}

const CACHE_VERSION = 1;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const FALLBACK_CACHE_TTL_MS = 60 * 60 * 1000;
const NASA_IMAGE_SEARCH_URL = "https://images-api.nasa.gov/search";

const KNOWN_REFERENCE_IMAGES: Readonly<Partial<Record<ReferenceBodyId, ReferenceBodyImage>>> = {
  "oort-cloud": {
    alt: "NASA illustration of the solar system's distant Oort Cloud",
    credit: "NASA Image and Video Library",
    description:
      "NASA/JPL-Caltech illustration of the solar system and the distant Oort Cloud, selected as a lightweight thumbnail for the Ymir reference panel.",
    nasaId: "PIA22921",
    source: "nasa",
    title: "Oort Cloud",
    url: "https://images-assets.nasa.gov/image/PIA22921/PIA22921~thumb.jpg"
  }
};

const IMAGE_QUERIES: Readonly<Partial<Record<ReferenceBodyId, string>>> = {
  "asteroid-belt": "asteroid belt NASA illustration",
  callisto: "Callisto Galileo NASA",
  ceres: "Ceres Dawn NASA",
  deimos: "Deimos Mars moon NASA",
  earth: "Earth full disk NASA",
  enceladus: "Enceladus Cassini NASA",
  eris: "Eris dwarf planet NASA illustration",
  europa: "Europa Galileo NASA",
  ganymede: "Ganymede Galileo NASA",
  halley: "Halley comet NASA",
  haumea: "Haumea dwarf planet NASA illustration",
  io: "Io Galileo NASA",
  jupiter: "Jupiter NASA Juno",
  "kuiper-belt": "Kuiper Belt NASA illustration",
  makemake: "Makemake dwarf planet NASA illustration",
  mars: "Mars global NASA",
  mercury: "Mercury MESSENGER NASA",
  moon: "Moon Lunar Reconnaissance Orbiter NASA",
  neptune: "Neptune Voyager NASA",
  "oort-cloud": "Oort Cloud NASA illustration",
  phobos: "Phobos Mars moon NASA",
  pluto: "Pluto New Horizons NASA",
  saturn: "Saturn Cassini rings NASA",
  sun: "Sun Solar Dynamics Observatory NASA",
  titan: "Titan Cassini NASA",
  triton: "Triton Voyager NASA",
  uranus: "Uranus Voyager NASA",
  venus: "Venus Magellan NASA"
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null;

const isString = (value: unknown): value is string => typeof value === "string";

const createNasaSearchData = (data: Readonly<Record<string, unknown>>): NasaSearchData => {
  const parsed: Record<string, string> = {};

  if (isString(data.description)) {
    parsed.description = data.description;
  }

  if (isString(data.nasa_id)) {
    parsed.nasa_id = data.nasa_id;
  }

  if (isString(data.title)) {
    parsed.title = data.title;
  }

  return parsed;
};

const createNasaSearchLink = (link: Readonly<Record<string, unknown>>): NasaSearchLink => {
  const parsed: Record<string, string> = {};

  if (isString(link.href)) {
    parsed.href = link.href;
  }

  if (isString(link.rel)) {
    parsed.rel = link.rel;
  }

  if (isString(link.render)) {
    parsed.render = link.render;
  }

  return parsed;
};

const createNasaSearchItem = (item: Readonly<Record<string, unknown>>): NasaSearchItem => {
  const parsed: {
    data?: readonly NasaSearchData[];
    links?: readonly NasaSearchLink[];
  } = {};

  if (Array.isArray(item.data)) {
    parsed.data = item.data.filter(isRecord).map(createNasaSearchData);
  }

  if (Array.isArray(item.links)) {
    parsed.links = item.links.filter(isRecord).map(createNasaSearchLink);
  }

  return parsed;
};

const isReferenceBodyImage = (value: unknown): value is ReferenceBodyImage => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isString(value.alt) &&
    isString(value.credit) &&
    isString(value.description) &&
    (value.nasaId === null || isString(value.nasaId)) &&
    (value.source === "nasa" || value.source === "fallback") &&
    isString(value.title) &&
    isString(value.url)
  );
};

const parseNasaSearchResponse = (payload: unknown): NasaSearchResponse => {
  if (!isRecord(payload)) {
    return {};
  }

  const collection = payload.collection;

  if (!isRecord(collection)) {
    return {};
  }

  const items = collection.items;

  if (!Array.isArray(items)) {
    return { collection: {} };
  }

  return {
    collection: {
      items: items.filter(isRecord).map(createNasaSearchItem)
    }
  };
};

const createCacheKey = (bodyId: ReferenceBodyId): string =>
  `ymir:nasa-reference-image:v${CACHE_VERSION}:${bodyId}`;

const readCachedImage = (bodyId: ReferenceBodyId): ReferenceBodyImage | null => {
  try {
    const raw = window.localStorage.getItem(createCacheKey(bodyId));

    if (raw === null) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!isRecord(parsed) || typeof parsed.expiresAt !== "number" || !isRecord(parsed.image)) {
      return null;
    }

    if (!isReferenceBodyImage(parsed.image)) {
      window.localStorage.removeItem(createCacheKey(bodyId));

      return null;
    }

    if (parsed.expiresAt <= Date.now()) {
      window.localStorage.removeItem(createCacheKey(bodyId));

      return null;
    }

    return parsed.image;
  } catch {
    return null;
  }
};

const writeCachedImage = (
  bodyId: ReferenceBodyId,
  image: ReferenceBodyImage,
  ttlMs = CACHE_TTL_MS
): void => {
  try {
    const cached: CachedReferenceBodyImage = {
      expiresAt: Date.now() + ttlMs,
      image
    };

    window.localStorage.setItem(createCacheKey(bodyId), JSON.stringify(cached));
  } catch {
    // Cache failure must never block the encyclopedia panel.
  }
};

const createFallbackSvg = (bodyId: ReferenceBodyId, color: string, title: string): string => {
  const ring =
    bodyId === "saturn"
      ? "<ellipse cx='128' cy='132' rx='98' ry='24' fill='none' stroke='rgba(241,217,157,0.82)' stroke-width='12'/>"
      : "";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 180'>
    <defs>
      <radialGradient id='body' cx='35%' cy='28%' r='70%'>
        <stop offset='0%' stop-color='white' stop-opacity='0.78'/>
        <stop offset='28%' stop-color='${color}'/>
        <stop offset='100%' stop-color='#020617'/>
      </radialGradient>
    </defs>
    <rect width='256' height='180' fill='#020617'/>
    <circle cx='128' cy='92' r='58' fill='url(#body)'/>
    ${ring}
    <text x='128' y='164' text-anchor='middle' fill='#dbeafe' font-family='Arial' font-size='16'>${title}</text>
  </svg>`;

  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

export const createFallbackReferenceImage = (
  bodyId: ReferenceBodyId,
  title: string,
  color: string
): ReferenceBodyImage => ({
  alt: `${title} fallback illustration`,
  credit: "Ymir local fallback",
  description: "Local procedural fallback used when NASA Image Library has no usable image.",
  nasaId: null,
  source: "fallback",
  title,
  url: createFallbackSvg(bodyId, color, title)
});

const selectImageHref = (item: NasaSearchItem): string | null => {
  const links = item.links ?? [];
  const preferred =
    links.find((link) => link.render === "image" && link.href?.includes("~medium.")) ??
    links.find((link) => link.render === "image" && link.href?.includes("~small.")) ??
    links.find((link) => link.render === "image" && link.href?.includes("~thumb.")) ??
    links.find((link) => link.render === "image");

  return preferred?.href ?? null;
};

export const fetchReferenceBodyImage = async (
  bodyId: ReferenceBodyId,
  title: string,
  color: string
): Promise<ReferenceBodyImage> => {
  const knownImage = KNOWN_REFERENCE_IMAGES[bodyId];

  if (knownImage !== undefined) {
    writeCachedImage(bodyId, knownImage);

    return knownImage;
  }

  const cached = readCachedImage(bodyId);

  if (cached !== null) {
    return cached;
  }

  const query = IMAGE_QUERIES[bodyId] ?? `${title} NASA`;
  const url = new URL(NASA_IMAGE_SEARCH_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("media_type", "image");

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`NASA Image Library failed with HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    const parsed = parseNasaSearchResponse(payload);
    const item =
      parsed.collection?.items?.find((candidate) => selectImageHref(candidate) !== null) ?? null;
    const imageHref = item === null ? null : selectImageHref(item);
    const data = item?.data?.[0];

    if (imageHref === null) {
      throw new Error("NASA Image Library returned no usable image links");
    }

    const image: ReferenceBodyImage = {
      alt: data?.title ?? `${title} NASA image`,
      credit: "NASA Image and Video Library",
      description: data?.description ?? "",
      nasaId: data?.nasa_id ?? null,
      source: "nasa",
      title: data?.title ?? title,
      url: imageHref
    };

    writeCachedImage(bodyId, image);

    return image;
  } catch {
    const fallback = createFallbackReferenceImage(bodyId, title, color);
    writeCachedImage(bodyId, fallback, FALLBACK_CACHE_TTL_MS);

    return fallback;
  }
};
