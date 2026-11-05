# Avatares con volumen y detalle

- Feature: `avatar-realism`; locator: `odd/tasks/avatar-realism.md`.
- Objetivo y autorización: el usuario solicita mejorar los avatares planos y poco elaborados. Rediseñar a Elliot y Papá con iluminación, materiales y detalles de traje, conservando su identidad e interacciones.
- Problema: geometría plana, rellenos uniformes y escaso detalle en los SVG actuales.
- Alcance: `public/assets/elliot.svg`, `public/assets/papa.svg`, documentación visual y solo ajustes de compatibilidad necesarios.
- Restricciones: SVG nativo, sin dependencias nuevas, mismos hooks de emociones/parpadeo/sueño y tamaños responsivos; trabajo local, sin publicación ni acceso remoto.
- TDD: off; fuente: configuración registrada en `odd/tasks/elliot-watch-v2.md`. Verificación ordinaria: `npm test && npm run typecheck && npm run lint && npm run build`.
- Engram: pendiente; herramientas MCP/CLI de memoria no disponibles. Topic previsto: `odd/avatar-realism/tasks`; espejo completo pendiente.
- RDD: CLI `gentle-ai` no disponible; no se ha cambiado la preferencia ni se presume aprobación. Evaluación y preflight pendientes/no disponibles.
- Entrega: `ask-on-risk`; estrategia de cadena elegida explícitamente por el usuario: `feature-branch-chain`. Previsión revisada ~450–500 líneas de autor para una unidad visual coherente (se incluyen los SVG antiguos eliminados); sin PR ni push. Slice local: T1 en `feat/avatar-realism`; un futuro PR partirá de esta rama de funcionalidad.

## Tareas

- [x] T1 — Rediseñar ambos astronautas con casco esférico, reflejos de cristal, traje sombreado, costuras, articulaciones y paneles detallados; actualizar guía visual.
  - Ruta: delegated direct. Evidencia: exploración requiere SVGs, integración, CSS y tests (4+ archivos); escritura de dos SVGs no triviales.
  - Aceptación: ambos personajes claramente más volumétricos y elaborados; expresiones, sueño, parpadeo y movimiento reducido conservados; sin referencias SVG rotas ni colisiones entre personajes.
  - Checks: suite, tipos, lint, build y revisión visual local de ambos personajes y estados.
  - Rollback: los dos SVGs, reglas de trazo/sueño/espaciado en CSS y la guía visual; no altera horarios ni reloj.
  - Checks observados: `npm test` PASS (53/53, 6 archivos); `npm run typecheck`, `npm run lint`, `npm run build` y `git diff --check` PASS.
  - Navegador: `node /tmp/check-elliot-avatars.mjs` PASS en Chromium aislado: 2 personajes × 6 emociones × despierto/dormido; 10 IDs únicos, ninguna referencia rota; movimiento reducido respetado. Capturas escritorio 1440×1100 y móvil 390×844 revisadas, incluidas botas completas y ojos cerrados durante sorpresa dormida. Script y capturas de QA temporales en `/tmp`.
  - Entorno: primer arranque de Vite y Chromium bloqueado por sandbox; reintento autorizado fuera de sandbox PASS. Plugin Browser no pudo arrancar por módulo ausente; se usó Chromium temporal local. Sin bloqueos funcionales pendientes.
  - Evidencia/commit: `2e242ae5f2f8a29f7e72c92cfbfd5ac6f52099af` — `feat(avatars): add dimensional lighting and detailed astronaut suits`.
  - RDD posterior al commit: `gentle-ai review assess --cwd /home/posesco/Projects/ElliotWatch --agent codex --base-ref 727f1af --committed-only --json` no disponible (exit 127, command not found). Tier desconocido, sin aprobación ni descenso de riesgo; preflight STATUS no ejecutable sin CLI/next transition.

## Progreso

- Exploración completada: arte vectorial plano identificado; se conserva SVG para mantener nitidez y animaciones.
- Resultado: T1 completada y verificada; separación inferior ajustada a 6px para mostrar las botas de Papá completas.
- Recuento observado del commit T1: 331 líneas de autor (223 adiciones + 108 eliminaciones), incluyendo documento ODD; 301 en arte/CSS/guía. La previsión de 450–500 fue conservadora. Se conserva la estrategia de cadena aceptada por el usuario. Slice T1: commit `2e242ae`, base `727f1af`.
- Siguiente paso: revisar el resultado local; publicación queda a decisión del usuario. Engram y evaluación nativa RDD siguen no disponibles. No hay comprobaciones funcionales pendientes.
