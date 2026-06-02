import type { SceneObject } from "@ymir/domain";
import type { CSSProperties } from "react";
import type { JSX } from "react";
import { useEffect, useState } from "react";

import { getReferenceBodyBreadcrumb, type ReferenceBodySummary } from "./SolarSystemReference.js";
import {
  getEncyclopediaCuriosities,
  getEncyclopediaDescription,
  getEncyclopediaFacts,
  getExpandedFacts,
  getReferenceBodyMetadata,
  type MetadataFact
} from "./reference-body-metadata.js";
import {
  createFallbackReferenceImage,
  fetchReferenceBodyImage,
  type ReferenceBodyImage
} from "./reference-body-images.js";

type FocusTarget =
  | {
      readonly kind: "body";
      readonly body: ReferenceBodySummary;
    }
  | {
      readonly kind: "object";
      readonly object: SceneObject;
    };

interface FocusCardProps {
  readonly following: boolean;
  readonly onClose: () => void;
  readonly onFollow: () => void;
  readonly onZoom: () => void;
  readonly target: FocusTarget;
  readonly zoomedIn: boolean;
}

const formatNumber = (value: number | null, digits = 3): string =>
  value === null ? "n/a" : value.toLocaleString("en-US", { maximumFractionDigits: digits });

const truncateText = (value: string, maxLength: number): string =>
  value.length <= maxLength ? value : `${value.slice(0, maxLength - 1).trimEnd()}...`;

const objectCompactFacts = (object: SceneObject): readonly MetadataFact[] => [
  {
    label: "Risk",
    value: object.riskLevel
  },
  {
    label: "Distance",
    value: `${formatNumber(object.neo.distanceAu)} AU`
  },
  {
    label: "Velocity",
    value: `${formatNumber(object.neo.velocityKmPerSecond, 2)} km/s`
  }
];

const objectExpandedFacts = (object: SceneObject): readonly MetadataFact[] => [
  ...objectCompactFacts(object),
  {
    label: "Diameter",
    value:
      object.neo.diameter === null
        ? "n/a"
        : `${formatNumber(object.neo.diameter.minKm, 4)}-${formatNumber(
            object.neo.diameter.maxKm,
            4
          )} km`
  },
  {
    label: "Close approach",
    value: object.neo.closeApproach?.date ?? "n/a"
  },
  {
    label: "NASA NeoWs ID",
    value: object.neo.sourceIds.neows ?? object.id
  }
];

