# Verificación de la Fase 4

Salidas reales de los comandos ejecutados el 2026-12-09.

## Fallo y recuperación del worker

Comando: `node tools/verificar_worker_fallo.mjs`

```text
PASS | intento 1 rechazado: fallo simulado al arrancar el worker
PASS | intento 2 rechazado: fallo simulado al arrancar el worker
Estado del pool tras los fallos: {"cerrado":false,"tamanio":2,"pendientes":0,"ocupados":0,"activos":0}
PASS | no quedaron tareas colgadas
PASS | no hubo bucle de recreación (workers activos: 0)
PASS | el servidor sigue vivo tras los fallos: 200 {"estado":"ok","servicio":"biblioteca-digital"}
```

## Importación de 5 000 filas y reportes

Comando: `node tools/verificar_fase4.mjs`

```text
PASS | reporte resumen | libros: 30
PASS | reporte vencidos | total: 1
PASS | usuario normal recibe 403 en reportes
PASS | importación pequeña | insertados: 2 | inválidas: 1
PASS | usuario normal recibe 403 al importar
PASS | importación de 5000 filas | insertados: 5000 | lotes: 50 | 631 ms
PASS | libros con prefijo de prueba en base: 5002
PASS | resumen final | libros activos: 5032
```

