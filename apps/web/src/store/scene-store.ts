import type {
  RiskLevel,
  SceneObject,
  SceneResponse,
  SceneSortMode,
  SceneState as DomainSceneState,
  SimulationMode
} from "@ymir/domain";
import { createSceneState, setSceneStateTimeOffset } from "@ymir/simulation";
import { create } from "zustand";

export interface SelectionState {
  readonly type: "body" | "neo";
  readonly id: string;
  readonly focused: boolean;
}

interface SceneStore {
  readonly clearSelection: () => void;
  readonly errorMessage: string | null;
  readonly educationalMode: boolean;
  readonly isPlaying: boolean;
  readonly isLoading: boolean;
  readonly scene: SceneResponse | null;
  readonly scientificMode: boolean;
  readonly selection: SelectionState | null;
  readonly state: DomainSceneState;
  readonly timeDirection: -1 | 1;
  readonly timeOffsetHours: number;
  readonly timelineCenterTime: string;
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
  readonly setSelection: (selection: SelectionState) => void;
  readonly setShowOrbits: (showOrbits: boolean) => void;
  readonly setSortBy: (sortBy: SceneSortMode) => void;
  readonly setSpeedMultiplier: (speedMultiplier: number) => void;
  readonly setTimeDirection: (timeDirection: -1 | 1) => void;
  readonly setTimeOffsetHours: (hours: number) => void;
}

const riskOrder: Record<RiskLevel, number> = {
  unknown: 0,
  low: 1,
  medium: 2,
  high: 3
};

export const useSceneStore = create<SceneStore>((set) => {
  const initialTime = new Date().toISOString();
  const initialState = createSceneState(
    {
      mode: "simulation",
      speedMultiplier: 100
    },
    initialTime
  );

  return {
    errorMessage: null,
    educationalMode: false,
    isPlaying: true,
    isLoading: true,
    scene: null,
    scientificMode: false,
    selection: null,
    state: initialState,
    timeDirection: 1,
    timeOffsetHours: 0,
    timelineCenterTime: initialTime,
    clearSelection: () => {
      set((store) => ({
        selection: null,
        state: {
          ...store.state,
          selectedObjectId: null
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
        selection:
          store.selection ??
          (scene.state.selectedObjectId === null
            ? null
            : {
                type: "neo",
                id: scene.state.selectedObjectId,
                focused: true
              }),
        state: {
          ...store.state,
          selectedObjectId: store.state.selectedObjectId ?? scene.state.selectedObjectId ?? null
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
    setSelection: (selection) => {
      set((store) => ({
        selection,
        state: {
          ...store.state,
          selectedObjectId: selection.type === "neo" ? selection.id : null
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
    setTimeDirection: (timeDirection) => {
      set({ timeDirection });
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
