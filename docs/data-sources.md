# Fontes de Dados

Ymir usara APIs oficiais da NASA para coletar, comparar e enriquecer informacoes sobre NEOs.

## NeoWs

Uso previsto:

- Dados operacionais sobre asteroides proximos da Terra
- Diametro estimado
- Magnitude absoluta
- Aproximacoes conhecidas
- Indicadores de risco operacional

## CAD

Uso previsto:

- Dados de aproximacao com a Terra
- Distancia minima
- Velocidade relativa
- Janela temporal de aproximacao
- Historico e previsao de encontros proximos

## Sentry

Uso previsto:

- Avaliacao de risco de impacto
- Probabilidade de impacto
- Datas potenciais de impacto
- Escalas de risco quando disponiveis

Status atual:

- Cliente inicial em `@ymir/nasa-clients`.
- Uso do summary mode da API oficial Sentry.
- Enriquecimento conservador de `RiskAssessment` na Scene API quando ha correspondencia de designacao.

## Futuro: Scout

Uso previsto:

- Deteccoes recentes
- Objetos em confirmacao
- Radar quase em tempo real para novos candidatos

## Cuidados

- Preservar respostas brutas antes da normalizacao
- Registrar origem de cada campo agregado
- Tratar limites de taxa e falhas parciais
- Evitar assumir equivalencia entre identificadores sem regra documentada
