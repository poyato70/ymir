export type EducationalOverlayType = "concept" | "warning" | "guided_step" | "measurement";

export interface EducationalOverlay {
  readonly id: string;
  readonly type: EducationalOverlayType;
  readonly title: string;
  readonly body: string;
  readonly objectId: string | null;
  readonly priority: number;
}

export interface GuidedStep {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly focusObjectId: string | null;
}

export const createEducationalOverlay = (
  overlay: EducationalOverlay
): EducationalOverlay => overlay;
