# TASK-005: R3F Scene

## Objetivo

Renderizar `SceneObject[]` fornecidos pela Scene API em uma primeira visualizacao 3D funcional.

## Stack

- React
- React Three Fiber
- Drei
- Zustand

## Regras

- Frontend nao acessa NASA.
- Frontend nao calcula orbitas.
- Frontend consome `GET /api/scene`.
- Posicao e configuracao visual devem vir do backend.

## Funcionalidades

- Canvas 3D.
- Camera orbital com zoom.
- Objetos selecionaveis por clique.
- Painel lateral com dados do objeto selecionado.

## Criterios

- Renderizacao fluida.
- Tipagem completa.
- Sem `any`.
- Verificacao visual em browser.
