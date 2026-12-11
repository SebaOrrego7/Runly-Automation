import { api, avisar, esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

const TECLAS = new Set(['Enter', 'Tab', 'Backspace', 'Delete', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);
const FUNCIONES = /^F([1-46-9]|1[01])$/;
const CLAVE_GRANDE = 'runly-navegador-grande';
const ENTRADAS = { date: 'Fecha', time: 'Hora', 'datetime-local': 'Fecha y hora', month: 'Mes', week: 'Semana', color: 'Color' };

const botonBarra = (accion, nombre, dibujo) => `<button type="button" class="boton-icono boton-barra" data-${accion} aria-label="${nombre}" title="${nombre}">${icono(dibujo)}</button>`;

export async function abrirControl() {
  if (document.querySelector('.control-navegador')) return;
  const { pausado, url } = await api('POST', '/api/navegador/abrir');
  const dialogo = document.createElement('dialog');
  dialogo.className = 'control-navegador';
  dialogo.setAttribute('aria-label', 'Usar el navegador de Claude');
  dialogo.innerHTML = `<header>
      ${botonBarra('atras', 'Atrás', 'arrow-left')}${botonBarra('adelante', 'Adelante', 'arrow-right')}${botonBarra('recargar', 'Recargar la página', 'refresh-cw')}
      <form class="direccion-barra">${icono('globe')}<input name="url" autocomplete="off" spellcheck="false" placeholder="Escribe una dirección y pulsa Enter" aria-label="Dirección"></form>
      <button type="button" class="boton-icono boton-barra" data-tamano></button>
      <button type="button" class="boton boton-primario" data-listo>${icono('check')}${pausado ? 'Listo, que siga Claude' : 'Listo'}</button>
    </header>
    <div class="control-pantalla"><img src="/api/vivo?control" alt="Navegador de Claude" draggable="false"><textarea aria-label="Lo que escribas va al navegador" autocomplete="off" spellcheck="false"></textarea></div>
    <p>Úsalo como cualquier navegador: no gasta tokens.${pausado ? ' Claude está en pausa.' : ' Si inicias sesión, Claude la encontrará abierta.'}</p>`;
  const barra = dialogo.querySelector('input[name="url"]');
  barra.value = url ?? '';
  const imagen = dialogo.querySelector('img');
  const teclado = dialogo.querySelector('textarea');
  const pantalla = dialogo.querySelector('.control-pantalla');
  let flotante = null;
  let ultimoToque = { left: 0, top: 0 };
  let inicio = null;
  let cola = Promise.resolve();
  let moviendo = false;

  const cerrarFlotante = () => {
    flotante?.remove();
    flotante = null;
  };
  const recibir = ({ control }) => {
    if (control) mostrar(control);
  };
  const encolar = (pedido) => {
    cola = cola.then(pedido).then(recibir).catch((error) => avisar(error.message, 'falla'));
    return cola;
  };
  const enviar = (gesto) => encolar(() => api('POST', '/api/navegador/gesto', gesto));
  const responder = (gesto) => {
    cerrarFlotante();
    teclado.focus();
    return enviar(gesto);
  };
  const subir = (archivos) => {
    cerrarFlotante();
    teclado.focus();
    archivos.forEach((archivo, numero) => encolar(async () => {
      const respuesta = await fetch('/api/navegador/archivo', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'x-nombre-archivo': encodeURIComponent(archivo.name), 'x-faltan': String(archivos.length - numero - 1) }, body: archivo });
      const datos = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) throw new Error(datos.error ?? 'No pude subir el archivo.');
      return datos;
    }));
  };

  function colocar(caja) {
    flotante = caja;
    pantalla.append(caja);
    pintarIconos(caja);
    if (caja.dataset.centrado) return;
    caja.style.left = `${Math.max(8, Math.min(ultimoToque.left, pantalla.clientWidth - caja.offsetWidth - 8))}px`;
    caja.style.top = `${Math.max(8, Math.min(ultimoToque.top + 14, pantalla.clientHeight - caja.offsetHeight - 8))}px`;
  }

  function mostrar(control) {
    if (flotante?.dataset.dialogo && control.tipo === 'dialogo') return;
    cerrarFlotante();
    const caja = document.createElement('div');
    caja.className = 'flotante';
    if (control.tipo === 'lista') mostrarLista(caja, control);
    else if (control.tipo === 'valor') {
      caja.innerHTML = `<form><label>${ENTRADAS[control.entrada] ?? 'Valor'}<input type="${esc(control.entrada)}" name="valor" value="${esc(control.valor)}"></label><button class="boton boton-primario">Aceptar</button></form>`;
      caja.querySelector('form').addEventListener('submit', (evento) => {
        evento.preventDefault();
        responder({ tipo: 'valor', valor: evento.target.valor.value });
      });
      colocar(caja);
      caja.querySelector('input').focus();
    } else if (control.tipo === 'archivo') {
      caja.innerHTML = `<label>Archivo para la página<input type="file"${control.multiple ? ' multiple' : ''}${control.acepta ? ` accept="${esc(control.acepta)}"` : ''}></label>`;
      caja.querySelector('input').addEventListener('change', (evento) => {
        if (evento.target.files.length) subir([...evento.target.files]);
      });
      colocar(caja);
    } else {
      caja.classList.add('aviso-pagina');
      caja.dataset.centrado = 'si';
      caja.dataset.dialogo = 'si';
      caja.setAttribute('role', 'alertdialog');
      const salida = control.clase === 'beforeunload' ? 'La página pregunta si quieres salir sin guardar.' : control.mensaje;
      caja.innerHTML = `<form><strong>La página dice</strong><span>${esc(salida)}</span>${control.clase === 'prompt' ? `<input name="texto" value="${esc(control.valor)}" aria-label="Respuesta">` : ''}
        <div>${control.clase === 'alert' ? '' : '<button type="button" class="boton" data-no>Cancelar</button>'}<button class="boton boton-primario">Aceptar</button></div></form>`;
      caja.querySelector('form').addEventListener('submit', (evento) => {
        evento.preventDefault();
        responder({ tipo: 'dialogo', aceptar: true, texto: evento.target.texto?.value });
      });
      caja.querySelector('[data-no]')?.addEventListener('click', () => responder({ tipo: 'dialogo', aceptar: false }));
      colocar(caja);
      (caja.querySelector('input') ?? caja.querySelector('.boton-primario')).focus();
    }
  }

  function mostrarLista(caja, { opciones, multiple, sugerencias }) {
    const elegidas = new Set(opciones.filter((opcion) => opcion.elegida).map((opcion) => opcion.indice));
    caja.innerHTML = `${opciones.length > 8 ? '<input type="search" placeholder="Buscar opción" aria-label="Buscar opción">' : ''}
      <div role="listbox" aria-multiselectable="${multiple}">${opciones.map((opcion, numero) => `${opcion.grupo && opcion.grupo !== opciones[numero - 1]?.grupo ? `<span class="grupo">${esc(opcion.grupo)}</span>` : ''}<button type="button" role="option" data-indice="${opcion.indice}" aria-selected="${opcion.elegida}"${opcion.activa ? '' : ' disabled'}>${esc(opcion.texto) || '&nbsp;'}</button>`).join('')}</div>
      ${multiple ? '<button type="button" class="boton boton-primario" data-aceptar>Aceptar</button>' : ''}`;
    const lista = caja.querySelector('[role="listbox"]');
    lista.addEventListener('click', (evento) => {
      const boton = evento.target.closest('[data-indice]');
      if (!boton) return;
      const indice = Number(boton.dataset.indice);
      if (!multiple) {
        responder({ tipo: 'elegir', indices: [indice] });
        return;
      }
      if (!elegidas.delete(indice)) elegidas.add(indice);
      boton.setAttribute('aria-selected', String(elegidas.has(indice)));
    });
    caja.querySelector('[data-aceptar]')?.addEventListener('click', () => responder({ tipo: 'elegir', indices: [...elegidas] }));
    caja.querySelector('input[type="search"]')?.addEventListener('input', (evento) => {
      const buscado = evento.target.value.toLowerCase();
      for (const boton of lista.querySelectorAll('[data-indice]')) boton.hidden = !boton.textContent.toLowerCase().includes(buscado);
    });
    caja.addEventListener('keydown', (evento) => {
      if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return;
      evento.preventDefault();
      const visibles = [...lista.querySelectorAll('[data-indice]:not([hidden], :disabled)')];
      const actual = visibles.indexOf(document.activeElement);
      visibles[Math.max(0, Math.min(visibles.length - 1, actual + (evento.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    });
    colocar(caja);
    if (!sugerencias) (caja.querySelector('input') ?? lista.querySelector('[aria-selected="true"]') ?? lista.querySelector('button'))?.focus();
  }

  const punto = (evento) => {
    const caja = imagen.getBoundingClientRect();
    const escala = Math.min(caja.width / imagen.naturalWidth, caja.height / imagen.naturalHeight);
    const [ancho, alto] = [imagen.naturalWidth * escala, imagen.naturalHeight * escala];
    const x = (evento.clientX - caja.left - (caja.width - ancho) / 2) / ancho;
    const y = (evento.clientY - caja.top - (caja.height - alto) / 2) / alto;
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
  };
  const enFlotante = (evento) => evento.target.closest?.('.flotante');

  pantalla.addEventListener('contextmenu', (evento) => {
    if (!enFlotante(evento)) evento.preventDefault();
  });
  pantalla.addEventListener('mousedown', (evento) => {
    if (enFlotante(evento)) return;
    evento.preventDefault();
    if (flotante?.dataset.dialogo) return;
    cerrarFlotante();
    teclado.focus();
    const destino = punto(evento);
    if (!destino) return;
    const marco = imagen.getBoundingClientRect();
    const escala = marco.width / (pantalla.clientWidth || 1);
    ultimoToque = { left: (evento.clientX - marco.left) / escala, top: (evento.clientY - marco.top) / escala };
    inicio = { destino, x: evento.clientX, y: evento.clientY, boton: evento.button === 2 ? 'right' : 'left', veces: evento.detail };
  });
  const soltar = (evento) => {
    if (!inicio) return;
    const { destino, x, y, boton, veces } = inicio;
    inicio = null;
    const fin = punto(evento);
    if (fin && boton === 'left' && Math.hypot(evento.clientX - x, evento.clientY - y) > 6) enviar({ tipo: 'arrastrar', ...destino, x2: fin.x, y2: fin.y });
    else enviar({ tipo: 'clic', ...destino, veces, boton });
  };
  dialogo.addEventListener('mouseup', soltar);
  pantalla.addEventListener('mousemove', (evento) => {
    if (moviendo || inicio || flotante || enFlotante(evento)) return;
    const destino = punto(evento);
    if (!destino) return;
    moviendo = true;
    enviar({ tipo: 'mover', ...destino }).finally(() => setTimeout(() => { moviendo = false; }, 120));
  });
  let rueda = null;
  pantalla.addEventListener('wheel', (evento) => {
    if (enFlotante(evento)) return;
    evento.preventDefault();
    const destino = punto(evento);
    if (!destino) return;
    if (rueda) {
      rueda.dx += evento.deltaX;
      rueda.dy += evento.deltaY;
      return;
    }
    rueda = { ...destino, dx: evento.deltaX, dy: evento.deltaY };
    encolar(() => {
      const { x, y, dx, dy } = rueda;
      rueda = null;
      return api('POST', '/api/navegador/gesto', { tipo: 'rueda', x, y, dx: Math.round(dx), dy: Math.round(dy) });
    });
  }, { passive: false });

  const volcar = () => {
    if (teclado.value) enviar({ tipo: 'texto', texto: teclado.value });
    teclado.value = '';
  };
  teclado.addEventListener('input', (evento) => {
    if (!evento.isComposing) volcar();
  });
  teclado.addEventListener('compositionend', volcar);
  teclado.addEventListener('keydown', (evento) => {
    const control = evento.ctrlKey || evento.metaKey;
    if (evento.key === 'F5' || (control && evento.key.toLowerCase() === 'r')) {
      evento.preventDefault();
      enviar({ tipo: 'recargar' });
      return;
    }
    if (control && !evento.altKey && /^[acxyz]$/i.test(evento.key)) {
      evento.preventDefault();
      enviar({ tipo: 'tecla', tecla: `Control+${evento.key.toLowerCase()}` });
      return;
    }
    if (!TECLAS.has(evento.key) && !FUNCIONES.test(evento.key)) return;
    evento.preventDefault();
    cerrarFlotante();
    const prefijo = TECLAS.has(evento.key) ? `${control ? 'Control+' : ''}${evento.shiftKey ? 'Shift+' : ''}` : '';
    enviar({ tipo: 'tecla', tecla: `${prefijo}${evento.key}` });
  });

  dialogo.querySelector('form').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const url = barra.value.trim();
    if (url) enviar({ tipo: 'ir', url: /^https?:\/\//i.test(url) ? url : `https://${url}` });
    teclado.focus();
  });
  for (const tipo of ['atras', 'adelante', 'recargar']) {
    dialogo.querySelector(`[data-${tipo}]`).addEventListener('click', () => {
      cerrarFlotante();
      enviar({ tipo });
      teclado.focus();
    });
  }
  const tamano = dialogo.querySelector('[data-tamano]');
  const agrandar = (grande) => {
    dialogo.classList.toggle('maximizado', grande);
    const nombre = grande ? 'Achicar' : 'Agrandar';
    tamano.innerHTML = icono(grande ? 'minimize-2' : 'maximize-2');
    tamano.setAttribute('aria-label', nombre);
    tamano.title = nombre;
    localStorage.setItem(CLAVE_GRANDE, grande ? 'si' : 'no');
    pintarIconos(dialogo);
    cerrarFlotante();
  };
  tamano.addEventListener('click', () => agrandar(!dialogo.classList.contains('maximizado')));
  agrandar(localStorage.getItem(CLAVE_GRANDE) === 'si');
  dialogo.querySelector('[data-listo]').addEventListener('click', () => dialogo.close());

  const ajustar = () => {
    if (dialogo.isConnected) enviar({ tipo: 'tamano', ancho: pantalla.clientWidth, alto: pantalla.clientHeight });
  };
  let porAjustar;
  const observador = new ResizeObserver(() => {
    clearTimeout(porAjustar);
    porAjustar = setTimeout(ajustar, 250);
  });
  const reloj = setInterval(async () => {
    const estado = await api('GET', '/api/navegador/estado').catch(() => null);
    if (!estado || !dialogo.isConnected) return;
    if (document.activeElement !== barra && estado.url) barra.value = estado.url;
    if (estado.descarga) avisar(`Descargado en ${estado.descarga}`);
    if (estado.control) mostrar(estado.control);
    else if (flotante?.dataset.dialogo) cerrarFlotante();
    const forma = imagen.naturalWidth / imagen.naturalHeight;
    if (!flotante && pantalla.clientWidth >= 1100 && Math.abs(forma - pantalla.clientWidth / pantalla.clientHeight) > 0.1) ajustar();
  }, 1200);

  dialogo.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    if (flotante && !flotante.dataset.dialogo) cerrarFlotante();
  });
  dialogo.addEventListener('close', async () => {
    clearInterval(reloj);
    clearTimeout(porAjustar);
    observador.disconnect();
    imagen.removeAttribute('src');
    dialogo.remove();
    try {
      await cola;
      await api('POST', '/api/navegador/cerrar', { seguir: pausado });
    } catch (error) {
      avisar(error.message, 'falla');
    }
  });
  document.body.append(dialogo);
  pintarIconos(dialogo);
  dialogo.showModal();
  observador.observe(pantalla);
  teclado.focus();
}
