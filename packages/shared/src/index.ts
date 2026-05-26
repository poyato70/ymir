export const PROJECT_NAME = "Ymir";

export const TIME_SCALES = [1, 100, 10_000] as const;

export type TimeScale = (typeof TIME_SCALES)[number];

export const DEFAULT_TIME_SCALE: TimeScale = 1;
