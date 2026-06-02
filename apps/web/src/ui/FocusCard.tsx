import type { SceneObject } from "@ymir/domain";
import type { CSSProperties } from "react";
import type { JSX } from "react";
import { useState } from "react";

import {
  getReferenceBodyBreadcrumb,
  type ReferenceBodySummary
} from "./SolarSystemReference.js";
import {
  getExpandedFacts,
  getReferenceBodyMetadata,
  type MetadataFact
} from "./reference-body-metadata.js";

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
  const isObject = target.kind === "object";
  const title = isObject ? target.object.label : target.body.name;
  const subtitle = isObject ? "Near-Earth object" : target.body.type;
  const color = isObject ? target.object.visual.color : target.body.displayColor;
  const breadcrumb = isObject
    ? ["Solar System", "Near-Earth Objects", title]
    : getReferenceBodyBreadcrumb(target.body.id);
  const bodyMetadata = isObject ? null : getReferenceBodyMetadata(target.body.id);
  const compactFacts = isObject
    ? objectCompactFacts(target.object)
    : bodyMetadata?.compactFacts ?? [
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
      ];
  const expandedFacts = isObject
    ? objectExpandedFacts(target.object)
    : bodyMetadata === null
      ? compactFacts
      : getExpandedFacts(bodyMetadata);
  const curiosity = isObject
    ? "This NEO is rendered from live or cached backend scene data and positioned by Ymir's simplified orbital runtime."
    : bodyMetadata?.curiosity ?? target.body.shortInfo;

  return (
    <article className="focus-card" aria-label={`${title} details`}>
      <button aria-label="Clear selection" className="focus-close" onClick={onClose} type="button">
        Close
      </button>
      <div className="focus-preview" style={{ "--focus-color": color } as CSSProperties}>
        <span className={isObject ? "focus-rock" : "focus-world"} />
      </div>
      <div className="focus-content">
        <p className="eyebrow">{subtitle}</p>
        <p className="focus-breadcrumb">{breadcrumb.join(" > ")}</p>
        <h2>{title}</h2>
        {renderFacts(expanded ? expandedFacts : compactFacts)}
        {expanded ? (
          <p className="focus-more">
            {curiosity}
          </p>
        ) : null}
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
