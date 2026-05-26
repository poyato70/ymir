import type { RuntimePlugin } from "@ymir/runtime";
import type { SimulationEvent } from "@ymir/domain";

export interface PluginRegistry {
  readonly register: (plugin: RuntimePlugin) => void;
  readonly get: (id: string) => RuntimePlugin | null;
  readonly list: () => readonly RuntimePlugin[];
}

export interface HistoricalScenario {
  readonly id: string;
  readonly name: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly focusObjectName: string;
  readonly description: string;
  readonly events: readonly SimulationEvent[];
}

export const createPluginRegistry = (): PluginRegistry => {
  const plugins = new Map<string, RuntimePlugin>();

  return {
    register: (plugin) => {
      if (plugins.has(plugin.id)) {
        throw new Error(`Plugin already registered: ${plugin.id}`);
      }

      plugins.set(plugin.id, plugin);
    },
    get: (id) => plugins.get(id) ?? null,
    list: () => [...plugins.values()]
  };
};

export const historicalScenarios: readonly HistoricalScenario[] = [
  {
    id: "chicxulub",
    name: "Chicxulub impact context",
    startTime: "-066000000-01-01T00:00:00.000Z",
    endTime: "-065999999-01-01T00:00:00.000Z",
    focusObjectName: "Chicxulub impactor",
    description: "Educational preset for the Cretaceous-Paleogene impact scenario.",
    events: [
      {
        id: "event-chicxulub-marker",
        type: "historical_marker",
        severity: "critical",
        objectId: null,
        title: "Mass extinction impact marker",
        description: "Historical scenario marker for the Chicxulub impact.",
        time: "-066000000-01-01T00:00:00.000Z",
        metric: null
      }
    ]
  },
  {
    id: "tunguska",
    name: "Tunguska airburst",
    startTime: "1908-06-30T00:00:00.000Z",
    endTime: "1908-07-01T00:00:00.000Z",
    focusObjectName: "Tunguska object",
    description: "Replay preset for the 1908 Siberian airburst event.",
    events: [
      {
        id: "event-tunguska-marker",
        type: "historical_marker",
        severity: "warning",
        objectId: null,
        title: "Airburst marker",
        description: "Historical scenario marker for Tunguska.",
        time: "1908-06-30T00:14:00.000Z",
        metric: null
      }
    ]
  },
  {
    id: "apophis-2029",
    name: "Apophis 2029 close approach",
    startTime: "2029-04-12T00:00:00.000Z",
    endTime: "2029-04-15T00:00:00.000Z",
    focusObjectName: "99942 Apophis",
    description: "Guided replay preset for the 2029 Apophis Earth flyby.",
    events: [
      {
        id: "event-apophis-2029-marker",
        type: "close_approach",
        severity: "watch",
        objectId: null,
        title: "Apophis close approach",
        description: "Preset marker for the 2029 Apophis flyby.",
        time: "2029-04-13T21:46:00.000Z",
        metric: null
      }
    ]
  }
];
