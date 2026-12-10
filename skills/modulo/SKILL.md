---
name: modulo
description: Crea las pruebas de un módulo o pantalla nueva.
---

# Nuevo módulo

## Antes de escribir

- Pedir lo que falte: nombre del módulo, pasos del escenario y resultado esperado.
- Obtener los localizadores del sistema real (Playwright MCP o HTML entregado por el usuario).
  Si no hay acceso, avisar que quedan sin confirmar; no presentarlos como verificados.
- Revisar los pasos existentes en `src/steps/` y reutilizarlos: un texto repetido es un paso ambiguo.

## Archivos, en orden

Ejemplo con el módulo `pedidos` del requerimiento `R2000`. Features, páginas y pasos van en la
carpeta del requerimiento. Si un paso o una página ya existe en otro, reutilizarlo sin copiarlo.

`src/features/R2000/pedidos/pedidos.feature`

```gherkin
Feature: pedidos

  Bandeja de pedidos.

  Background:
    Given Ingreso al portal
    And   Inicio sesión con usuario válido
    And   Se ingresa al sistema

  #npm test -- --tags "@Pedidos"
  @Pedidos @R2000
  Scenario: Revisar la bandeja de pedidos

    Then  Se muestra la pantalla de bandeja de pedidos
```

`src/pages/R2000/pedidos/PedidosMensajes.ts`

```ts
export const MENSAJES_PEDIDOS = {
  bandejaPedidos: {
    paso: 'Validar pantalla de bandeja de pedidos',
    ok: 'Se muestra la pantalla Bandeja de pedidos.',
    falla: 'No se muestra la pantalla Bandeja de pedidos.',
  },
} as const;
```

`src/pages/R2000/pedidos/PedidosPage.ts`

```ts
import type { Locator, Page } from 'playwright';
import type { PdfReportManager } from '../../../evidencia/pdfReportManager';
import { BasePage } from '../../BasePage';
import { MENSAJES_PEDIDOS } from './PedidosMensajes';

export class PedidosPage extends BasePage {
  private readonly tituloBandejaPedidos: Locator;

  constructor(page: Page, pdfReport: PdfReportManager) {
    super(page, pdfReport);
    this.tituloBandejaPedidos = page.getByRole('heading', { name: 'Bandeja de pedidos' });
  }

  async validarBandejaPedidos(): Promise<void> {
    await this.validarVisible(MENSAJES_PEDIDOS.bandejaPedidos, this.tituloBandejaPedidos);
  }
}
```

`src/steps/R2000/pedidos/pedidos.steps.ts`

```ts
import { Then } from '../../../support/fixtures';

Then('Se muestra la pantalla de bandeja de pedidos', async ({ pedidosPage }) => {
  await pedidosPage.validarBandejaPedidos();
});
```

`src/support/fixtures.ts`: importar la página, agregarla a la interfaz `Paginas` y registrarla.
La evidencia y la apertura del sistema están en `src/support/motor.ts`, que es del motor: no se edita.

```ts
  pedidosPage: PedidosPage;
```

```ts
  pedidosPage: async ({ page, pdfReport }, use) => {
    await use(new PedidosPage(page, pdfReport));
  },
```

## Acciones sobre elementos

En la página, cada acción usa un método de `BasePage` con su texto en `Mensajes`:

```ts
await this.click(this.btnBuscar, MENSAJES_PEDIDOS.presionarBuscar.paso,
  MENSAJES_PEDIDOS.presionarBuscar.descripcion);
```

## Comprobar

1. `npm run tsc` sin errores.
2. `npm test -- --dry-run` sin "Missing step definitions" ni pasos repetidos.
3. `npm test -- --tags "@Pedidos"` si hay acceso al sistema; si no, decir que no se ejecutó.

## Datos de acceso

Antes de pedir un usuario, una clave u otro dato, búscalo en el Excel completo (todas las hojas y casos), en los documentos del requerimiento y en los nombres de claves configuradas. Pide solo lo que no esté. No muestres claves ni las escribas en el código.
