import { z } from "zod";

import type { RecordingFrame, SimulationRecording } from "../replay.js";
import { sceneStateSchema } from "./simulation.js";

export const recordingFrameSchema = z.object({
  time: z.string().min(1),
  state: sceneStateSchema,
  selectedObjectId: z.string().min(1).nullable()
}) satisfies z.ZodType<RecordingFrame>;

export const simulationRecordingSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  createdAt: z.string().min(1),
  frames: z.array(recordingFrameSchema).readonly()
}) satisfies z.ZodType<SimulationRecording>;
