---
nombre: Lista de pasos por caso
descripcion: Documento de texto libre con títulos de caso y listas numeradas de pasos, con el resultado esperado al final de cada caso.
---

## Cómo reconocerlo
Hay títulos o encabezados de caso (por ejemplo "CP01 - Login válido") seguidos de listas numeradas o con viñetas, y una línea "Resultado esperado".

## Cómo extraer
- Cada título de caso abre un caso nuevo. `id` es el código del título; si no hay, usa CP001, CP002...
- `pasos`: la lista, numerada, una línea por paso.
- `esperado`: el texto que sigue a "Resultado esperado" (o equivalente).