const createObjectReferenceImage = (title: string, color: string): ReferenceBodyImage => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 180'>
    <defs>
      <radialGradient id='rock' cx='34%' cy='28%' r='78%'>
        <stop offset='0%' stop-color='white' stop-opacity='0.44'/>
        <stop offset='28%' stop-color='${color}' stop-opacity='0.9'/>
        <stop offset='100%' stop-color='#1c1917'/>
      </radialGradient>
    </defs>
    <rect width='256' height='180' fill='#020617'/>
    <path d='M83 65 L118 34 L167 50 L197 91 L181 137 L128 156 L74 127 L61 89 Z' fill='url(#rock)'/>
    <path d='M102 76 L123 64 M151 87 L174 97 M111 121 L142 132' stroke='rgba(226,232,240,0.35)' stroke-width='5' stroke-linecap='round'/>
    <text x='128' y='164' text-anchor='middle' fill='#dbeafe' font-family='Arial' font-size='16'>${title}</text>
  </svg>`;

  return {
    alt: `${title} local asteroid illustration`,
    credit: "Ymir local fallback",
    description:
      "Local procedural illustration used for near-Earth objects without a dedicated NASA reference image.",
    nasaId: null,
    source: "fallback",
    title,
    url: `data:image/svg+xml,${encodeURIComponent(svg)}`
  };
};

const renderFacts = (facts: readonly MetadataFact[]): JSX.Element => (
  <dl>
    {facts.map((fact) => (
      <div key={fact.label}>
        <dt>{fact.label}</dt>
        <dd>{fact.value}</dd>
      </div>
    ))}
  </dl>
);

export function FocusCard({
  following,
  onClose,
  onFollow,
  onZoom,
  target,
  zoomedIn
}: FocusCardProps): JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const [referenceImage, setReferenceImage] = useState<ReferenceBodyImage | null>(null);
  const isObject = target.kind === "object";
  const bodyId = target.kind === "body" ? target.body.id : null;
  const title = isObject ? target.object.label : target.body.name;
  const subtitle = isObject ? "Near-Earth object" : target.body.type;
  const color = isObject ? target.object.visual.color : target.body.displayColor;
  const breadcrumb = isObject
    ? ["Solar System", "Near-Earth Objects", title]
    : getReferenceBodyBreadcrumb(target.body.id);
  const bodyMetadata = isObject ? null : getReferenceBodyMetadata(target.body.id);
  const compactFacts = isObject
    ? objectCompactFacts(target.object)
    : (bodyMetadata?.compactFacts ?? [
        {
          label: "Type",
          value: target.body.type
        },
        {
          label: "Radius",
          value:
            target.body.type === "Region"
              ? "conceptual region"
              : `${target.body.radiusKm.toLocaleString("en-US")} km`
        },
        {
          label: "Role",
          value: target.body.shortInfo
        }
      ]);
  const expandedFacts = isObject
    ? objectExpandedFacts(target.object)
    : bodyMetadata === null
      ? compactFacts
      : getExpandedFacts(bodyMetadata);
  const encyclopediaFacts = isObject
    ? expandedFacts
    : bodyMetadata === null
      ? expandedFacts
      : getEncyclopediaFacts(bodyMetadata);
  const encyclopediaDescription = isObject
    ? "Near-Earth object rendered from Ymir scene data. Its size, distance and risk values come from the normalized backend payload, while its preview image uses a local procedural fallback."
    : bodyMetadata === null
      ? target.body.shortInfo
      : getEncyclopediaDescription(bodyMetadata);
  const curiosities = isObject
    ? [
        "NEOs are selected from live or cached NASA-derived scene data.",
        "Ymir renders these objects with a simplified orbital runtime for readable exploration."
      ]
    : bodyMetadata === null
      ? [target.body.shortInfo]
      : getEncyclopediaCuriosities(bodyMetadata);
  const curiosity = isObject
    ? "This NEO is rendered from live or cached backend scene data and positioned by Ymir's simplified orbital runtime."
    : (bodyMetadata?.curiosity ?? target.body.shortInfo);

  useEffect(() => {
    let cancelled = false;

    setReferenceImage(null);

    if (bodyId === null) {
      if (!expanded) {
        return () => {
          cancelled = true;
        };
      }

      setReferenceImage(createObjectReferenceImage(title, color));

      return () => {
        cancelled = true;
      };
    }

    const fallback = createFallbackReferenceImage(bodyId, title, color);
    setReferenceImage(fallback);

    void fetchReferenceBodyImage(bodyId, title, color).then((image) => {
      if (!cancelled) {
        setReferenceImage(image);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [bodyId, color, expanded, title]);

  return (
    <article
      className={expanded ? "focus-card expanded" : "focus-card"}
      aria-label={`${title} details`}
    >
      <button aria-label="Clear selection" className="focus-close" onClick={onClose} type="button">
        Close
      </button>
      <div className="focus-preview" style={{ "--focus-color": color } as CSSProperties}>
        {referenceImage !== null ? (
          <img alt={referenceImage.alt} className="focus-image" src={referenceImage.url} />
        ) : (
          <span className={isObject ? "focus-rock" : "focus-world"} />
        )}
      </div>
      <div className="focus-content">
        <p className="eyebrow">{subtitle}</p>
        <p className="focus-breadcrumb">{breadcrumb.join(" > ")}</p>
        <h2>{title}</h2>
        {expanded ? (
          <section className="focus-encyclopedia" aria-label={`${title} encyclopedia`}>
            <div className="focus-image-caption">
              <strong>{referenceImage?.title ?? title}</strong>
              <span>
                {referenceImage?.source === "nasa" ? "NASA Image Library" : "Local fallback"}
                {referenceImage?.nasaId === null || referenceImage?.nasaId === undefined
                  ? ""
                  : ` · ${referenceImage.nasaId}`}
              </span>
            </div>
            <p className="focus-more">{encyclopediaDescription}</p>
            {renderFacts(encyclopediaFacts)}
            <div className="focus-curiosities">
              <strong>Curiosities</strong>
              <ul>
                {curiosities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            {referenceImage?.description ? (
              <p className="focus-source">
                Image note: {truncateText(referenceImage.description, 340)}
              </p>
            ) : null}
          </section>
        ) : (
          renderFacts(compactFacts)
        )}
        {!expanded ? <p className="focus-more">{curiosity}</p> : null}
        <div className="focus-actions">
          <button
            className={following ? "control-button active" : "control-button"}
            onClick={onFollow}
            type="button"
          >
            {following ? "Stop follow" : "Follow"}
          </button>
          <button className="control-button active" onClick={onZoom} type="button">
            {zoomedIn ? "Reset zoom" : "Zoom"}
          </button>
          <button
            className="control-button"
            onClick={() => {
              setExpanded((value) => !value);
            }}
            type="button"
          >
            {expanded ? "Less info" : "More info"}
          </button>
        </div>
      </div>
    </article>
  );
}
