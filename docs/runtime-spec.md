# Runtime Spec

## Objetivo

O runtime orbital do Ymir coordena simulacoes como um pipeline modular:

```text
RuntimeContext
  -> plugin setup
  -> frame execution
  -> plugin beforeFrame
  -> plugin afterFrame
  -> plugin teardown
```

## RuntimeContext

Contem:

- `runId`
- `SceneState`
- `startedAt`
- metadata textual

## Plugin lifecycle

- `setup(context)`
- `beforeFrame(frame)`
- `afterFrame(frame)`
- `teardown(context)`

## Isolamento

Plugins recebem contexto e frame tipados. Eles podem retornar um novo frame, mas nao devem mutar objetos recebidos.

## Registry

`@ymir/plugins` fornece um registry simples para registrar, listar e resolver plugins por id.
