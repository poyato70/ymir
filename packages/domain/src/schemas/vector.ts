import { z } from "zod";

import type { Vector3 } from "../vector.js";

export const distanceUnitSchema = z.enum(["km", "au"]);

export const vector3Schema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  unit: distanceUnitSchema
}) satisfies z.ZodType<Vector3>;
