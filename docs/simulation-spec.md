# Simulation Spec

## Objetivo

A Etapa 5 transforma o Ymir em uma plataforma modular de simulacao espacial. O foco desta fase e permitir que simulacoes, eventos historicos, alertas, replay e overlays educacionais sejam compostos sem acoplar NASA clients, engine orbital e frontend.

## Conceitos

- `SimulationRuntime`: executa o ciclo de vida da simulacao.
- `RuntimePlugin`: adiciona comportamento por hooks sem modificar o runtime.
- `SimulationEvent`: representa aproximacoes, risco, trajetorias incomuns e marcadores historicos.
- `SimulationRecording`: sequencia deterministica de frames de `SceneState`.
- `EducationalOverlay`: conteudo contextual reutilizavel para modo guiado.

## Regras

- O replay grava estado, nao frames renderizados.
- Alertas sao derivados de cena ou dominio canonico.
- Cenarios historicos sao presets, nao fisica retrospectiva precisa.
- Plugins nao devem fazer fetch direto de NASA APIs.

## Cenarios iniciais

- Chicxulub
- Tunguska
- Apophis 2029
