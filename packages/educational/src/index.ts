import type { EducationalOverlay, GuidedStep, SceneObject, SimulationEvent } from "@ymir/domain";

export const createGuidedSteps = (selectedObject: SceneObject | null): readonly GuidedStep[] => [
  {
    id: "step-orbit-scale",
    title: "Orbit scale",
    body: "Distances are normalized for navigation, while scientific values remain visible in object details.",
    focusObjectId: selectedObject?.id ?? null
  },
  {
    id: "step-risk-context",
    title: "Risk context",
    body: "Risk color communicates review priority, not a direct prediction of impact.",
    focusObjectId: selectedObject?.id ?? null
  }
];

export const createEducationalOverlays = (
  selectedObject: SceneObject | null,
  events: readonly SimulationEvent[] = []
): readonly EducationalOverlay[] => {
  const overlays: EducationalOverlay[] = [
    {
      id: "overlay-simulation-time",
      type: "concept",
      title: "Simulation time",
      body: "Timeline controls move the scene state; the frontend renders prepared positions.",
      objectId: null,
      priority: 1
    }
  ];

  if (selectedObject !== null) {
    overlays.push({
      id: `overlay-selected-${selectedObject.id}`,
      type: "measurement",
      title: selectedObject.label,
      body: "Selected object details combine normalized NASA data with Ymir scene metadata.",
      objectId: selectedObject.id,
      priority: 0
    });
  }

  for (const event of events.slice(0, 3)) {
    overlays.push({
      id: `overlay-event-${event.id}`,
      type: event.severity === "critical" ? "warning" : "guided_step",
      title: event.title,
      body: event.description,
      objectId: event.objectId,
      priority: event.severity === "critical" ? 0 : 2
    });
  }

  return overlays.sort((left, right) => left.priority - right.priority || left.id.localeCompare(right.id));
};
