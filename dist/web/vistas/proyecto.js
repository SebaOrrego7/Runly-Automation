import { api, avisar, conCarga, esc } from '../api.js';
import { elegirCarpeta } from '../carpetas.js';
import { icono, pintarIconos } from '../iconos.js';
import { cargarProyecto, faltaConfigurar } from '../proyecto.js';

const marca = (visible) => visible ? `<span class="detectado">${icono('check')}detectado</span>` : '';

function tarjeta(valor, elegida, nombreIcono, titulo, texto) {
  return `<label class="eleccion">
    <input type="radio" name="clase" value="${valor}" ${elegida ? 'checked' : ''} class="oculto-visual">
    <span class="eleccion-icono">${icono(nombreIcono)}</span>
    <span class="eleccion-texto"><strong>${titulo}</strong><span class="texto-suave">${texto}</span></span>
    <span class="eleccion-marca">${icono('check')}</span>
  </label>`;
}

function opciones(nombre, valores, elegido) {
  return `<span class="opciones-fila">${valores.map(([valor, texto]) => `<label><input type="radio" name="${nombre}" value="${valor}" ${valor === elegido ? 'checked' : ''} class="oculto-visual"><span>${texto}</span></label>`).join('')}</span>`;
}

function fila(titulo, control, detectado = false, ayuda = '') {
  return `<div class="ficha-fila"><span class="ficha-nombre">${titulo}</span><div class="ficha-control">${control}${ayuda ? `<small class="ficha-ayuda">${ayuda}</small>` : ''}</div>${marca(detectado)}</div>`;
}

function grupo(titulo, texto, opcional = false) {
  return `<div class="ficha-grupo"><strong>${titulo}</strong>${opcional ? '<span class="pastilla-opcional">Opcional</span>' : ''}<span class="texto-suave">${texto}</span></div>`;
}

function cuestionario(datos) {
  const guardado = datos.guardado?.tipo === 'existente' ? datos.guardado : null;
  const valor = guardado ?? datos.detectado;
  const nuevo = !guardado;
  const siNo = [['si', 'Sí'], ['no', 'No']];
  return `<div class="ficha" data-seccion="playwright">
    ${grupo('Cómo es tu proyecto', 'Ya viene marcado. Cambia solo lo que esté mal.')}
    ${fila('Lenguaje', opciones('lenguaje', [['TypeScript', 'TypeScript'], ['JavaScript', 'JavaScript']], valor.lenguaje), nuevo)}
    ${fila('¿Usa Gherkin?', opciones('gherkin', siNo, valor.gherkin ? 'si' : 'no'), nuevo)}
    ${fila('¿Usa Page Object Model?', `${opciones('pom', siNo, valor.pom ? 'si' : 'no')}<input name="carpetaPaginas" value="${esc(valor.carpetaPaginas)}" placeholder="Carpeta de las páginas" aria-label="Carpeta de las páginas" autocomplete="off">`, nuevo && valor.pom)}
    ${grupo('Más detalles', 'Si no sabes alguno, déjalo vacío y continúa.', true)}
    ${fila('URL del sistema', `<input name="url" type="url" value="${esc(valor.url)}" placeholder="La puedes dejar vacía" aria-label="URL del sistema" autocomplete="off">`, nuevo && Boolean(valor.url), 'La dirección que pruebas. Si tu Excel la trae, te la ofrezco al subirlo.')}
    ${fila('Un caso de ejemplo', `<input name="ejemplo" list="lista-ejemplos" value="${esc(valor.ejemplo)}" placeholder="La puedes dejar vacía" aria-label="Caso de ejemplo" autocomplete="off"><datalist id="lista-ejemplos">${datos.ejemplos.map((ruta) => `<option value="${esc(ruta)}">`).join('')}</datalist>`, nuevo && Boolean(valor.ejemplo), 'Un archivo de prueba que te guste, para que Claude copie el estilo.')}
    ${fila('Carpeta de pruebas', `<input name="carpetaPruebas" value="${esc(valor.carpetaPruebas)}" placeholder="tests" aria-label="Carpeta de pruebas" autocomplete="off">`, nuevo && Boolean(datos.ejemplos.length), 'Vacía: uso <code>tests</code>.')}
    ${fila('Comando de pruebas', `<input name="comando" value="${esc(valor.comando)}" placeholder="npx playwright test" aria-label="Comando de pruebas" autocomplete="off" class="codigo">`, nuevo, 'Vacío: uso <code>npx playwright test</code>.')}
    <div class="ficha-comando"><span class="texto-suave">Así ejecutaré cada caso</span><code id="vista-comando"></code></div>
  </div>
  <div class="ficha ficha-nota" data-seccion="sin-playwright">
    ${icono('folder-plus')}
    <p>No encontré Playwright aquí. Crearé las pruebas en la carpeta <code>automatizacion</code>, sin tocar el resto del proyecto.</p>
  </div>`;
}

