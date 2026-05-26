import type { RecordingFrame, SceneState, SimulationRecording } from "@ymir/domain";

export const createRecording = (
  id: string,
  name: string,
  createdAt: string = new Date().toISOString()
): SimulationRecording => ({
  id,
  name,
  createdAt,
  frames: []
});

export const appendRecordingFrame = (
  recording: SimulationRecording,
  state: SceneState,
  time: string = state.simulationTime
): SimulationRecording => ({
  ...recording,
  frames: [
    ...recording.frames,
    {
      time,
      state,
      selectedObjectId: state.selectedObjectId
    }
  ]
});

export const findReplayFrame = (
  recording: SimulationRecording,
  time: string
): RecordingFrame | null => {
  const target = Date.parse(time);

  if (!Number.isFinite(target) || recording.frames.length === 0) {
    return null;
  }

  const [firstFrame, ...remainingFrames] = recording.frames;

  if (firstFrame === undefined) {
    return null;
  }

  return remainingFrames.reduce<RecordingFrame>((closest, frame) => {
    const closestDelta = Math.abs(Date.parse(closest.time) - target);
    const frameDelta = Math.abs(Date.parse(frame.time) - target);

    return frameDelta < closestDelta ? frame : closest;
  }, firstFrame);
};
