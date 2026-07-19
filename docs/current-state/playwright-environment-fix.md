# Playwright Environment Fix

Data: 2026-06-06

## Problema Original

A validacao visual automatizada do Ymir nao conseguia gerar screenshots reais porque o ambiente local nao tinha Playwright e um navegador controlado disponiveis para os scripts.

Erros observados antes da correcao:

- `require("playwright")` falhava com `Cannot find module 'playwright'`.
- `await import("playwright")` tambem falhava no `node_repl`.
- `agent-browser` nao existia no `PATH`.
- Chrome, Chromium e Edge nao foram encontrados no Windows.
- A validacao visual automatizada nao podia rodar de forma reproduzivel.

## Causa Raiz

O projeto tinha scripts que importavam `playwright` diretamente, especialmente:

- `scripts/mobile-refactor-validation.cjs`

Porem o ambiente local nao tinha o pacote disponivel em `node_modules` e tambem nao havia Chromium gerenciado pelo Playwright instalado. A validacao dependia implicitamente de ferramentas externas ou de uma instalacao local incompleta.

## Dependencias

Dependencias de desenvolvimento confirmadas/adicionadas no root:

- `@playwright/test`
- `playwright`

Elas ficam em `devDependencies`, nao em dependencias de producao.

## Scripts Adicionados

Root `package.json`:

```json
{
  "validate:browser:install": "playwright install chromium",
  "validate:browser:check": "node scripts/playwright-browser-check.cjs",
  "validate:mobile": "node scripts/mobile-refactor-validation.cjs"
}
```

Novo script:

- `scripts/playwright-browser-check.cjs`

Esse script valida:

- importacao de `playwright`;
- lancamento do Chromium headless gerenciado pelo Playwright;
- abertura de uma pagina `data:text/html`;
- leitura de conteudo DOM.

## Como Preparar Um Ambiente Novo

```powershell
pnpm install
pnpm validate:browser:install
pnpm validate:browser:check
```

Validacao manual equivalente:

```powershell
node -e "const { chromium } = require('playwright'); console.log(typeof chromium.launch)"
pnpm exec playwright --version
```

Se o navegador nao existir ou estiver corrompido:

```powershell
pnpm exec playwright install chromium
pnpm validate:browser:check
```

Nao configurar `executablePath` para Chrome ou Edge do sistema. O fluxo padrao deve usar o Chromium gerenciado pelo Playwright.

## Comandos Executados

```powershell
pnpm add -D @playwright/test playwright -w
pnpm install
pnpm exec playwright install chromium
node -e "const { chromium } = require('playwright'); console.log(typeof chromium.launch)"
pnpm exec playwright --version
pnpm validate:browser:check
pnpm validate:browser:install
pnpm validate:mobile
pnpm --filter @ymir/web typecheck
pnpm --filter @ymir/web lint
pnpm --filter @ymir/web build
```

## Resultados

| Validacao                           | Resultado                                        |
| ----------------------------------- | ------------------------------------------------ |
| `pnpm install`                      | PASS                                             |
| `require("playwright")`             | PASS, retornou `function` para `chromium.launch` |
| `pnpm exec playwright --version`    | PASS, `Version 1.60.0`                           |
| `pnpm validate:browser:check`       | PASS                                             |
| `pnpm validate:browser:install`     | PASS                                             |
| `pnpm validate:mobile`              | PASS                                             |
| `pnpm --filter @ymir/web typecheck` | PASS                                             |
| `pnpm --filter @ymir/web lint`      | PASS                                             |
| `pnpm --filter @ymir/web build`     | PASS                                             |

Resultado do check minimo:

```json
{ "chromiumLaunch": true, "importPlaywright": true, "pageText": "ok" }
```

## Screenshots Gerados

Sim.

Diretorio:

- `docs/current-state/screenshots/mobile-refactor/`

Arquivos gerados:

- 3 screenshots desktop
- 24 screenshots mobile
- `validation-results.json`

Total no diretorio apos a validacao: 28 arquivos.

## Ajuste No Script Mobile

O script `scripts/mobile-refactor-validation.cjs` foi ajustado de forma pequena para acompanhar a Etapa 12.1:

- abre o menu desktop antes de selecionar itens do catalogo, porque o menu agora inicia minimizado;
- seleciona `Educational` antes de testar a aba `NEOs`, porque o modo `Normal` oculta NEOs por design.

## Limitacoes Restantes

- `pnpm validate:mobile` e relativamente lento nesta maquina: a execucao concluida levou cerca de 313 segundos.
- O `validation-results.json` registra alguns `net::ERR_ABORTED` em chamadas `/api/scene`. Eles ocorreram durante mudancas de estado/navegacao do teste e nao vieram acompanhados de console errors.
- O build web continua emitindo aviso de chunk acima de 500 kB, ja esperado para a pilha React Three Fiber/Drei. Isso nao bloqueou o build.
