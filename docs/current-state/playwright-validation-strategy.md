# Playwright Validation Strategy

Data: 2026-06-06

## Problema Original

A validacao visual voltou a funcionar depois da correcao do ambiente Playwright, mas o fluxo completo `pnpm validate:mobile` continuou lento nesta maquina.

Tempo observado:

- Antes desta etapa: cerca de 313s.
- Depois da instrumentacao desta etapa: cerca de 345s.

O tempo continua alto porque o fluxo completo cobre 3 viewports mobile, 1 viewport desktop, multiplos estados de bottom sheet, selecao de Terra e Saturno, abertura de More Info e 27 screenshots.

## Estrategia Atual

Agora existem dois niveis de validacao:

| Script                       | Uso                           | Escopo                                                                         | Saida                                             |
| ---------------------------- | ----------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------- |
| `pnpm validate:mobile:smoke` | Validacao rapida do dia a dia | 1 viewport mobile, 1 canvas, HUD, menu, selecao simples                        | `docs/current-state/screenshots/mobile-smoke/`    |
| `pnpm validate:mobile`       | Auditoria completa            | 3 viewports mobile + desktop, More Info, catalogo, NEOs, screenshots completos | `docs/current-state/screenshots/mobile-refactor/` |

## Smoke Test

Comando:

```powershell
pnpm validate:mobile:smoke
```

Cobertura:

- abre o app em `390x844`;
- espera resposta final bem-sucedida de `/api/scene`;
- confirma exatamente 1 canvas;
- confirma HUD mobile visivel;
- abre menu mobile;
- seleciona Earth;
- gera no maximo 2 screenshots;
- falha em console errors, canvas ausente, falha de render ou rede bloqueante.

Tempo observado nesta maquina:

- primeira medicao: ~28.87s;
- execucao posterior: ~21s.

Screenshots:

- `docs/current-state/screenshots/mobile-smoke/smoke-mobile-390x844-01-initial.png`
- `docs/current-state/screenshots/mobile-smoke/smoke-mobile-390x844-02-menu-open.png`

## Validacao Completa

Comando:

```powershell
pnpm validate:mobile
```

Cobertura:

- mobile `390x844`;
- mobile `414x896`;
- mobile `430x932`;
- desktop `1440x900`;
- HUD;
- bottom sheet compacto e expandido;
- timeline;
- selecao de Earth;
- More Info de Earth;
- selecao de Saturn;
- More Info de Saturn;
- NEOs no modo Educational;
- desktop sidebar e FocusCard.

Tempo observado nesta maquina:

- ~345.21s.

Essa validacao deve ser usada antes de publicar, em auditorias visuais ou quando houver mudancas em layout, mobile UX, Three.js, labels, catalogo ou More Info.

## Network Telemetry

O JSON agora diferencia:

- `consoleErrors`
- `networkWarnings`
- `blockingNetworkFailures`
- `abortedRequests`
- `sceneResponses`

Exemplo de warning nao bloqueante:

```json
{
  "errorText": "net::ERR_ABORTED",
  "reason": "scene-request-aborted-during-transition",
  "url": "http://localhost:5173/api/scene?..."
}
```

## Como Tratar `net::ERR_ABORTED`

`net::ERR_ABORTED` em `/api/scene` pode acontecer quando o teste muda estado rapidamente, fecha sheet, navega entre modos ou a aplicacao substitui uma requisicao de cena por outra mais recente.

Ele nao bloqueia a validacao quando:

- a URL abortada e `/api/scene`;
- existe ao menos uma resposta final bem-sucedida de `/api/scene`;
- o canvas renderiza;
- nao ha `consoleErrors`;
- nao ha HTTP 4xx/5xx em `/api/scene`;
- nao ha falhas persistentes de rede.

Continua bloqueante quando:

- ha console errors;
- nao existe resposta bem-sucedida de `/api/scene`;
- o canvas nao aparece ou existe mais de 1 canvas;
- ha HTTP 4xx/5xx;
- ha falha de rede fora do padrao abortado de transicao.

## Timings No JSON

Cada resultado inclui `timingsMs` com etapas como:

- `startup`
- `pageLoad`
- `firstSceneResponse`
- `mobileHudValidation`
- `menuValidation`
- `screenshots`
- `cleanup`
- `total`

No resultado completo mais recente, os gargalos foram:

- `menuValidation`, por exercitar muitas transicoes do bottom sheet;
- `screenshots`, por capturar multiplos estados em todos os viewports.

## Scripts Disponiveis

```powershell
pnpm validate:browser:install
pnpm validate:browser:check
pnpm validate:mobile:smoke
pnpm validate:mobile
```

## Comandos Executados

```powershell
pnpm validate:mobile:smoke
pnpm validate:mobile
pnpm --filter @ymir/web typecheck
pnpm --filter @ymir/web lint
pnpm --filter @ymir/web build
```

## Resultados

| Comando                             | Resultado |
| ----------------------------------- | --------- |
| `pnpm validate:mobile:smoke`        | PASS      |
| `pnpm validate:mobile`              | PASS      |
| `pnpm --filter @ymir/web typecheck` | PASS      |
| `pnpm --filter @ymir/web lint`      | PASS      |
| `pnpm --filter @ymir/web build`     | PASS      |

## Limitacoes Restantes

- A validacao completa continua lenta nesta maquina.
- O smoke test nao substitui a auditoria visual completa; ele apenas confirma que o app renderiza e que o mobile basico esta operacional.
- O JSON pode conter `net::ERR_ABORTED` como warning durante transicoes, desde que exista uma resposta final bem-sucedida da cena.
