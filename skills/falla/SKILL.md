---
name: falla
description: Averigua por qué falló una prueba.
---

# Revisar una falla

Primero encontrar la causa con evidencia; proponer el cambio después.

## Dónde mirar

1. La salida de `npm test` y el reporte HTML de Playwright (`target/otros/playwright-report/`, se abre
   con `npm run reporte-playwright`): por cada escenario, el paso que falló, el error y la captura.
   Es la fuente más completa.
2. `target/evidencias-pdf/<feature>/`: captura y URL del momento de la falla.
3. `target/Reporte-Allure.html`: pasos y capturas.
4. `target/trazas/<escenario>/`: `trace.zip` (cada acción, la página y la red), `test-failed-1.png` y
   `error-context.md` (la estructura de la página al fallar: leerlo antes que la traza). El usuario abre
   la traza con `npx playwright show-trace "<archivo>"`.

Comprobar la fecha de los archivos: los PDF de ejecuciones anteriores no se borran. Si el navegador no se abre, el escenario no genera PDF y queda a la vista
el antiguo.

## Clasificar

| Mensaje | Causa probable | Qué revisar |
|---|---|---|
| `ERR_NAME_NOT_RESOLVED`, `ERR_CONNECTION` | Sin acceso al ambiente | Red o VPN, `app.url`; no es un error del código |
| `La propiedad '...' no está definida` | Falta configuración | `src/resources/*.properties` o variable de entorno |
| `No se encuentra el elemento después de` | Localizador o pantalla distinta | Captura; confirmar el localizador en el sistema |
| `AssertionError` | La verificación no se cumplió | Captura: error del sistema o expectativa desactualizada |
| `Tiempo agotado esperando` | Opción o estado que no llega | Datos del ambiente y esperas |
| `Missing step definitions` (bddgen) | Pasos sin definir | `src/steps/`; el texto del paso debe coincidir |
| `Multiple step definitions` | Paso repetido | Dejar una sola definición en `src/steps/` |
| `403` en la captura | Navegador sin ventana bloqueado | Ejecutar sin `--headless` |

## Responder

Informar escenario, paso, mensaje, causa (separando lo comprobado de lo supuesto) y cambio propuesto.
No subir tiempos de espera ni quitar verificaciones para que el escenario pase.

## Datos de acceso

Antes de pedir un usuario, una clave u otro dato, búscalo en el Excel completo (todas las hojas y casos), en los documentos del requerimiento y en los nombres de claves configuradas. Pide solo lo que no esté. No muestres claves ni las escribas en el código.
