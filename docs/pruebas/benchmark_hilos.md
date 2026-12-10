# Benchmark de hilos — Fase 4

- **Fecha:** 2026-12-10
- **Node:** v22.20.0
- **Núcleos:** 12
- **Filas procesadas:** 5000
- **Tamaño del CSV:** 968.7 KB

El benchmark mide el parseo y la validación del CSV, que es la parte intensiva de CPU.
La inserción en PostgreSQL es común a ambos modos y se excluye para aislar el bloqueo del event loop.

| Modo | Duración total | Retraso máximo del event loop | Retraso medio | Filas válidas |
| --- | ---: | ---: | ---: | ---: |
| Hilo principal (síncrono) | 75.7 ms | 66.1 ms | 28 ms | 5000 |
| Worker thread | 85.5 ms | 9.8 ms | 5.8 ms | 5000 |

El worker reduce el retraso máximo del event loop en un **85.2 %**.

Con el hilo principal, el servidor no puede atender otras peticiones mientras procesa el CSV.
Con el worker, el event loop sigue libre y la API responde durante la importación.

> Medición generada por `tools/benchmark_hilos.js` con un latido de 10 ms basado en `perf_hooks.performance.now()`.
