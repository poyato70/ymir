import type { SceneState } from "./simulation.js";

export interface RecordingFrame {
  readonly time: string;
  readonly state: SceneState;
  readonly selectedObjectId: string | null;
}

export interface SimulationRecording {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly frames: readonly RecordingFrame[];
}

export const createSimulationRecording = (
  recording: SimulationRecording
): SimulationRecording => recording;
