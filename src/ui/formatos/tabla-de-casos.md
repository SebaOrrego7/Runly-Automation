---
nombre: Tabla de casos de prueba
descripcion: Tabla (en PDF, Word o CSV) con una fila por caso o por paso y columnas como ID, nombre, pasos y resultado esperado.
---

## Cómo reconocerlo
Hay una tabla con encabezados parecidos a ID / Caso / Pasos / Resultado esperado. Puede repetir el ID en varias filas (una por paso).

## Cómo extraer
- Cada ID distinto es un caso. Si la tabla trae un número de paso por fila, junta las filas del mismo ID.
- `pasos`: un paso por línea, numerado ("1. ...").
- `esperado`: el resultado esperado; si hay uno por paso, también numerado.
- `datos`: usuario, valores o archivos de entrada, si la tabla los trae.
