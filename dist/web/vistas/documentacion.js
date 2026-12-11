import { api, avisar, conCarga, esc, rutaArchivo } from '../api.js';
import { icono, pintarIconos } from '../iconos.js';
import { crearOficina } from '../oficina.js';
import { esExistente, proyecto } from '../proyecto.js';

const SALIDAS = [
  ['pdf', 'PDF', 'file-text', 'Para enviar o firmar'],
  ['word', 'Word', 'file-text', 'Para completar a mano'],
  ['excel', 'Excel', 'file-spreadsheet', 'Resumen de resultados'],
  ['html', 'HTML', 'external-link', 'Reporte Allure 2 de la última ejecución'],
];
const ELEGIDO = 'runly-formato-documento';

export async function vistaDocumentacion(contenedor, requerimiento) {
  if (!requerimiento) {
    contenedor.innerHTML = `<div class="documentacion"><h1>Documentación</h1><p class="texto-suave">Sube un plan de pruebas y automatiza un caso para generar documentos.</p><a class="boton boton-primario boton-grande" href="#/">Subir un plan</a></div>`;
    return null;
  }
  const ruta = `/api/documentacion/${encodeURIComponent(requerimiento)}`;
  const datos = await api('GET', ruta);
  let formato = datos.formato;
  let propio = Boolean(formato) && localStorage.getItem(ELEGIDO) === 'propio';
  const contar = (estado) => datos.casos.filter((caso) => caso.resultado === estado).length;
  const conReporte = datos.casos.filter((caso) => caso.pdfs.length || caso.reporte);

  contenedor.innerHTML = `<div class="documentacion">
    <header class="doc-cabecera">
      <a class="boton-icono boton-control" href="#/req/${encodeURIComponent(requerimiento)}" aria-label="Volver" title="Volver">${icono('arrow-left')}</a>
      <div><h1>Documentación</h1><p class="texto-suave">${esc(datos.titulo || requerimiento)}</p></div>
      <p class="doc-cifras"><span class="ok">Aprobados: ${contar('Aprobado')}</span><span class="falla">Fallidos: ${contar('Falló')}</span><span>Sin ejecutar: ${contar('Sin ejecutar')}</span></p>
    </header>
    <section class="doc-oficina" aria-label="Runly trabajando"><div class="equipo" id="oficina-doc"></div></section>
    <section aria-labelledby="titulo-formato">
      <h2 id="titulo-formato">Con qué formato</h2>
      <div class="doc-formatos" id="doc-formatos"></div>
      <input type="file" id="ejemplo-formato" accept=".docx,.pdf,.html,.htm,.md,.txt,.xlsx" hidden>
    </section>
    <section aria-labelledby="titulo-descarga">
      <h2 id="titulo-descarga">Descargar</h2>
      <div class="doc-salidas">${SALIDAS.map(([salida, nombre, dibujo, ayuda]) => `<button class="doc-salida" type="button" data-salida="${salida}">${icono(dibujo)}<strong>${nombre}</strong><small>${ayuda}</small></button>`).join('')}</div>
      <p class="texto-suave doc-nota" id="nota-excel" hidden>El Excel usa siempre las columnas de Runly.</p>
    </section>
    <section aria-labelledby="titulo-reportes">
      <h2 id="titulo-reportes">Reportes de la ejecución</h2>
      <div class="doc-reportes">
        ${datos.allure ? `<a class="boton" href="${rutaArchivo(datos.allure)}" target="_blank" rel="noopener">${icono('external-link')}Ver Allure</a>` : ''}
        ${esExistente() ? '' : `<a class="boton" href="#/evidencias">${icono('images')}Evidencias por ejecución</a>`}
        ${!datos.allure && !conReporte.length ? '<p class="texto-suave">Aparecen cuando ejecutes un caso.</p>' : ''}
      </div>
      ${conReporte.length ? `<ul class="doc-casos">${conReporte.map((caso) => `<li><code>${esc(caso.id)}</code><span>${esc(caso.nombre)}</span>
        ${caso.pdfs.map((pdf) => `<a href="${rutaArchivo(pdf)}" target="_blank" rel="noopener">PDF</a>`).join('')}
        ${caso.reporte ? `<a href="${rutaArchivo(caso.reporte)}" target="_blank" rel="noopener">Reporte</a>` : ''}</li>`).join('')}</ul>` : ''}
    </section>
  </div>`;

  const oficina = crearOficina(contenedor.querySelector('#oficina-doc'), { clave: `runly-monedas:${proyecto()?.nombre ?? ''}`, alTocar: () => null });
  oficina.mover('leyendo', conReporte.length ? 'Tus documentos están listos para bajar.' : 'Ejecuta un caso y aquí armo tus documentos.', `[Documentos] ${requerimiento}`);

  const pintarFormatos = () => {
    contenedor.querySelector('#doc-formatos').innerHTML = `
      <button class="doc-formato" type="button" data-formato="runly" aria-pressed="${!propio}"><strong>Formato Runly</strong><small>Resumen, pasos y capturas de cada caso</small></button>
      <button class="doc-formato" type="button" data-formato="propio" aria-pressed="${propio}"><strong>Mi formato</strong><small>${formato ? esc(formato.nombre) : 'Sube una evidencia de ejemplo y Claude la copia'}</small></button>
      ${formato ? `<span class="doc-acciones"><button class="boton" type="button" data-subir>${icono('upload')}Cambiar</button><button class="boton boton-fantasma" type="button" data-quitar>Quitar</button></span>` : ''}`;
    contenedor.querySelector('#nota-excel').hidden = !propio;
    pintarIconos(contenedor.querySelector('#doc-formatos'));
  };
  pintarFormatos();

  const archivo = contenedor.querySelector('#ejemplo-formato');
  archivo.addEventListener('change', async () => {
    const elegido = archivo.files[0];
    archivo.value = '';
    if (!elegido) return;
    const tarjeta = contenedor.querySelector('[data-formato="propio"]');
    tarjeta.disabled = true;
    tarjeta.querySelector('small').textContent = 'Claude está leyendo tu ejemplo… puede tardar un minuto';
    try {
      const respuesta = await fetch('/api/formato-evidencia', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-nombre-archivo': encodeURIComponent(elegido.name) }, body: elegido });
      const cuerpo = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) throw new Error(cuerpo.error ?? `Error ${respuesta.status}`);
      formato = cuerpo.formato;
      propio = true;
      localStorage.setItem(ELEGIDO, 'propio');
      avisar('Formato guardado en tu computador', 'ok');
    } catch (error) {
      avisar(error.message, 'falla');
    }
    pintarFormatos();
  });

  contenedor.addEventListener('click', async (evento) => {
    const tarjeta = evento.target.closest('[data-formato]');
    const salida = evento.target.closest('[data-salida]');
    if (evento.target.closest('[data-subir]') || (tarjeta?.dataset.formato === 'propio' && !formato)) {
      archivo.click();
      return;
    }
    if (evento.target.closest('[data-quitar]')) {
      await api('DELETE', '/api/formato-evidencia');
      formato = null;
      propio = false;
      pintarFormatos();
      return;
    }
    if (tarjeta) {
      propio = tarjeta.dataset.formato === 'propio';
      localStorage.setItem(ELEGIDO, tarjeta.dataset.formato);
      pintarFormatos();
    }
    if (salida) {
      oficina.mover('escribiendo', `Armando tu ${salida.dataset.salida.toUpperCase()}…`, `[Armando] ${requerimiento}`);
      await conCarga(salida, 'Armando…', async () => {
        try {
          const { ruta: documento } = await api('POST', ruta, { salida: salida.dataset.salida, propio });
          const enlace = document.createElement('a');
          enlace.href = rutaArchivo(documento);
          enlace.download = documento.endsWith('Reporte-Allure.html') ? `${requerimiento}-reporte-allure.html` : documento.split('/').pop();
          enlace.click();
          avisar(`Descargado. También quedó en ${documento}`, 'ok');
          oficina.mover('listo', '¡Listo! Ya lo descargaste.', `[Listo] ${requerimiento}`);
        } catch (error) {
          avisar(error.message, 'falla');
          oficina.mover('esperando', 'No pude armarlo. Revisa el aviso.', `[Error] ${requerimiento}`);
        }
      });
      pintarIconos(salida);
    }
  });
  return () => oficina.destruir();
}
