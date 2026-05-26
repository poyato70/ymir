import { z } from "zod";

import type { Trajectory, TrajectoryPoint } from "../trajectory.js";
import { vector3Schema } from "./vector.js";

export const trajectoryPointSchema = z.object({
  time: z.string().datetime(),
  position: vector3Schema,
  distanceAu: z.number().nonnegative()
}) satisfies z.ZodType<TrajectoryPoint>;

export const trajectorySchema = z.object({
  objectId: z.string().min(1),
  points: z.array(trajectoryPointSchema).readonly()
}) satisfies z.ZodType<Trajectory>;