export async function vistaProyecto(contenedor) {
  const datos = await cargarProyecto();
  if (datos.guardado?.tipo === 'plantilla' && datos.instalado) {
    contenedor.innerHTML = `<section class="paso-centrado nuevo-plan" aria-labelledby="titulo-nuevo-plan"><h1 id="titulo-nuevo-plan">Nuevo plan</h1><p class="texto-suave">¿Dónde quieres trabajar?</p>
      <div class="dos-opciones">
        <a class="opcion-grande" href="#/?nuevo=1"><span class="opcion-icono">${icono('file-up')}</span><strong>Subir un Excel aquí</strong><span class="texto-suave">El plan se guarda en este proyecto.</span><code title="${esc(datos.ruta)}">${esc(datos.nombre)}</code></a>
        <button class="opcion-grande" type="button" id="otra-carpeta"><span class="opcion-icono">${icono('folder-open')}</span><strong>Cambiar de proyecto</strong><span class="texto-suave">Elige otra carpeta de tu equipo. Lo que tienes aquí no se borra.</span><span class="opcion-accion">Elegir carpeta…</span></button>
      </div></section>`;
    contenedor.querySelector('#otra-carpeta').addEventListener('click', async (evento) => {
      const boton = evento.currentTarget;
      const elegida = await elegirCarpeta(datos.ruta, { abrir: true });
      if (!elegida || elegida === datos.ruta) return;
      try {
        await conCarga(boton, 'Abriendo, puede tardar unos minutos…', async () => {
          location.href = (await api('POST', '/api/proyecto/carpeta', { ruta: elegida, abrir: true })).url;
        });
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
    pintarIconos(contenedor);
    return null;
  }
  const personal = !datos.guardado && datos.situacion === 'personal';
  const vacia = !datos.guardado && datos.situacion === 'nuevo';
  const sinNada = personal || vacia;
  const elegida = datos.guardado?.tipo === 'plantilla' || (!datos.guardado && ['nuevo', 'personal'].includes(datos.situacion)) ? 'nuevo' : 'existe';
  const puedeSerNuevo = datos.situacion === 'nuevo' || datos.guardado?.tipo === 'plantilla';
  contenedor.innerHTML = `<section class="paso-centrado proyecto" aria-labelledby="titulo-proyecto">
    <h1 id="titulo-proyecto">Antes del Excel, cuéntame de tu proyecto</h1>
    <p class="texto-suave">Estás en <code>${esc(datos.nombre)}</code>. Con esto Claude escribe como tú y gasta menos.</p>
    <form id="form-proyecto" class="form-proyecto" novalidate>
      <fieldset class="elecciones"><legend class="oculto-visual">¿Es un proyecto nuevo o uno que ya existe?</legend>
        ${tarjeta('nuevo', elegida === 'nuevo', 'plus', 'Es nuevo', 'Creo la estructura desde cero')}
        ${tarjeta('existe', elegida === 'existe', 'folder-open', 'Ya existe', 'Sigo tu estructura, sin reescribir nada')}
      </fieldset>
      <div class="herramientas" role="group" aria-label="Herramienta">
        <span class="herramienta activa">${icono('check')}Playwright</span>
        <span class="herramienta" aria-disabled="true">Cypress<small>pronto</small></span>
      </div>
      <div class="ficha ficha-nota carpeta-nueva" data-seccion="carpeta" hidden>${icono('folder-plus')}
        <p>¿Dónde guardo el proyecto?<code id="destino-proyecto"></code></p>
        <button class="boton" type="button" id="elegir-carpeta">${icono('folder-open')}Elegir carpeta…</button>
      </div>
      ${sinNada ? `<div class="ficha ficha-nota" data-seccion="existe">${icono('folder-open')}<p>${vacia ? 'Esta carpeta está vacía' : 'Esta es una carpeta personal'}. Para un proyecto que ya existe, abre la terminal dentro de su carpeta y escribe <code>/runly</code>.</p></div>` : datos.guardado?.tipo === 'subcarpeta' ? `<div class="ficha ficha-nota" data-seccion="existe">${icono('folder-open')}<p>Las pruebas de este proyecto están en la carpeta <code>automatizacion</code>.</p></div>` : `<div data-seccion="existe">${cuestionario(datos)}</div>`}
      <p class="error-proyecto" id="error-proyecto" role="alert" hidden></p>
      <div class="acciones-proyecto"><button class="boton boton-primario boton-grande" type="submit" id="continuar-proyecto"></button></div>
    </form>
  </section>`;
  const formulario = contenedor.querySelector('#form-proyecto');
  const boton = contenedor.querySelector('#continuar-proyecto');
  const error = contenedor.querySelector('#error-proyecto');
  let destino = puedeSerNuevo ? datos.ruta : '';
  const subcarpeta = () => datos.guardado?.tipo === 'subcarpeta' || (datos.situacion === 'sin-playwright' && datos.guardado?.tipo !== 'existente');

  function pintar() {
    const campos = new FormData(formulario);
    const nuevo = campos.get('clase') === 'nuevo';
    for (const seccion of formulario.querySelectorAll('[data-seccion="existe"]')) seccion.hidden = nuevo;
    for (const seccion of formulario.querySelectorAll('[data-seccion="playwright"]')) seccion.hidden = subcarpeta();
    for (const seccion of formulario.querySelectorAll('[data-seccion="sin-playwright"]')) seccion.hidden = !subcarpeta();
    const carpeta = formulario.querySelector('[name="carpetaPaginas"]');
    if (carpeta) carpeta.hidden = campos.get('pom') !== 'si';
    const vista = formulario.querySelector('#vista-comando');
    if (vista) {
      const comando = String(campos.get('comando') || 'npx playwright test').trim();
      vista.textContent = `${campos.get('gherkin') === 'si' ? 'npx bddgen && ' : ''}${comando}${comando.startsWith('npx ') ? '' : ' --'} --grep CP001`;
    }
    formulario.querySelector('[data-seccion="carpeta"]').hidden = !nuevo;
    formulario.querySelector('#destino-proyecto').textContent = destino || 'Todavía no eliges ninguna';
    error.hidden = true;
    boton.disabled = (sinNada && !nuevo) || (nuevo && !destino);
    boton.textContent = nuevo ? 'Crear el proyecto' : datos.guardado?.tipo === 'subcarpeta' ? 'Abrir automatizacion' : subcarpeta() ? 'Crear en automatizacion' : 'Continuar al Excel';
  }

  formulario.addEventListener('input', pintar);
  formulario.querySelector('#elegir-carpeta').addEventListener('click', async () => {
    const elegida = await elegirCarpeta(destino);
    if (!elegida) return;
    destino = elegida;
    pintar();
  });
  formulario.addEventListener('change', (evento) => {
    const campo = evento.target;
    const texto = campo.value.trim();
    if (campo.name === 'url' && texto && !/^https?:\/\//i.test(texto)) campo.value = `https://${texto}`;
  });
  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const campos = Object.fromEntries(new FormData(formulario));
    const nuevo = campos.clase === 'nuevo';
    const crea = nuevo || subcarpeta();
    error.hidden = true;
    try {
      await conCarga(boton, crea ? 'Preparando, puede tardar unos minutos…' : 'Guardando…', async () => {
        if (nuevo && destino !== datos.ruta) {
          const { url } = await api('POST', '/api/proyecto/carpeta', { ruta: destino });
          location.href = url;
          return;
        }
        if (nuevo) await api('POST', '/api/proyecto/nuevo', {});
        else if (subcarpeta()) {
          const { url } = await api('POST', '/api/proyecto/subcarpeta', {});
          location.href = url;
          return;
        } else await api('PUT', '/api/proyecto', { ...campos, gherkin: campos.gherkin === 'si', pom: campos.pom === 'si' });
        await cargarProyecto();
        if (!faltaConfigurar()) {
          avisar(nuevo ? 'Proyecto creado' : 'Guardado en runly.json', 'ok');
          location.hash = '#/?nuevo=1';
          dispatchEvent(new Event('proyecto'));
        }
      });
    } catch (fallo) {
      error.hidden = false;
      error.textContent = fallo.message;
    }
  });
  pintar();
  pintarIconos(contenedor);
  return null;
}
