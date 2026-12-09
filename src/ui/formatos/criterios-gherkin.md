---
nombre: Criterios de aceptación (Dado / Cuando / Entonces)
descripcion: Historias de usuario o requisitos con escenarios escritos como Dado/Cuando/Entonces (Given/When/Then).
---

## Cómo reconocerlo
El texto tiene bloques con "Dado", "Cuando", "Entonces" (o "Given", "When", "Then"), a veces bajo un título de escenario o criterio.

## Cómo extraer
- Cada escenario o criterio es un caso. `nombre` es su título.
- `id`: el del documento (CA-1, HU-3...). Si no trae, usa CP001, CP002...
- `pasos`: los Dado y Cuando, uno por línea, numerados.
- `esperado`: los Entonces, uno por línea, numerados.
