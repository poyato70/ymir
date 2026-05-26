# Orbital Spec

Etapa 4 introduz propagacao orbital two-body heliocentrica para NEOs.

## Escopo

- Usar elementos osculadores obtidos pelo SBDB da JPL/SSD.
- Propagar orbitas keplerianas em torno do Sol.
- Gerar ephemerides discretizadas para renderizacao e inspecao cientifica.
- Medir discrepancias de forma deterministica quando houver pontos de referencia.

Fora do escopo:

- Horizons completo.
- N-body.
- relatividade.
- perturbacoes planetarias.

## Elementos

O Ymir normaliza os seguintes elementos:

- semi-major axis `a`, em AU
- eccentricity `e`
- inclination `i`, em graus
- longitude of ascending node `om`, em graus
- argument of perihelion `w`, em graus
- mean anomaly `ma`, em graus
- epoch, em Julian day
- orbital period `per`, em dias quando disponivel
- mean motion `n`, em graus/dia quando disponivel

## Propagacao

A engine resolve a equacao de Kepler:

```text
M = E - e sin(E)
```

Depois converte eccentric anomaly para true anomaly e aplica rotacoes orbitais para coordenadas heliocentricas.

## Unidades

- Coordenadas: AU
- Tempo: ISO datetime na API; Julian day internamente
- Angulos: graus no dominio, radianos dentro da engine
