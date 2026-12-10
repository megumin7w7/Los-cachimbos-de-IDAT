# Reglas permanentes para los agentes (biblioteca digital)

1. Ejecuta SOLO la fase indicada y detente. Al terminar: pruebas, `git commit` y una línea en `docs/CHECKPOINT.md` (fase, qué se hizo, qué falló).
2. Nunca crees, muestres ni subas secretos. `.env` va en `.gitignore`; `.env.example` solo con nombres.
3. No inventes: si un dato, una versión o una API no está en el plan, consulta la documentación oficial o márcala [NO VERIFICADO].
4. Todo comando con tiempo máximo (120 s). Un servidor se inicia con `Start-Process`, se guarda el PID y se detiene al terminar.
5. Nada destructivo (borrar carpetas, DROP, resetear una BD remota) sin confirmación del usuario.
6. Cada fase se cierra con su criterio de aceptación comprobado con la salida real de un comando, no con afirmaciones.
7. Cambios mínimos, solo lo que pide la fase. Código y comentarios en español.
8. Si el mismo problema falla dos veces, detente y reporta.
9. SQL siempre parametrizado; nunca concatenar texto del usuario.
10. Nadie edita `gates/` ni `tests/aceptacion/` salvo @qa y al inicio de la fase.
11. Ninguna fase se declara terminada sin un `REPORTE.md` con todos los chequeos en PASS.
