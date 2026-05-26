import { sceneResponseSchema } from "@ymir/domain";
import type { SceneResponse, SceneState } from "@ymir/domain";

const API_BASE_URL = import.meta.env.VITE_YMIR_API_URL ?? "";

const createSceneUrl = (state: SceneState): string => {
  const params = new URLSearchParams({
    mode: state.mode,
    time: state.simulationTime,
    speedMultiplier: String(state.speedMultiplier),
    showOrbits: String(state.showOrbits)
  });

  if (state.selectedObjectId !== null) {
    params.set("selectedObjectId", state.selectedObjectId);
  }

  return `${API_BASE_URL}/api/scene?${params.toString()}`;
};

export const fetchScene = async (
  state: SceneState,
  signal?: AbortSignal
): Promise<SceneResponse> => {
  const init: RequestInit = {
    headers: {
      Accept: "application/json"
    },
    ...(signal === undefined ? {} : { signal })
  };
  const response = await fetch(createSceneUrl(state), init);

  if (!response.ok) {
    throw new Error(`Scene API failed with HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();

  return sceneResponseSchema.parse(payload);
};
