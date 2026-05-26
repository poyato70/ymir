import type {
  RiskLevel,
  SceneObject,
  SceneResponse,
  SceneSortMode,
  SceneState as DomainSceneState,
  SimulationMode
} from "@ymir/domain";
import { advanceSceneState, createSceneState, setSceneStateTimeOffset } from "@ymir/simulation";
import { create } from "zustand";

interface SceneStore {
  readonly errorMessage: string | null;
  readonly educationalMode: boolean;
  readonly isPlaying: boolean;
  readonly isLoading: boolean;
  readonly scene: SceneResponse | null;
  readonly scientificMode: boolean;
  readonly state: DomainSceneState;
  readonly timeOffsetHours: number;
  readonly timelineCenterTime: string;
  readonly advanceSimulationTime: (elapsedMs: number) => void;
  readonly selectObject: (objectId: string | null) => void;
  readonly setError: (message: string | null) => void;
  readonly setEducationalMode: (educationalMode: boolean) => void;
  readonly setIsPlaying: (isPlaying: boolean) => void;
  readonly setLoading: (isLoading: boolean) => void;
  readonly setMaxDistanceAu: (maxDistanceAu: number | null) => void;
  readonly setMode: (mode: SimulationMode) => void;
  readonly setRiskFilter: (riskFilter: readonly RiskLevel[]) => void;
  readonly setScene: (scene: SceneResponse) => void;
  readonly setScientificMode: (scientificMode: boolean) => void;
  readonly setSearchQuery: (searchQuery: string) => void;
  readonly setShowOrbits: (showOrbits: boolean) => void;
  readonly setSortBy: (sortBy: SceneSortMode) => void;
  readonly setSpeedMultiplier: (speedMultiplier: number) => void;
  readonly setTimeOffsetHours: (hours: number) => void;
}

const HOUR_MS = 60 * 60 * 1_000;

const riskOrder: Record<RiskLevel, number> = {
  unknown: 0,
  low: 1,
  medium: 2,
  high: 3
};

const parseTimeMs = (time: string): number => {
  const parsed = Date.parse(time);

  return Number.isFinite(parsed) ? parsed : Date.now();
};

export const useSceneStore = create<SceneStore>((set) => {
  const initialTime = new Date().toISOString();

  return {
    errorMessage: null,
    educationalMode: false,
    isPlaying: false,
    isLoading: true,
    scene: null,
    scientificMode: false,
    state: createSceneState({}, initialTime),
    timeOffsetHours: 0,
    timelineCenterTime: initialTime,
    advanceSimulationTime: (elapsedMs) => {
      set((store) => {
        const nextState = advanceSceneState(store.state, elapsedMs);
        const nextTimeMs = parseTimeMs(nextState.simulationTime);

        return {
          state: nextState,
          timeOffsetHours: (nextTimeMs - parseTimeMs(store.timelineCenterTime)) / HOUR_MS
        };
      });
    },
    selectObject: (objectId) => {
      set((store) => ({
        state: {
          ...store.state,
          selectedObjectId: objectId
        }
      }));
    },
    setError: (message) => {
      set({ errorMessage: message });
    },
    setEducationalMode: (educationalMode) => {
      set({ educationalMode });
    },
    setIsPlaying: (isPlaying) => {
      set({ isPlaying });
    },
    setLoading: (isLoading) => {
      set({ isLoading });
    },
    setMaxDistanceAu: (maxDistanceAu) => {
      set((store) => ({
        state: {
          ...store.state,
          maxDistanceAu
        }
      }));
    },
    setMode: (mode) => {
      set((store) => ({
        state: {
          ...store.state,
          mode,
          simulationTime:
            mode === "realtime" ? new Date().toISOString() : store.state.simulationTime
        },
        isPlaying: mode === "simulation" ? store.isPlaying : false
      }));
    },
    setRiskFilter: (riskFilter) => {
      set((store) => ({
        state: {
          ...store.state,
          riskFilter
        }
      }));
    },
    setScene: (scene) => {
      set((store) => ({
        scene,
        timelineCenterTime: store.scene === null ? scene.generatedAt : store.timelineCenterTime,
        state: {
          ...store.state,
          selectedObjectId:
            store.state.selectedObjectId ??
            scene.state.selectedObjectId ??
            scene.objects[0]?.id ??
            null
        }
      }));
    },
    setScientificMode: (scientificMode) => {
      set({ scientificMode });
    },
    setSearchQuery: (searchQuery) => {
      set((store) => ({
        state: {
          ...store.state,
          searchQuery
        }
      }));
    },
    setShowOrbits: (showOrbits) => {
      set((store) => ({
        state: {
          ...store.state,
          showOrbits
        }
      }));
    },
    setSortBy: (sortBy) => {
      set((store) => ({
        state: {
          ...store.state,
          sortBy
        }
      }));
    },
    setSpeedMultiplier: (speedMultiplier) => {
      set((store) => ({
        state: {
          ...store.state,
          speedMultiplier
        }
      }));
    },
    setTimeOffsetHours: (hours) => {
      set((store) => ({
        timeOffsetHours: hours,
        state: setSceneStateTimeOffset(store.state, store.timelineCenterTime, hours)
      }));
    }
  };
});

export const selectSelectedObject = (
  scene: SceneResponse | null,
  selectedObjectId: string | null
): SceneObject | null => {
  if (scene === null || selectedObjectId === null) {
    return null;
  }

  return scene.objects.find((sceneObject) => sceneObject.id === selectedObjectId) ?? null;
};

const getDistanceAu = (object: SceneObject): number =>
  object.neo.distanceAu ?? object.neo.closeApproach?.distanceAu ?? Number.POSITIVE_INFINITY;

export const selectVisibleObjects = (
  scene: SceneResponse | null,
  state: DomainSceneState
): readonly SceneObject[] => {
  if (scene === null) {
    return [];
  }

  const normalizedQuery = state.searchQuery.trim().toLowerCase();
  const filtered = scene.objects.filter((object) => {
    const matchesSearch =
      normalizedQuery.length === 0 || object.label.toLowerCase().includes(normalizedQuery);
    const matchesRisk =
      state.riskFilter.length === 0 || state.riskFilter.includes(object.riskLevel);
    const distanceAu = getDistanceAu(object);
    const matchesDistance = state.maxDistanceAu === null || distanceAu <= state.maxDistanceAu;

    return matchesSearch && matchesRisk && matchesDistance;
  });

  return filtered.sort((left, right) => {
    if (state.sortBy === "name") {
      return left.label.localeCompare(right.label);
    }

    if (state.sortBy === "risk") {
      return (
        riskOrder[right.riskLevel] - riskOrder[left.riskLevel] ||
        left.label.localeCompare(right.label)
      );
    }

    return getDistanceAu(left) - getDistanceAu(right) || left.label.localeCompare(right.label);
  });
};
