ALTER TYPE "NasaSource" ADD VALUE IF NOT EXISTS 'sbdb';

CREATE TABLE IF NOT EXISTS "orbital_elements" (
  "id" TEXT NOT NULL,
  "neo_id" TEXT NOT NULL,
  "source" "NasaSource" NOT NULL,
  "epoch" TEXT NOT NULL,
  "epoch_julian_day" DOUBLE PRECISION,
  "semi_major_axis_au" DOUBLE PRECISION NOT NULL,
  "eccentricity" DOUBLE PRECISION NOT NULL,
  "inclination_deg" DOUBLE PRECISION NOT NULL,
  "longitude_ascending_node_deg" DOUBLE PRECISION NOT NULL,
  "argument_of_periapsis_deg" DOUBLE PRECISION NOT NULL,
  "mean_anomaly_deg" DOUBLE PRECISION NOT NULL,
  "orbital_period_days" DOUBLE PRECISION,
  "mean_motion_deg_per_day" DOUBLE PRECISION,
  "perihelion_distance_au" DOUBLE PRECISION,
  "aphelion_distance_au" DOUBLE PRECISION,
  "assessed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "orbital_elements_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "orbital_elements_neo_id_source_key"
  ON "orbital_elements"("neo_id", "source");

CREATE INDEX IF NOT EXISTS "orbital_elements_semi_major_axis_au_idx"
  ON "orbital_elements"("semi_major_axis_au");

CREATE INDEX IF NOT EXISTS "orbital_elements_eccentricity_idx"
  ON "orbital_elements"("eccentricity");

ALTER TABLE "orbital_elements"
  ADD CONSTRAINT "orbital_elements_neo_id_fkey"
  FOREIGN KEY ("neo_id") REFERENCES "neos"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
