import { api, avisar, conCarga, esc, rutaArchivo, spinner } from '../api.js';
import { resaltarGherkin } from '../gherkin.js';
import { abrirEditor } from '../editorCodigo.js';
import { icono, pintarIconos } from '../iconos.js';
import { esExistente, proyecto } from '../proyecto.js';
import { activarAprender, codigoConNotas, panelAprender } from '../aprender.js';
import { cifraDeTokens, dolares, gastoDeLaCorrida } from '../consumo.js';
import { abrirControl } from '../controlNavegador.js';
import { activarDivisores } from '../divisores.js';
import { crearOficina } from '../oficina.js';
import { abrirPasosVistos } from '../pasosVistos.js';
import { escuchar } from '../vivo.js';
import { partirPregunta } from '../pregunta.js';
import { confirmar } from '../confirmar.js';
import { borrarAMedias, botonBorrar, buscarAMedias } from '../aMedias.js';
import { crearPlan } from './existente.js';

const ETIQUETAS = {
  pendiente: 'En espera',
  escribiendo: 'Escribiendo',
  ejecutando: 'Probando',
  corrigiendo: 'Corrigiendo',
  esperando: 'Te preguntó',
  listo: 'Listo',
  fallo: 'Falló',
  detenido: 'Detenido',
};
const EN_CURSO = ['escribiendo', 'ejecutando', 'corrigiendo'];
const MODELOS = { haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus' };
const AGENTES = [
  { id: 'feature', nombre: 'Feature', icono: 'notebook-text' },
  { id: 'steps', nombre: 'Steps', icono: 'footprints' },
  { id: 'page', nombre: 'Page', icono: 'app-window' },
];
const PALABRAS_TS = /^(import|export|from|const|let|var|async|await|return|class|extends|new|this|function|if|else|for|of|in|type|interface|readonly|private|public|static|true|false|null|undefined)$/;
const TOKENS_TS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;
const MIRANDO = /pantalla|sistema/i;
const PALABRA_CLAVE = /^(given|when|then|and|but|dado|dada|dados|dadas|cuando|entonces|y|e|pero|\*)\s+/i;


function resaltarTs(texto) {
  let salida = '';
  let ultimo = 0;
  for (const encontrado of texto.matchAll(TOKENS_TS)) {
    salida += esc(texto.slice(ultimo, encontrado.index));
    const [completo, comentario, cadena, numero, palabra] = encontrado;
    const clase = comentario ? 'gh-comentario' : cadena ? 'gh-texto' : numero ? 'gh-param' : palabra && PALABRAS_TS.test(palabra) ? 'gh-seccion' : palabra && /^[A-Z]/.test(palabra) ? 'gh-paso' : '';
    salida += clase ? `<span class="${clase}">${esc(completo)}</span>` : esc(completo);
    ultimo = encontrado.index + completo.length;
  }
  return salida + esc(texto.slice(ultimo));
}

function resaltar(ruta, texto, escribiendo = false) {
  const lineas = texto.split('\n');
  const html = ruta.endsWith('.feature') ? resaltarGherkin(texto).split('\n') : lineas.map(resaltarTs);
  return codigoConNotas(lineas, html, ruta, escribiendo);
}

const FASES = ['Leer el caso', 'Recorrer el sistema', 'Escribir la prueba', 'Ejecutarla'];

function capaDe(ruta) {
  if (ruta.endsWith('.feature') || /\.(spec|test|e2e)\.[cm]?[jt]sx?$/.test(ruta)) return 'feature';
  if (/(^|\/)steps\/|\.steps\./.test(ruta)) return 'steps';
  return 'page';
}

const esSecundario = (ruta) => /(^|\/)support\/|Mensajes\.[cm]?[jt]s$/.test(ruta);

function marca(estado) {
  if (estado === 'listo') return icono('circle-check', 'ok');
  if (estado === 'fallo') return icono('circle-x', 'falla');
  if (estado === 'esperando') return icono('circle-help', 'duda');
  if (estado === 'pendiente' || estado === 'detenido') return icono('circle-dashed');
  return '<span class="punto-trabajo" aria-hidden="true"></span>';
}

function gasto(automatizacion) {
  return `${icono('coins')}<span>Esta corrida: ≈ ${dolares(automatizacion.costo ?? 0)}</span><span class="separador">·</span><span>${cifraDeTokens(automatizacion.tokens ?? 0)} tokens</span>`;
}

function resumenCorrida(automatizacion) {
  const { grande, de, ancho, tokens, detalle } = gastoDeLaCorrida(automatizacion);
  return `<span class="corrida-titulo">${icono('coins')}Gastado en ${automatizacion.enCurso ? 'esta' : 'la última'} corrida</span>
    <span class="corrida-cuanto"><strong class="corrida-cifra">${grande}</strong>${de ? `<span>${de}</span>` : ''}</span>
    ${ancho === null ? '' : `<span class="barra-corrida" role="meter" aria-label="Gastado en la corrida" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(ancho)}"><i style="inline-size:${ancho ? Math.max(2, ancho) : 0}%"></i></span>`}
    <span class="corrida-detalle">${tokens}${detalle ? `<span class="corrida-extra"> · ${detalle}</span>` : ''}</span>`;
}

function barraDeCuota(nombre, [clave, { usado, reinicia }], parte) {
  const vigente = !reinicia || reinicia * 1000 > Date.now();
  const total = vigente ? Math.round(usado * 100) : 0;
  const cuando = vigente && reinicia ? new Date(reinicia * 1000).toLocaleString('es-CL', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const nivel = total >= 80 ? 'alto' : total >= 50 ? 'medio' : 'bajo';
  const propio = vigente ? Math.min(total, Math.round(parte?.[clave] ?? 0)) : 0;
  return `<div class="cuota-fila ${nivel}">
    <span class="cuota-nombre">${nombre}: usado ${total} %</span><strong>Te queda ${100 - total} %</strong>
    <span class="cuota-barra" role="meter" aria-label="${nombre}, usado en toda tu cuenta" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${total}"><i style="inline-size:${total}%"></i>${propio ? `<b style="inset-inline-start:${total - propio}%;inline-size:${propio}%"></b>` : ''}</span>
    <small>Toda tu cuenta${cuando ? ` · Se renueva ${cuando}` : ''}</small>
  </div>`;
}

const TOPE_MENSUAL = 'runly-tope-mensual';

function barraDeDolares({ costo, gastoMes }) {
  const usado = gastoMes ?? 0;
  const tope = Number(localStorage.getItem(TOPE_MENSUAL)) || 0;
  const total = tope ? Math.min(100, Math.round((usado / tope) * 100)) : 0;
  const corrida = tope ? Math.min(total, Math.round(((costo ?? 0) / tope) * 100)) : 0;
  const nivel = total >= 80 ? 'alto' : total >= 50 ? 'medio' : 'bajo';
  return `<div class="cuota-fila ${nivel}">
    <span class="cuota-nombre">Mes en Runly: gastado ${dolares(usado)}</span><strong>${tope ? `Te quedan ${dolares(Math.max(0, tope - usado))}` : ''}</strong>
    ${tope ? `<span class="cuota-barra" role="meter" aria-label="Gasto del mes" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${total}"><i style="inline-size:${total}%"></i>${corrida ? `<b style="inset-inline-start:${total - corrida}%;inline-size:${corrida}%"></b>` : ''}</span>` : ''}
    <small class="topes" role="group" aria-label="Tu límite mensual">Límite:${[0, 20, 100].map((monto) => `<button type="button" data-tope-fijo="${monto}" aria-pressed="${monto === tope}">${monto ? `US$${monto}` : 'Sin límite'}</button>`).join('')}<label class="tope-mensual">US$ <input type="number" min="0" step="1" inputmode="decimal" data-tope aria-label="Otro límite" value="${tope || ''}"></label></small>
  </div>`;
}

function medidorDeCuota(automatizacion) {
  const { cuota, parte } = automatizacion;
  const ventanas = Object.entries(cuota ?? {});
  if (!ventanas.length) return automatizacion.costo > 0 ? barraDeDolares(automatizacion) : '';
  const actual = ventanas.find(([clave]) => clave === 'five_hour');
  const semana = ventanas.find(([clave]) => clave === 'seven_day');
  const mes = ventanas.find(([clave]) => /month|thirty|30/.test(clave));
  return [
    actual && barraDeCuota('Sesión actual', actual, parte),
    (semana || mes) && barraDeCuota(semana ? 'Semana' : 'Mes', semana ?? mes, parte),
  ].filter(Boolean).join('');
}

function tarjetaPregunta(caso) {
  const captura = caso.pregunta?.captura ? rutaArchivo(caso.pregunta.captura) : '';
  const pasos = caso.pregunta?.pasos?.length ?? 0;
  return `<form class="tarjeta pregunta-auto" data-caso="${esc(caso.id)}">
    <div class="pregunta-cabecera">${icono('circle-help')}<div><span class="caso-pregunta">${esc(caso.id)} · ${esc(caso.nombre)}</span><p>${esc(caso.pregunta?.texto ?? '')}</p></div></div>
    ${caso.pregunta?.detalle ? `<details class="pasos-excel"><summary>Ver detalle</summary><p>${esc(caso.pregunta.detalle)}</p></details>` : ''}
    ${caso.pregunta?.pasosExcel ? `<details class="pasos-excel"><summary>Pasos del Excel</summary><ol>${pasosDelExcel(caso.pregunta.pasosExcel, `${caso.pregunta.texto} ${caso.pregunta.detalle ?? ''}`)}</ol></details>` : ''}
    ${captura ? `<button type="button" class="miniatura captura-pregunta" ${pasos ? `data-pasos="${esc(caso.id)}"` : `data-captura="${captura}" data-titulo="${esc(caso.id)}"`}><img src="${captura}" alt="Pantalla donde se detuvo ${esc(caso.id)}"></button>` : ''}
    ${pasos ? `<button type="button" class="boton boton-fantasma ver-pasos" data-pasos="${esc(caso.id)}">${icono('images')}Ver cómo llegó · ${pasos} pasos</button>` : ''}
    <div class="fila-respuesta">
      <input name="texto" autocomplete="off" placeholder="Ej.: ahora se llama Crear" aria-label="Respuesta para ${esc(caso.id)}">
      <button class="boton boton-primario" type="submit">${icono('send')}Responder</button>
      <button class="boton boton-fantasma" type="button" data-omitir="${esc(caso.id)}">Omitir</button>
    </div>
  </form>`;
}

function pasosDelExcel(pasos, pregunta) {
  const citado = Number(/paso\s+(\d+)/i.exec(pregunta ?? '')?.[1]);
  return pasos.split('\n').filter((linea) => linea.trim()).map((linea, indice) => {
    const numero = Number(/^\s*(\d+)/.exec(linea)?.[1] ?? indice + 1);
    return `<li class="${numero === citado ? 'paso-citado' : ''}">${esc(linea.replace(/^\s*\d+[.)-]?\s*/, ''))}</li>`;
  }).join('');
}

function avisoDePausa(pausa) {
  const red = /VPN|conexi|responde|dirección|proxy/i.test(pausa);
  const falla = / falló: /.test(pausa);
  return `<div class="tarjeta pausa-auto" role="alert">
    <span class="icono-pausa">${icono(red ? 'wifi-off' : falla ? 'circle-x' : 'pause')}</span>
    <p>${esc(pausa)}</p>
    <div class="acciones">
      ${falla ? `<button class="boton boton-fantasma" type="button" data-pausa="false" data-al-fallar="seguir" title="Si otro caso falla, sigo sin preguntarte">Seguir sin pausar</button>` : ''}
      <button class="boton boton-primario" type="button" data-pausa="false">${icono('play')}Seguir</button>
    </div>
  </div>`;
}

function resumen(automatizacion) {
  const listos = automatizacion.casos.filter((caso) => caso.estado === 'listo');
  const pendientes = automatizacion.casos.filter((caso) => caso.estado !== 'listo');
  const fallidos = automatizacion.casos.filter((caso) => caso.estado === 'fallo');
  const corregidos = listos.filter((caso) => caso.intentos > 1).length;
  const interrumpida = automatizacion.actividad === 'Se interrumpió';
  return `<div class="tarjeta resumen-auto">
    <div class="cifras-auto">
      <span class="ok">${icono('circle-check')}<strong>${listos.length}</strong>${listos.length === 1 ? 'listo' : 'listos'}</span>
      ${corregidos ? `<span>${icono('refresh-cw')}<strong>${corregidos}</strong>corregidos</span>` : ''}
      ${fallidos.length ? `<span class="falla">${icono('circle-x')}<strong>${fallidos.length}</strong>${fallidos.length === 1 ? 'falló' : 'fallaron'}</span>` : ''}
    </div>
    <div class="acciones">
      ${pendientes.length ? `<button class="boton" type="button" id="continuar-auto">${icono(interrumpida ? 'play' : 'refresh-cw')}${interrumpida ? 'Continuar' : 'Reintentar'}</button>` : ''}

    </div>
  </div>`;
}

function resumirPreguntas(automatizacion) {
  for (const caso of automatizacion?.casos ?? []) {
    if (caso.pregunta && !caso.pregunta.detalle) Object.assign(caso.pregunta, partirPregunta(caso.pregunta.texto));
  }
  return automatizacion;
}

export async function vistaAutomatizar(contenedor, requerimiento, parametros = new URLSearchParams()) {
  const plan = await crearPlan(requerimiento, parametros);
  let { automatizacion } = await api('GET', '/api/automatizacion');
  if (automatizacion && automatizacion.requerimiento !== requerimiento) automatizacion = null;
  resumirPreguntas(automatizacion);
  if (!automatizacion) automatizacion = { requerimiento, enCurso: false, casos: [], archivos: [], actividad: '' };

  contenedor.innerHTML = `<section class="automatizar" aria-labelledby="titulo-auto">
    <header class="tope-auto">
      <a class="boton-icono boton-control" href="#/" aria-label="Volver" title="Volver">${icono('arrow-left')}</a>
      <div class="avance-auto">
        <div class="cabecera-auto"><h1 id="titulo-auto"></h1><span class="contador" id="contador"></span></div>
        <div class="barra-auto" id="barra-auto" role="progressbar" aria-valuemin="0"><span></span></div>
      </div>
      <section class="consumo-auto" aria-label="Consumo">
        <div class="corrida-auto" id="gasto-auto" title="Costo que informa Claude Code, a precio de lista. Con plan Pro o Max no se cobra aparte: se descuenta de tu cuota. La mayoría de los tokens son relectura de caché, mucho más barata."></div>
        <div class="cuota-auto" id="cuota-auto"></div>
      </section>
    </header>
    <div class="zona-principal">
    <div class="zona-navegador">
      <div class="tarjeta mini-navegador" id="mini-navegador" data-estado="quieto">
        <div class="barra-mini">
          <span class="direccion-mini">${icono('globe')}<span id="paso-mini">Navegador</span></span>
          <span class="vivo-mini">En vivo</span>
          <button class="boton boton-navegador" type="button" data-usar-navegador title="Usa tú el navegador de Claude: inicia sesión o resuelve algo a mano">${icono('mouse-pointer-click')}Usar navegador</button>
        </div>
        <div class="vista-mini" data-titulo="Navegador" title="Clic para agrandar">
          <img id="imagen-mini" alt="" hidden>
          <div class="esqueleto-mini" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div class="cargando-mini" role="status">
            <ol class="fases-mini" id="fases-mini">${FASES.map((fase) => `<li><i></i>${fase}</li>`).join('')}</ol>
            <p class="texto-cargando"><span id="texto-cargando">Preparando el navegador…</span><time id="reloj-fase"></time></p>
          </div>
        </div>
      </div>
    </div>
    <div class="zona-codigo" aria-label="Lo que escribe Claude">
      <div class="tarjeta panel-codigo">
        <div class="pestanas-codigo" role="tablist">
          ${AGENTES.slice(0, 3).map((agente) => `<button type="button" role="tab" class="pestana-codigo" data-capa="${agente.id}" aria-selected="false">${icono(agente.icono)}${agente.nombre}</button>`).join('')}
          <span class="archivo-vivo" id="archivo-vivo"></span>
          <button type="button" class="boton boton-editar" id="editar-codigo" hidden>${icono('pencil')}Editar</button>
        </div>
        <div class="codigo-vivo" id="codigo-vivo"><div class="codigo-vacio" id="caso-en-espera">El código aparece aquí en cuanto Claude lo escriba.</div></div>
        ${panelAprender()}
      </div>
    </div>
    </div>
    <div class="lado-auto">
      <div id="pausa-auto"></div>
      <div id="preguntas-auto" class="preguntas-auto"></div>
      <div id="resumen-auto"></div>
      <div class="equipo" id="oficina-auto"></div>
      <div class="controles-auto" id="controles-auto">
        <form class="nota-auto" id="nota-auto">
          <input name="texto" autocomplete="off" placeholder="Dile algo a Claude…" aria-label="Indicación para Claude">
          <button class="boton-icono boton-control" type="submit" aria-label="Enviar" title="Enviar">${icono('send')}</button>
        </form>
        <button class="boton" type="button" id="pausar-auto">${icono('pause')}Pausar</button>
        <button class="boton boton-peligro" type="button" id="detener-auto">${icono('square')}Detener</button>
      </div>
      <ol class="cola-casos" id="cola-casos"></ol>
      <div class="tarjeta panel-archivos">
        <h2>${icono('folder-open')}En el repositorio</h2>
        <ul class="archivos-auto" id="archivos-auto"></ul>
      </div>
      <details class="tarjeta bitacora-auto" open><summary>Bitácora</summary><ol id="bitacora-auto"></ol></details>
    </div>
  </section>`;
  contenedor.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('[data-usar-navegador]');
    if (!boton) return;
    boton.disabled = true;
    try {
      await abrirControl();
    } catch (error) {
      avisar(error.message, 'falla');
    }
    boton.disabled = false;
  });
  const barra = contenedor.querySelector('#barra-auto');
  const codigo = contenedor.querySelector('#codigo-vivo');
  const nombreArchivo = contenedor.querySelector('#archivo-vivo');
  const navegador = contenedor.querySelector('#mini-navegador');
  const imagenMini = contenedor.querySelector('#imagen-mini');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const codigoPorCapa = new Map();
  let aprender = null;
  let capaVisible = '';
  let escritura = 0;
  let recienTocado = '';
  let ultimoEscritor = 'feature';
  let ultimaPantalla = automatizacion.pantalla?.imagen ?? '';
  const evidencias = [];
  let casoDeEvidencia = '';

  let transmitiendo = false;
  const vistaMini = contenedor.querySelector('.vista-mini');
  imagenMini.addEventListener('load', () => {
    const { naturalWidth: ancho, naturalHeight: alto } = imagenMini;
    if (ancho && alto) vistaMini.style.setProperty('--razon-mini', `${ancho} / ${alto}`);
  });
  function verImagen(fuente) {
    imagenMini.src = fuente;
    imagenMini.hidden = false;
    vistaMini.dataset.captura = fuente;
  }

  function transmitir(activa) {
    if (activa === transmitiendo) return;
    transmitiendo = activa;
    navegador.classList.toggle('en-vivo', activa);
    if (activa) verImagen('/api/vivo');
    else if (ultimaPantalla) verImagen(rutaArchivo(ultimaPantalla));
    else {
      imagenMini.removeAttribute('src');
      imagenMini.hidden = true;
      delete vistaMini.dataset.captura;
    }
  }

  function mostrarPantalla(ruta, titulo) {
    if (ruta && !transmitiendo) verImagen(rutaArchivo(ruta));
    if (titulo) contenedor.querySelector('#paso-mini').textContent = titulo;
  }
  if (ultimaPantalla) mostrarPantalla(ultimaPantalla, automatizacion.pantalla.titulo);
  const principalAlFinal = [...automatizacion.codigo ?? []].sort((a, b) => esSecundario(b.ruta) - esSecundario(a.ruta));
  for (const { ruta, texto } of principalAlFinal) {
    codigoPorCapa.set(capaDe(ruta), { ruta, texto });
    contenedor.querySelector(`.pestana-codigo[data-capa="${capaDe(ruta)}"]`).classList.add('con-codigo');
  }
  if (automatizacion.codigo?.length) {
    ultimoEscritor = capaDe(automatizacion.codigo.at(-1).ruta);
    elegirPestana(ultimoEscritor);
  }

  function pintarArchivos() {
    const lista = [...(automatizacion.archivos ?? [])].reverse();
    const destino = contenedor.querySelector('#archivos-auto');
    destino.innerHTML = lista.length
      ? lista.map((archivo) => {
        const partes = archivo.ruta.split('/');
        return `<li class="${archivo.ruta === recienTocado ? 'recien' : ''}">${icono(AGENTES.find((agente) => agente.id === capaDe(archivo.ruta)).icono)}<span class="ruta-archivo" title="${esc(archivo.ruta)}"><span>${esc(partes.slice(0, -1).join('/'))}/</span><strong>${esc(partes.at(-1))}</strong></span><span class="lineas">+${archivo.lineas}</span></li>`;
      }).join('')
      : '<li class="vacio-chico">Todavía nada</li>';
    pintarIconos(destino);
  }

  function elegirPestana(capa) {
    capaVisible = capa;
    for (const pestana of contenedor.querySelectorAll('.pestana-codigo')) pestana.setAttribute('aria-selected', String(pestana.dataset.capa === capa));
    const guardado = codigoPorCapa.get(capa);
    nombreArchivo.textContent = guardado?.ruta.split('/').at(-1) ?? '';
    contenedor.querySelector('#editar-codigo').hidden = !guardado;
    if (guardado) codigo.innerHTML = resaltar(guardado.ruta, guardado.texto);
    marcarPasos();
    aprender?.pintar();
  }

  function escribirCodigo(ruta, texto) {
    clearTimeout(escritura);
    const capa = capaDe(ruta);
    const ocupada = codigoPorCapa.get(capa)?.ruta;
    if (esSecundario(ruta) && ocupada && !esSecundario(ocupada)) {
      recienTocado = ruta;
      pintarArchivos();
      return;
    }
    ultimoEscritor = capa;
    recienTocado = ruta;
    codigoPorCapa.set(capa, { ruta, texto });
    contenedor.querySelector(`.pestana-codigo[data-capa="${capa}"]`).classList.add('con-codigo');
    elegirPestana(capa);
    pintarArchivos();
    pintarEquipo();
    if (reducido || !texto) return;
    let mostrado = 0;
    const salto = Math.max(3, Math.ceil(texto.length / 140));
    const avanzar = () => {
      if (capaVisible !== capa) return;
      mostrado = Math.min(texto.length, mostrado + salto);
      codigo.innerHTML = resaltar(ruta, texto.slice(0, mostrado), true);
      codigo.scrollTop = codigo.scrollHeight;
      if (mostrado < texto.length) escritura = setTimeout(avanzar, 18);
      else {
        codigo.innerHTML = resaltar(ruta, texto);
        marcarPasos();
      }
    };
    avanzar();
  }

  function limpiarPaso(texto) {
    return texto.trim().replace(PALABRA_CLAVE, '').replace(/\s+/g, ' ').toLowerCase();
  }

  function marcarPasos() {
    if (!plan) return;
    const lineas = [...codigo.querySelectorAll('.linea-codigo')];
    for (const linea of lineas) linea.classList.remove('paso-hecho', 'paso-ahora', 'paso-fallo');
    if (capaVisible !== 'feature') return;
    for (const paso of evidencias) {
      const buscado = limpiarPaso(paso.titulo);
      const linea = buscado && lineas.find((item) => limpiarPaso(item.querySelector('code')?.textContent ?? '') === buscado);
      linea?.classList.add(`paso-${paso.estado}`);
    }
  }

  function pintarEvidencia() {
    const destino = contenedor.querySelector('#evidencia-pasos');
    if (!destino) return;
    contenedor.querySelector('#caso-evidencia').textContent = casoDeEvidencia;
    destino.innerHTML = evidencias.length
      ? evidencias.map((paso, indice) => {
        const imagen = paso.captura ? rutaArchivo(paso.captura) : '';
        const pie = paso.estado === 'ahora' ? `Paso ${indice + 1}, ahora` : `Paso ${indice + 1}`;
        return `<li class="evidencia ${paso.estado}" title="${esc(paso.titulo)}">${imagen ? `<button type="button" class="miniatura-paso" data-captura="${imagen}" data-titulo="${esc(paso.titulo)}"><img src="${imagen}" alt="${esc(paso.titulo)}" loading="lazy"></button>` : '<span class="miniatura-paso sin-captura"></span>'}<span class="pie-paso">${paso.estado === 'hecho' ? icono('circle-check') : paso.estado === 'fallo' ? icono('circle-x') : ''}${pie}</span></li>`;
      }).join('')
      : '<li class="vacio-chico">Las capturas de cada paso aparecen aquí cuando Claude pruebe el caso.</li>';
    pintarIconos(destino);
  }

  function anotarPaso(evento) {
    const caso = automatizacion.casos.find((item) => EN_CURSO.includes(item.estado));
    const repite = evento.estado === 'inicio' && evidencias[0]?.id === evento.idPaso;
    if ((caso && caso.id !== casoDeEvidencia) || repite) {
      casoDeEvidencia = caso?.id ?? casoDeEvidencia;
      evidencias.length = 0;
    }
    let paso = evidencias.find((item) => item.id === evento.idPaso);
    if (!paso) {
      paso = { id: evento.idPaso, titulo: '' };
      evidencias.push(paso);
    }
    if (evento.titulo) paso.titulo = evento.titulo;
    paso.estado = evento.estado === 'fin' ? (evento.resultado === 'failed' ? 'fallo' : 'hecho') : 'ahora';
    if (evento.captura) paso.captura = `target/ui/${evento.captura}`;
    pintarEvidencia();
    marcarPasos();
  }

  let casosDelPlan = null;
  let desde = Date.now();
  let faseEnReloj = '';
  async function pintarEspera() {
    const caso = automatizacion.casos.find((item) => EN_CURSO.includes(item.estado) || item.estado === 'esperando') ?? automatizacion.casos.find((item) => item.estado === 'pendiente');
    const escrito = Boolean(caso && automatizacion.archivos?.some((archivo) => archivo.caso === caso.id));
    const fase = ['ejecutando', 'corrigiendo'].includes(caso?.estado) ? 3 : escrito ? 2 : automatizacion.conPagina || automatizacion.pantalla?.imagen ? 1 : 0;
    contenedor.querySelectorAll('#fases-mini li').forEach((item, indice) => {
      item.dataset.estado = indice < fase ? 'hecha' : indice === fase ? 'ahora' : 'despues';
    });
    if (`${caso?.id}-${fase}` !== faseEnReloj) {
      faseEnReloj = `${caso?.id}-${fase}`;
      desde = Date.now();
    }
    const espera = contenedor.querySelector('#caso-en-espera');
    if (!espera || !caso || espera.dataset.caso === caso.id) return;
    espera.dataset.caso = caso.id;
    casosDelPlan ??= api('GET', `/api/requerimientos/${encodeURIComponent(requerimiento)}/casos`).then((datos) => datos.casos).catch(() => []);
    const datos = (await casosDelPlan).find((item) => item.id === caso.id);
    if (!datos?.pasos || !espera.isConnected) return;
    espera.classList.add('con-pasos');
    espera.innerHTML = `<strong>${esc(datos.id)} · ${esc(datos.nombre)}</strong><span>Claude va a automatizar estos pasos</span>
      <ol>${datos.pasos.split('\n').filter(Boolean).slice(0, 12).map((paso) => `<li>${esc(paso.replace(/^\d+\s*[.)-]\s*/, ''))}</li>`).join('')}</ol>
      ${datos.esperado ? `<span>Debe verse: ${esc(datos.esperado)}</span>` : ''}`;
  }
  const reloj = setInterval(() => {
    const destino = contenedor.querySelector('#reloj-fase');
    if (!destino?.isConnected) clearInterval(reloj);
    else destino.textContent = `${Math.round((Date.now() - desde) / 1000)} s`;
  }, 1000);

  function agenteActivo() {
    const activo = automatizacion.casos.find((caso) => EN_CURSO.includes(caso.estado));
    if (activo?.estado === 'ejecutando' || (activo && MIRANDO.test(automatizacion.actividad))) return { agente: 'navegador', estado: 'ejecutando' };
    if (activo) return { agente: ultimoEscritor, estado: activo.estado };
    if (automatizacion.casos.some((caso) => caso.estado === 'esperando')) return { agente: ultimoEscritor, estado: 'esperando' };
    return null;
  }

  function pintarEquipo() {
    const activo = automatizacion.enCurso && !automatizacion.pausa ? agenteActivo() : null;
    const caso = automatizacion.casos.find((item) => EN_CURSO.includes(item.estado)) ?? automatizacion.casos.find((item) => item.estado === 'esperando');
    const esperando = automatizacion.casos.find((item) => item.estado === 'esperando');
    const etiqueta = (texto) => `[${texto}]${caso ? ` ${caso.id} · ${caso.nombre}` : ` ${requerimiento}`}`;
    if (!automatizacion.casos.length) oficina.mover('leyendo', '¿Empezamos?', `[Sin empezar] ${requerimiento}`);
    else if (!automatizacion.enCurso) {
      const fallidos = automatizacion.casos.filter((item) => item.estado === 'fallo').length;
      if (!fallidos && automatizacion.casos.every((item) => item.estado === 'listo')) oficina.mover('listo', '¡Todo pasó! Me tomo un café', `[Listo] ${requerimiento}`);
      else oficina.mover('esperando', fallidos ? `Terminé: ${fallidos} ${fallidos === 1 ? 'caso falló' : 'casos fallaron'}. Revisa el motivo en la lista.` : 'Terminé por ahora.', `[Terminado] ${requerimiento}`);
    } else if (automatizacion.pausa) oficina.mover('esperando', 'En pausa. Toca Seguir cuando quieras.', etiqueta('En pausa'));
    else if (activo?.estado === 'ejecutando' || activo?.agente === 'navegador') oficina.mover('ejecutando', automatizacion.actividad || `Probando ${caso?.id ?? ''}`, etiqueta(ETIQUETAS[caso?.estado] ?? 'Probando'));
    else if (activo && activo.estado !== 'esperando') oficina.mover('escribiendo', automatizacion.actividad || `Escribiendo ${caso?.id ?? ''}`, etiqueta(ETIQUETAS[caso?.estado] ?? 'Escribiendo'));
    else if (esperando) oficina.mover('esperando', `Tengo una duda en ${esperando.id}. Respóndeme aquí arriba.`, `[Te preguntó] ${esperando.id} · ${esperando.nombre}`);
    else oficina.mover('leyendo', automatizacion.actividad || 'Leyendo el Excel', etiqueta('Leyendo'));
    navegador.dataset.estado = activo?.agente === 'navegador' ? 'activo' : 'quieto';
  }

  function anotar(texto) {
    const lista = contenedor.querySelector('#bitacora-auto');
    const hora = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    lista.insertAdjacentHTML('afterbegin', `<li><time>${hora}</time>${esc(texto)}</li>`);
    while (lista.children.length > 40) lista.lastElementChild.remove();
  }

  const estadosPrevios = new Map();
  let actividadPrevia = '';
  let listosPremiados = '';
  function registrarCambios() {
    const listos = automatizacion.casos.filter((caso) => caso.estado === 'listo').map((caso) => `${requerimiento}/${caso.id}`);
    if (listos.join() !== listosPremiados) {
      listosPremiados = listos.join();
      if (listos.length) oficina.premiar(listos);
    }
    for (const caso of automatizacion.casos) {
      const previo = estadosPrevios.get(caso.id);
      estadosPrevios.set(caso.id, caso.estado);
      if (previo === undefined || previo === caso.estado) continue;
      anotar(`${caso.id}: ${ETIQUETAS[caso.estado] ?? caso.estado}${caso.estado === 'fallo' && caso.motivo ? ` · ${caso.motivo}` : ''}${caso.estado === 'esperando' && caso.pregunta?.texto ? ` · ${caso.pregunta.texto}` : ''}`);
      if (caso.estado === 'fallo') oficina.despertarGata();
    }
    if (automatizacion.actividad && automatizacion.actividad !== actividadPrevia) anotar(automatizacion.actividad);
    actividadPrevia = automatizacion.actividad ?? '';
  }

  const lista = (casos) => `<ul>${casos.map((caso) => `<li><strong>${esc(caso.id)}</strong> ${esc(caso.nombre)} · ${ETIQUETAS[caso.estado] ?? caso.estado}${caso.motivo && caso.estado === 'fallo' ? ` · ${esc(caso.motivo)}` : ''}</li>`).join('')}</ul>`;
  function alTocar(id) {
    const caso = automatizacion.casos.find((item) => EN_CURSO.includes(item.estado));
    const listos = automatizacion.casos.filter((item) => item.estado === 'listo');
    const esperando = automatizacion.casos.find((item) => item.estado === 'esperando');
    if (id === 'perro') {
      return { titulo: 'Runly, el agente', html: `<p>Es Claude trabajando. ${esc(automatizacion.actividad || 'Ahora está tranquilo.')}</p>${caso ? `<ul><li>Caso: <strong>${esc(caso.id)} · ${esc(caso.nombre)}</strong></li><li>Intento: ${caso.intentos || 1}${caso.modelo ? ` · modelo ${MODELOS[caso.modelo] ?? esc(caso.modelo)}` : ''}</li></ul>` : ''}<p class="gasto-oficina">${gasto(automatizacion)}</p>${esperando ? '<button type="button" class="boton boton-primario" data-ir-pregunta>Responder</button>' : ''}` };
    }
    if (id === 'librero') return { titulo: `Casos del Excel · ${esc(requerimiento)}`, html: lista(plan ? plan.casos() : automatizacion.casos) };
    if (id === 'escritorio') {
      const archivos = [...(automatizacion.archivos ?? [])].reverse().slice(0, 8);
      return { titulo: 'El código', html: archivos.length ? `<p>Lo último que escribió:</p><ul>${archivos.map((archivo) => `<li><code>${esc(archivo.ruta)}</code> +${archivo.lineas}</li>`).join('')}</ul><p>Al lado de cada línea del código hay una nota que explica qué hace.</p>` : '<p>Todavía no escribe código.</p>' };
    }
    if (id === 'servidor') {
      const probados = automatizacion.casos.filter((item) => item.estado !== 'pendiente');
      return { titulo: 'Servidor de pruebas', html: probados.length ? lista(probados) : '<p>Todavía no ejecuta pruebas.</p>' };
    }
    if (id === 'sofa') {
      return esperando
        ? { titulo: 'Runly espera tu respuesta', html: `<p><strong>${esc(esperando.id)} · ${esc(esperando.nombre)}</strong></p><p>${esc(esperando.pregunta?.texto ?? '')}</p><button type="button" class="boton boton-primario" data-ir-pregunta>Responder</button>` }
        : { titulo: 'Zona de espera', html: '<p>Nadie espera respuesta. Cuando Runly tenga una duda, se sienta aquí.</p>' };
    }
    if (id === 'cafetera') {
      const corregidos = listos.filter((item) => item.intentos > 1).length;
      return { titulo: 'Casos listos', html: `<p>Cada caso que pasa, un brindis.</p><ul><li>Listos: ${listos.length} de ${automatizacion.casos.length}</li><li>Corregidos en otro intento: ${corregidos}</li></ul>` };
    }
    if (id === 'reloj') {
      const hechos = automatizacion.casos.filter((item) => ['listo', 'fallo', 'detenido'].includes(item.estado)).length;
      return { titulo: 'Reloj', html: `<p>Son las <strong>${new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</strong> y van ${hechos} de ${automatizacion.casos.length} casos.</p>` };
    }
    if (id === 'archivador') return { titulo: 'Archivador de evidencias', html: esExistente() ? `<p>Cada caso deja su reporte de Playwright.</p><a class="boton" href="#/documentacion/${encodeURIComponent(requerimiento)}">Ver documentación</a>` : '<p>Cada ejecución deja un PDF con capturas y un reporte Allure.</p><a class="boton" href="#/evidencias">Ver evidencias</a>' };
    return null;
  }

  const oficina = crearOficina(contenedor.querySelector('#oficina-auto'), { clave: `runly-monedas:${proyecto()?.nombre ?? ''}`, alTocar });
  aprender = activarAprender(contenedor, () => codigoPorCapa.get(capaVisible));

  let cuotaFresca = null;
  const alDia = () => (cuotaFresca ? { ...automatizacion, cuota: cuotaFresca } : automatizacion);
  const corrida = () => (automatizacion.enCurso ? alDia() : automatizacion);

  async function refrescarCuota() {
    if (document.hidden) return;
    const respuesta = await api('GET', '/api/cuota').catch(() => null);
    if (!respuesta?.cuota || !contenedor.querySelector('#cuota-auto')) return;
    cuotaFresca = respuesta.cuota;
    actualizar();
  }

  let aMedias = {};
  let firmaMedias = '';
  async function revisarMedias() {
    const ids = automatizacion.enCurso ? [] : automatizacion.casos.filter((caso) => caso.estado !== 'listo').map((caso) => caso.id);
    const firma = ids.join();
    if (firma === firmaMedias) return;
    firmaMedias = firma;
    aMedias = await buscarAMedias(requerimiento, ids).catch(() => ({}));
    actualizar();
  }

  function actualizar() {
    const total = automatizacion.casos.length;
    const hechos = automatizacion.casos.filter((caso) => ['listo', 'fallo', 'detenido'].includes(caso.estado)).length;
    const todosListos = automatizacion.casos.every((caso) => caso.estado === 'listo');
    const esperando = automatizacion.enCurso ? automatizacion.casos.filter((caso) => caso.estado === 'esperando') : [];
    pintarEquipo();
    registrarCambios();
    contenedor.querySelector('#titulo-auto').innerHTML = `${automatizacion.enCurso ? 'Automatizando' : todosListos ? '¡Listo!' : 'Terminado'} <span class="texto-suave">${esc(requerimiento)}</span>`;
    contenedor.querySelector('#contador').textContent = `${hechos}/${total}`;
    const gastoAuto = contenedor.querySelector('#gasto-auto');
    gastoAuto.innerHTML = resumenCorrida(corrida());
    const cuotaAuto = contenedor.querySelector('#cuota-auto');
    if (!cuotaAuto.contains(document.activeElement)) cuotaAuto.innerHTML = medidorDeCuota(alDia());
    const ponerTope = (monto) => {
      localStorage.setItem(TOPE_MENSUAL, String(Math.max(0, Number(monto) || 0)));
      document.activeElement?.blur();
      cuotaAuto.innerHTML = medidorDeCuota(alDia());
      gastoAuto.innerHTML = resumenCorrida(corrida());
      pintarIconos(gastoAuto);
    };
    cuotaAuto.onchange = (evento) => {
      if (evento.target.matches('[data-tope]')) ponerTope(evento.target.value);
    };
    cuotaAuto.onclick = (evento) => {
      const fijo = evento.target.closest('[data-tope-fijo]');
      if (fijo) ponerTope(fijo.dataset.topeFijo);
    };
    pintarIconos(gastoAuto);
    barra.setAttribute('aria-valuemax', String(total));
    barra.setAttribute('aria-valuenow', String(hechos));
    barra.firstElementChild.style.inlineSize = `${total ? (hechos / total) * 100 : 0}%`;
    const pausa = contenedor.querySelector('#pausa-auto');
    const textoPausa = automatizacion.enCurso ? automatizacion.pausa ?? '' : '';
    if (pausa.dataset.texto !== textoPausa) {
      pausa.dataset.texto = textoPausa;
      pausa.innerHTML = textoPausa ? avisoDePausa(textoPausa) : '';
      pintarIconos(pausa);
      if (textoPausa) pausa.parentElement.scrollTop = 0;
    }
    const preguntas = contenedor.querySelector('#preguntas-auto');
    const abiertas = [...preguntas.querySelectorAll('[data-caso]')].map((formulario) => formulario.dataset.caso).join();
    if (abiertas !== esperando.map((caso) => caso.id).join()) {
      preguntas.innerHTML = esperando.map(tarjetaPregunta).join('');
      pintarIconos(preguntas);
      preguntas.parentElement.scrollTop = 0;
      preguntas.querySelector('input')?.focus({ preventScroll: true });
    }
    contenedor.querySelector('#resumen-auto').innerHTML = automatizacion.enCurso || !automatizacion.casos.length ? '' : resumen(automatizacion);
    contenedor.querySelector('#controles-auto').hidden = !automatizacion.enCurso;
    const botonPausa = contenedor.querySelector('#pausar-auto');
    botonPausa.dataset.pausa = String(!automatizacion.pausa);
    botonPausa.innerHTML = `${icono(automatizacion.pausa ? 'play' : 'pause')}${automatizacion.pausa ? 'Seguir' : 'Pausar'}`;
    const cola = contenedor.querySelector('#cola-casos');
    if (cola) cola.innerHTML = automatizacion.casos.map((caso) => `<li class="caso-auto" data-estado="${caso.estado}">
      ${marca(caso.estado)}<strong>${esc(caso.id)}</strong><span class="nombre-auto">${esc(caso.nombre)}</span><span class="estado-auto">${ETIQUETAS[caso.estado] ?? caso.estado}${EN_CURSO.includes(caso.estado) && caso.modelo ? ` · ${MODELOS[caso.modelo] ?? caso.modelo}` : ''}</span>
      ${!automatizacion.enCurso && caso.estado !== 'listo' && aMedias[caso.id] ? botonBorrar(caso.id) : ''}
      ${caso.motivo && ['fallo', 'corrigiendo', 'ejecutando'].includes(caso.estado) ? `<span class="motivo-auto" title="${esc(caso.motivo)}">${esc(caso.motivo)}</span>` : ''}
    </li>`).join('');
    pintarIconos(contenedor.querySelector('#controles-auto'));
    if (cola) pintarIconos(cola);
    pintarIconos(contenedor.querySelector('#resumen-auto'));
    pintarArchivos();
    if (automatizacion.pantalla?.imagen && automatizacion.pantalla.imagen !== ultimaPantalla) {
      ultimaPantalla = automatizacion.pantalla.imagen;
      mostrarPantalla(ultimaPantalla, automatizacion.pantalla.titulo);
    }
    const navegando = Boolean(automatizacion.enCurso && !automatizacion.pausa);
    const enMarcha = navegando && automatizacion.casos.find((caso) => EN_CURSO.includes(caso.estado));
    if (enMarcha) contenedor.querySelector('#paso-mini').textContent = enMarcha.id;
    navegador.classList.toggle('trabajando', navegando);
    if (navegando && automatizacion.actividad) contenedor.querySelector('#texto-cargando').textContent = `${automatizacion.actividad}…`;
    transmitir(navegando);
    navegador.classList.toggle('sin-pagina', !automatizacion.conPagina && !automatizacion.pantalla?.imagen);
    void pintarEspera();
    plan?.pintar();
    if (!plan) void revisarMedias();
  }

  async function enviar(ruta, cuerpo) {
    try {
      await api('POST', ruta, cuerpo);
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  contenedor.querySelector('#nota-auto').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const entrada = evento.target.elements.texto;
    if (!entrada.value.trim()) return;
    await enviar('/api/automatizacion/nota', { texto: entrada.value });
    entrada.value = '';
  });
  contenedor.querySelector('#preguntas-auto').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const formulario = evento.target;
    const texto = formulario.elements.texto.value.trim();
    if (!texto) {
      formulario.elements.texto.focus();
      return;
    }
    await conCarga(evento.submitter, 'Enviando…', () => enviar('/api/automatizacion/respuesta', { caso: formulario.dataset.caso, texto }));
    formulario.classList.add('respondida');
    formulario.innerHTML = `<p class="enviada" role="status">${spinner('chico')}Respuesta enviada. Claude retoma ${esc(formulario.dataset.caso)} con lo que le dijiste…</p>`;
    avisar(`Respuesta enviada. Claude retoma ${formulario.dataset.caso}.`, 'ok');
  });
  async function ofrecerBorrar(ids) {
    let borrado = false;
    for (const id of ids) borrado = await borrarAMedias(requerimiento, id) || borrado;
    if (plan) return plan.recargar();
    if (borrado) return window.dispatchEvent(new HashChangeEvent('hashchange'));
    firmaMedias = '';
    actualizar();
  }

  async function esperarQueTermine() {
    for (let vuelta = 0; vuelta < 30; vuelta++) {
      const { automatizacion: estado } = await api('GET', '/api/automatizacion');
      if (!estado?.enCurso) return true;
      await new Promise((resolver) => setTimeout(resolver, 500));
    }
    return false;
  }

  async function editar() {
    const { ruta } = codigoPorCapa.get(capaVisible) ?? {};
    if (!ruta) return;
    const pausar = automatizacion.enCurso && !automatizacion.pausa;
    clearTimeout(escritura);
    try {
      if (pausar) await api('POST', '/api/automatizacion/pausa', { pausar: true });
      const guardado = await abrirEditor(ruta, (texto) => {
        codigoPorCapa.set(capaDe(ruta), { ruta, texto });
        elegirPestana(capaDe(ruta));
      });
      if (guardado) avisar(automatizacion.enCurso ? 'Cambio guardado' : 'Cambio guardado. Ejecuta el caso para comprobarlo.', 'ok');
    } catch (error) {
      avisar(error.message, 'falla');
    }
    if (pausar) await enviar('/api/automatizacion/pausa', { pausar: false });
  }

  contenedor.querySelector('.automatizar').addEventListener('click', async (evento) => {
    const pestana = evento.target.closest('.pestana-codigo');
    const pausa = evento.target.closest('[data-pausa]');
    const detener = evento.target.closest('#detener-auto');
    const continuar = evento.target.closest('#continuar-auto');
    const omitir = evento.target.closest('[data-omitir]');
    const verPasos = evento.target.closest('[data-pasos]');
    const basura = evento.target.closest('#cola-casos [data-borrar-medias]');
    if (basura) {
      try {
        await ofrecerBorrar([basura.dataset.borrarMedias]);
      } catch (error) {
        avisar(error.message, 'falla');
      }
    }
    if (evento.target.closest('[data-ir-pregunta]')) {
      const entrada = contenedor.querySelector('#preguntas-auto input');
      entrada?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      entrada?.focus({ preventScroll: true });
    }
    if (verPasos) {
      const caso = automatizacion.casos.find((item) => item.id === verPasos.dataset.pasos);
      if (caso?.pregunta?.pasos?.length) abrirPasosVistos(caso.id, caso.pregunta.pasos);
    }
    if (evento.target.closest('#editar-codigo')) await editar();
    if (pestana && codigoPorCapa.has(pestana.dataset.capa)) {
      clearTimeout(escritura);
      elegirPestana(pestana.dataset.capa);
    }
    if (pausa) await enviar('/api/automatizacion/pausa', { pausar: pausa.dataset.pausa === 'true', alFallar: pausa.dataset.alFallar });
    if (detener && await confirmar({ titulo: '¿Detener la automatización?', texto: 'Si quedó algo a medias, te pregunto si lo borro.', aceptar: 'Detener', cancelar: 'Seguir', dibujo: 'square', peligro: true })) {
      await conCarga(detener, '', () => api('POST', '/api/automatizacion/detener'));
      avisar('Automatización detenida', 'info');
      const sinTerminar = automatizacion.casos.filter((caso) => caso.estado !== 'listo').map((caso) => caso.id);
      try {
        if (await esperarQueTermine()) await ofrecerBorrar(sinTerminar);
      } catch (error) {
        avisar(error.message, 'falla');
      }
    }
    if (omitir) {
      const id = omitir.dataset.omitir;
      await enviar('/api/automatizacion/respuesta', { caso: id, omitir: true });
      try {
        await ofrecerBorrar([id]);
      } catch (error) {
        avisar(error.message, 'falla');
      }
    }
    if (continuar) {
      await conCarga(continuar, 'Empezando…', async () => {
        try {
          const casos = automatizacion.casos.filter((caso) => caso.estado !== 'listo').map((caso) => caso.id);
          const respuesta = await api('POST', '/api/automatizacion', { requerimiento, modulo: automatizacion.modulo, casos });
          if (respuesta.automatizacion) automatizacion = respuesta.automatizacion;
          actualizar();
        } catch (error) {
          avisar(error.message, 'falla');
        }
      });
    }
  });

  plan?.montar(contenedor.querySelector('.automatizar'), {
    estado: () => automatizacion,
    hayCodigo: () => codigoPorCapa.size > 0,
    async empezar(casos, extra) {
      const respuesta = await api('POST', '/api/automatizacion', { requerimiento, casos, ...extra });
      if (respuesta.automatizacion) automatizacion = resumirPreguntas(respuesta.automatizacion);
      actualizar();
    },
  });
  activarDivisores(contenedor.querySelector('.automatizar'));
  pintarEvidencia();
  actualizar();
  plan?.alAbrir();
  refrescarCuota();
  const relojCuota = setInterval(refrescarCuota, 60_000);
  document.addEventListener('visibilitychange', refrescarCuota);
  const dejarDeEscuchar = escuchar((evento) => {
    if (evento.tipo === 'automatizacion-codigo') {
      escribirCodigo(evento.ruta, evento.texto ?? '');
      return;
    }
    if (evento.tipo === 'paso' && !evento.padre && automatizacion.enCurso) {
      mostrarPantalla(evento.captura ? `target/ui/${evento.captura}` : '', evento.titulo);
      if (plan && evento.idPaso) anotarPaso(evento);
      return;
    }
    if (evento.tipo !== 'automatizacion') return;
    if (evento.error) {
      avisar(evento.error, 'falla');
      return;
    }
    if (evento.automatizacion?.requerimiento !== requerimiento) return;
    automatizacion = resumirPreguntas(evento.automatizacion);
    actualizar();
  });
  return () => {
    clearInterval(relojCuota);
    document.removeEventListener('visibilitychange', refrescarCuota);
    dejarDeEscuchar();
    plan?.destruir();
    oficina.destruir();
    imagenMini.removeAttribute('src');
  };
}
