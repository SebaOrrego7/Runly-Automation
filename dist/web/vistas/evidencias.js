import { api, esc, fechaCorta, rutaArchivo } from '../api.js';
import { icono } from '../iconos.js';

export async function vistaEvidencias(contenedor) {
  const datos = await api('GET', '/api/evidencias');
  const porCarpeta = new Map();
  for (const pdf of datos.pdfs) porCarpeta.set(pdf.carpeta, [...(porCarpeta.get(pdf.carpeta) ?? []), pdf]);
  const reportes = [
    datos.allure ? `<a class="boton" href="/target/Reporte-Allure.html" target="_blank">${icono('external-link')}Reporte Allure</a>` : '',
    datos.playwright ? `<a class="boton" href="/target/otros/playwright-report/index.html" target="_blank">${icono('external-link')}Reporte de Playwright</a>` : '',
  ].join('');
  const grupos = [...porCarpeta.entries()].map(([carpeta, pdfs]) => `<section class="tarjeta"><h2>${esc(carpeta)}</h2>
      <ul class="lista-simple">${pdfs.map((pdf) => `<li><a href="${rutaArchivo(pdf.ruta)}" target="_blank">${icono('file-text')}${esc(pdf.nombre)}</a><span class="texto-suave">${fechaCorta(pdf.fecha)}</span></li>`).join('')}</ul>
    </section>`).join('');
  const trazas = datos.trazas.length
    ? `<section class="tarjeta"><h2>Trazas de escenarios fallidos</h2>
        <p class="texto-suave">Se abren con <code>npx playwright show-trace "ruta"</code> o arrastrando el archivo a trace.playwright.dev.</p>
        <ul class="lista-simple">${datos.trazas.map((traza) => `<li><a href="${rutaArchivo(traza.ruta)}" download>${icono('folder-open')}${esc(traza.escenario)}</a><span class="texto-suave">${fechaCorta(traza.fecha)}</span></li>`).join('')}</ul></section>`
    : '';
  contenedor.innerHTML = `<header class="cabecera-vista"><div><h1>Evidencias</h1>
      <p class="texto-suave">Los PDF de cada escenario y de cada feature, y los reportes de la última ejecución.</p></div>
      <div class="barra">${reportes}</div></header>
    ${grupos || '<div class="tarjeta vacio">Todavía no hay evidencias. Ejecuta un caso desde Casos y aparecerán aquí.</div>'}
    ${trazas}`;
  return null;
}
