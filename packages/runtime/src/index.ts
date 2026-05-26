import type { SceneResponse, SceneState, SimulationEvent } from "@ymir/domain";

export type RuntimePhase = "idle" | "initializing" | "running" | "paused" | "stopped";

export interface RuntimeContext {
  readonly runId: string;
  readonly state: SceneState;
  readonly startedAt: string;
  readonly metadata: Readonly<Record<string, string>>;
}

export interface RuntimeFrame {
  readonly context: RuntimeContext;
  readonly scene: SceneResponse;
  readonly events: readonly SimulationEvent[];
}

export interface RuntimePlugin {
  readonly id: string;
  readonly name: string;
  readonly setup?: (context: RuntimeContext) => Promise<void> | void;
  readonly beforeFrame?: (frame: RuntimeFrame) => Promise<RuntimeFrame> | RuntimeFrame;
  readonly afterFrame?: (frame: RuntimeFrame) => Promise<void> | void;
  readonly teardown?: (context: RuntimeContext) => Promise<void> | void;
}

export interface SimulationRuntime {
  readonly phase: () => RuntimePhase;
  readonly initialize: (context: RuntimeContext) => Promise<void>;
  readonly executeFrame: (scene: SceneResponse) => Promise<RuntimeFrame>;
  readonly pause: () => void;
  readonly stop: () => Promise<void>;
}

export const createRuntimeContext = (
  state: SceneState,
  metadata: Readonly<Record<string, string>> = {},
  now: string = new Date().toISOString()
): RuntimeContext => ({
  runId: `run-${Date.parse(now)}-${state.mode}`,
  state,
  startedAt: now,
  metadata
});

export const createSimulationRuntime = (
  plugins: readonly RuntimePlugin[] = []
): SimulationRuntime => {
  let currentPhase: RuntimePhase = "idle";
  let currentContext: RuntimeContext | null = null;

  return {
    phase: () => currentPhase,
    initialize: async (context) => {
      currentPhase = "initializing";
      currentContext = context;

      for (const plugin of plugins) {
        await plugin.setup?.(context);
      }

      currentPhase = "running";
    },
    executeFrame: async (scene) => {
      if (currentContext === null) {
        throw new Error("Runtime must be initialized before executing frames");
      }

      currentPhase = "running";
      let frame: RuntimeFrame = {
        context: currentContext,
        scene,
        events: scene.events ?? []
      };

      for (const plugin of plugins) {
        frame = (await plugin.beforeFrame?.(frame)) ?? frame;
      }

      for (const plugin of plugins) {
        await plugin.afterFrame?.(frame);
      }

      return frame;
    },
    pause: () => {
      if (currentPhase === "running") {
        currentPhase = "paused";
      }
    },
    stop: async () => {
      if (currentContext !== null) {
        for (const plugin of [...plugins].reverse()) {
          await plugin.teardown?.(currentContext);
        }
      }

      currentPhase = "stopped";
      currentContext = null;
    }
  };
};
