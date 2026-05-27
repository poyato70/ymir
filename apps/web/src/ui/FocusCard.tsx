import type { SceneObject } from "@ymir/domain";
import type { CSSProperties } from "react";
import type { JSX } from "react";
import { useState } from "react";

import {
  getReferenceBodyBreadcrumb,
  type ReferenceBodySummary
} from "./SolarSystemReference.js";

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
  const riskLevel = isObject ? target.object.riskLevel : null;
  const color = isObject ? target.object.visual.color : target.body.displayColor;
  const breadcrumb = isObject
    ? ["Solar System", "Near-Earth Objects", title]
    : getReferenceBodyBreadcrumb(target.body.id);

  return (
    <article className="focus-card" aria-label={`${title} details`}>
      <button aria-label="Close details" className="focus-close" onClick={onClose} type="button">
        X
      </button>
      <div className="focus-preview" style={{ "--focus-color": color } as CSSProperties}>
        <span className={isObject ? "focus-rock" : "focus-world"} />
      </div>
      <div className="focus-content">
        <p className="eyebrow">{subtitle}</p>
        <p className="focus-breadcrumb">{breadcrumb.join(" > ")}</p>
        <h2>{title}</h2>
        <dl>
          {isObject ? (
            <>
              <div>
                <dt>Risk</dt>
                <dd>
                  <span className={`risk-badge risk-${riskLevel ?? "unknown"}`}>{riskLevel}</span>
                </dd>
              </div>
              <div>
                <dt>Distance</dt>
                <dd>{formatNumber(target.object.neo.distanceAu)} AU</dd>
              </div>
              <div>
                <dt>Velocity</dt>
                <dd>{formatNumber(target.object.neo.velocityKmPerSecond, 2)} km/s</dd>
              </div>
            </>
          ) : (
            <>
              {target.body.type === "Region" ? null : (
                <div>
                  <dt>Radius</dt>
                  <dd>{target.body.radiusKm.toLocaleString("en-US")} km</dd>
                </div>
              )}
              <div>
                <dt>Role</dt>
                <dd>{target.body.shortInfo}</dd>
              </div>
            </>
          )}
        </dl>
        {expanded ? (
          <p className="focus-more">
            {isObject
              ? "This object is rendered from the backend scene response. Its current position follows the selected simulation time by interpolating the trajectory points already delivered by the API."
              : "Reference bodies use a cognitive scale so the user can understand orientation, proximity and orbit direction without requiring real astronomical scale."}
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
