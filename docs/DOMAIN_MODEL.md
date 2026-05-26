# Domain Model

Este documento define os contratos canonicos iniciais do Ymir. Todos os apps e packages devem importar modelos compartilhados a partir de `@ymir/domain`.

## Entidades centrais

- `NeoObject`: representacao canonica de um asteroide proximo da Terra.
- `Vector3`: coordenada espacial tridimensional com unidade explicita.
- `VisualConfig`: configuracao visual necessaria para renderizacao.
- `SceneObject`: objeto pronto para compor uma cena 3D.
- `SceneResponse`: resposta agregada que entrega uma cena ao frontend.
- `SceneState`: estado temporal canonico da cena, incluindo modo, tempo simulado, velocidade, filtros e selecao.
- `TrajectoryPoint`: ponto discreto de uma trajetoria simplificada.
- `Trajectory`: serie de pontos associada a um NEO para renderizacao temporal.
- `OrbitalElements`: elementos osculadores normalizados a partir do SBDB.
- `OrbitalState`: estado orbital propagado em um instante.
- `EphemerisPoint`: ponto temporal cientifico com posicao e estado orbital.
- `CelestialBody`: contrato multi-body para planetas, luas, cometas e objetos artificiais.
- `SimulationEvent`: evento derivado de cena, risco, aproximacao ou preset historico.
- `EducationalOverlay`: conteudo contextual para modo educacional.
- `SimulationRecording`: replay deterministico baseado em `SceneState`.

## Estado temporal

`SceneState` e o contrato obrigatorio para a Etapa 2. A timeline do frontend deve alterar apenas esse estado; posicoes, trajetorias e previews orbitais continuam sendo preparados pelo backend.

```ts
interface SceneState {
  mode: "realtime" | "simulation";
  simulationTime: string;
  selectedObjectId: string | null;
  speedMultiplier: number;
  showOrbits: boolean;
  riskFilter: readonly RiskLevel[];
  maxDistanceAu: number | null;
  searchQuery: string;
  sortBy: "proximity" | "risk" | "name";
}
```

## Regras

- Nao usar `any`.
- Preservar nulabilidade explicita para campos ainda nao conhecidos.
- Manter schemas Zod ao lado dos tipos TypeScript.
- Exportar contratos pelo barrel `@ymir/domain`.

## Diretriz atual

Os tipos sao contratos de base. Calculos orbitais, chamadas NASA e transformacoes de cena devem ficar em packages especializados.

Na Etapa 4, trajetorias podem ser geradas por propagacao kepleriana quando `OrbitalElements` reais estao disponiveis. O fallback plausivel continua existindo para objetos ainda nao enriquecidos com SBDB.

Na Etapa 5, `SceneResponse` passa a incluir arrays explicitos para `bodies`, `events` e `educationalOverlays`. Arrays vazios sao o estado padrao para manter compatibilidade operacional.
