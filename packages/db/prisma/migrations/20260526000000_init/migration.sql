CREATE TYPE "NasaSource" AS ENUM ('neows', 'cad', 'sentry', 'scout');
CREATE TYPE "RiskLevel" AS ENUM ('unknown', 'low', 'medium', 'high');

CREATE TABLE "neos" (
  "id" TEXT NOT NULL,
  "internal_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "designation" TEXT,
  "nasa_neo_id" TEXT,
  "diameter_min_km" DOUBLE PRECISION,
  "diameter_max_km" DOUBLE PRECISION,
  "current_distance_au" DOUBLE PRECISION,
  "current_velocity_kps" DOUBLE PRECISION,
  "last_observed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "neos_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "approaches" (
  "id" TEXT NOT NULL,
  "neo_id" TEXT NOT NULL,
  "source" "NasaSource" NOT NULL,
  "approach_date" TIMESTAMP(3),
  "approach_date_text" TEXT NOT NULL,
  "distance_au" DOUBLE PRECISION,
  "distance_min_au" DOUBLE PRECISION,
  "distance_max_au" DOUBLE PRECISION,
  "relative_velocity_kps" DOUBLE PRECISION,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "approaches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "risk_assessments" (
  "id" TEXT NOT NULL,
  "neo_id" TEXT NOT NULL,
  "source" "NasaSource" NOT NULL,
  "level" "RiskLevel" NOT NULL,
  "impact_probability" DOUBLE PRECISION,
  "palermo_scale" DOUBLE PRECISION,
  "torino_scale" DOUBLE PRECISION,
  "impact_range" TEXT,
  "assessed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "risk_assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "scene_snapshots" (
  "id" TEXT NOT NULL,
  "snapshot_version" INTEGER NOT NULL,
  "state_hash" TEXT NOT NULL,
  "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "valid_until" TIMESTAMP(3),
  "object_count" INTEGER NOT NULL,
  "payload" JSONB NOT NULL,
  CONSTRAINT "scene_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "raw_nasa_payloads" (
  "id" TEXT NOT NULL,
  "neo_id" TEXT,
  "source" "NasaSource" NOT NULL,
  "source_key" TEXT NOT NULL,
  "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "payload" JSONB NOT NULL,
  CONSTRAINT "raw_nasa_payloads_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ingestion_runs" (
  "id" TEXT NOT NULL,
  "source" "NasaSource" NOT NULL,
  "status" TEXT NOT NULL,
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMP(3),
  "error_message" TEXT,
  CONSTRAINT "ingestion_runs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "neos_internal_id_key" ON "neos"("internal_id");
CREATE UNIQUE INDEX "neos_nasa_neo_id_key" ON "neos"("nasa_neo_id");
CREATE INDEX "neos_designation_idx" ON "neos"("designation");
CREATE INDEX "neos_name_idx" ON "neos"("name");
CREATE INDEX "neos_current_distance_au_idx" ON "neos"("current_distance_au");
CREATE UNIQUE INDEX "approaches_neo_id_source_approach_date_text_key" ON "approaches"("neo_id", "source", "approach_date_text");
CREATE INDEX "approaches_approach_date_idx" ON "approaches"("approach_date");
CREATE INDEX "approaches_distance_au_idx" ON "approaches"("distance_au");
CREATE UNIQUE INDEX "risk_assessments_neo_id_source_key" ON "risk_assessments"("neo_id", "source");
CREATE INDEX "risk_assessments_level_idx" ON "risk_assessments"("level");
CREATE INDEX "risk_assessments_impact_probability_idx" ON "risk_assessments"("impact_probability");
CREATE UNIQUE INDEX "scene_snapshots_snapshot_version_state_hash_key" ON "scene_snapshots"("snapshot_version", "state_hash");
CREATE INDEX "scene_snapshots_generated_at_idx" ON "scene_snapshots"("generated_at");
CREATE INDEX "scene_snapshots_valid_until_idx" ON "scene_snapshots"("valid_until");
CREATE UNIQUE INDEX "raw_nasa_payloads_source_source_key_key" ON "raw_nasa_payloads"("source", "source_key");
CREATE INDEX "raw_nasa_payloads_fetched_at_idx" ON "raw_nasa_payloads"("fetched_at");
CREATE INDEX "ingestion_runs_source_started_at_idx" ON "ingestion_runs"("source", "started_at");
ALTER TABLE "approaches" ADD CONSTRAINT "approaches_neo_id_fkey" FOREIGN KEY ("neo_id") REFERENCES "neos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_neo_id_fkey" FOREIGN KEY ("neo_id") REFERENCES "neos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "raw_nasa_payloads" ADD CONSTRAINT "raw_nasa_payloads_neo_id_fkey" FOREIGN KEY ("neo_id") REFERENCES "neos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
