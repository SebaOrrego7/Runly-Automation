import { avisar } from './api.js';
import { icono, pintarIconos } from './iconos.js';

const HERRAMIENTAS = [
  ['mover', 'Mover', 'move'],
  ['rect', 'Rectángulo', 'square'],
  ['elipse', 'Círculo', 'circle'],
  ['flecha', 'Flecha', 'arrow-up-right'],
  ['texto', 'Texto', 'type'],
];
const COLORES = [['#ff3b30', 'Rojo'], ['#00c853', 'Verde'], ['#ffcc00', 'Amarillo'], ['#2f6bff', 'Azul'], ['#111111', 'Negro'], ['#ffffff', 'Blanco']];

function dibujar(lienzo, marca) {
  const trazo = Math.max(3, Math.round(lienzo.canvas.width * 0.0035));
  const { tipo, x, y, x2, y2, color } = marca;
  lienzo.strokeStyle = lienzo.fillStyle = color;
  lienzo.lineWidth = trazo;
  lienzo.lineCap = lienzo.lineJoin = 'round';
  lienzo.beginPath();
  if (tipo === 'rect') lienzo.strokeRect(x, y, x2 - x, y2 - y);
  else if (tipo === 'elipse') {
    lienzo.ellipse((x + x2) / 2, (y + y2) / 2, Math.abs(x2 - x) / 2, Math.abs(y2 - y) / 2, 0, 0, Math.PI * 2);
    lienzo.stroke();
  } else if (tipo === 'flecha') {
    const angulo = Math.atan2(y2 - y, x2 - x);
    const largo = Math.max(16, trazo * 5);
    lienzo.moveTo(x, y);
    lienzo.lineTo(x2, y2);
    for (const abierto of [-Math.PI / 7, Math.PI / 7]) {
      lienzo.moveTo(x2, y2);
      lienzo.lineTo(x2 - largo * Math.cos(angulo + abierto), y2 - largo * Math.sin(angulo + abierto));
    }
    lienzo.stroke();
  } else {
    const alto = Math.max(16, Math.round(lienzo.canvas.width * 0.024));
    lienzo.font = `700 ${alto}px system-ui, sans-serif`;
    lienzo.textBaseline = 'top';
    lienzo.lineWidth = alto * 0.2;
    lienzo.strokeStyle = color === '#111111' ? '#ffffff' : '#000000';
    lienzo.strokeText(marca.texto, x, y);
    lienzo.fillText(marca.texto, x, y);
    marca.x2 = x + lienzo.measureText(marca.texto).width;
    marca.y2 = y + alto;
  }
}

function abrirEditorCaptura(base, nombre) {
  const dialogo = document.createElement('dialog');
  dialogo.className = 'editor-captura';
  dialogo.setAttribute('aria-label', 'Editar captura');
  const boton = (atributos, simbolo, texto) => `<button type="button" class="boton" ${atributos}>${icono(simbolo)}${texto}</button>`;
  dialogo.innerHTML = `<div class="captura-barra" role="toolbar" aria-label="Herramientas">
      <div class="captura-grupo">${HERRAMIENTAS.map(([id, texto, simbolo]) => boton(`data-herramienta="${id}" aria-pressed="${id === 'rect'}"`, simbolo, texto)).join('')}</div>
      <div class="captura-grupo">${COLORES.map(([valor, texto], i) => `<button type="button" class="captura-color" data-color="${valor}" style="--muestra:${valor}" aria-label="${texto}" title="${texto}" aria-pressed="${i === 0}"></button>`).join('')}</div>
      <input class="captura-texto" maxlength="120" placeholder="Escribe aquí y haz clic en la imagen" aria-label="Texto de la marca" hidden>
    </div>
    <div class="captura-lienzo"><canvas></canvas></div>
    <div class="captura-barra">
      <div class="captura-grupo">${boton('data-accion="deshacer"', 'undo-2', 'Deshacer')}${boton('data-accion="limpiar"', 'trash-2', 'Quitar marcas')}</div>
      <div class="captura-grupo">${boton('data-accion="cerrar"', 'x', 'Cerrar')}${boton('data-accion="copiar"', 'copy', 'Copiar')}<button type="button" class="boton boton-primario" data-accion="guardar">${icono('download')}Descargar</button></div>
    </div>`;
  document.body.append(dialogo);
  pintarIconos(dialogo);
  const canvas = dialogo.querySelector('canvas');
  canvas.width = base.width;
  canvas.height = base.height;
  const lienzo = canvas.getContext('2d');
  const campo = dialogo.querySelector('.captura-texto');
  let marcas = [];
  const historial = [];
  let herramienta = 'rect';
  let color = COLORES[0][0];
  let gesto = null;

  const pintar = () => {
    lienzo.drawImage(base, 0, 0);
    for (const marca of marcas) dibujar(lienzo, marca);
  };
  const recordar = () => historial.push(marcas.map((marca) => ({ ...marca })));
  const punto = (evento) => {
    const caja = canvas.getBoundingClientRect();
    return { x: (evento.clientX - caja.left) * (canvas.width / caja.width), y: (evento.clientY - caja.top) * (canvas.height / caja.height) };
  };
  const bajo = ({ x, y }) => marcas.findLast((marca) => x >= Math.min(marca.x, marca.x2) - 12 && x <= Math.max(marca.x, marca.x2) + 12 && y >= Math.min(marca.y, marca.y2) - 12 && y <= Math.max(marca.y, marca.y2) + 12);

  canvas.addEventListener('pointerdown', (evento) => {
    const inicio = punto(evento);
    if (herramienta === 'texto') {
      evento.preventDefault();
      if (!campo.value.trim()) return campo.focus();
      recordar();
      marcas.push({ tipo: 'texto', ...inicio, x2: inicio.x, y2: inicio.y, color, texto: campo.value.trim() });
      return pintar();
    }
    const marca = herramienta === 'mover' ? bajo(inicio) : { tipo: herramienta, ...inicio, x2: inicio.x, y2: inicio.y, color };
    if (!marca) return;
    recordar();
    if (herramienta !== 'mover') marcas.push(marca);
    gesto = { marca, inicio, origen: { ...marca } };
    canvas.setPointerCapture(evento.pointerId);
  });
  canvas.addEventListener('pointermove', (evento) => {
    if (!gesto) return;
    const { x, y } = punto(evento);
    const { marca, inicio, origen } = gesto;
    if (herramienta === 'mover') {
      const dx = x - inicio.x;
      const dy = y - inicio.y;
      Object.assign(marca, { x: origen.x + dx, y: origen.y + dy, x2: origen.x2 + dx, y2: origen.y2 + dy });
    } else Object.assign(marca, { x2: x, y2: y });
    pintar();
  });
  const soltar = () => {
    if (!gesto) return;
    const { marca } = gesto;
    gesto = null;
    if (herramienta !== 'mover' && Math.hypot(marca.x2 - marca.x, marca.y2 - marca.y) < 6) {
      marcas = historial.pop();
      pintar();
    }
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);

  const imagen = () => new Promise((resolver) => canvas.toBlob(resolver, 'image/png'));
  const marcarElegido = (atributo, valor) => {
    for (const otro of dialogo.querySelectorAll(`[${atributo}]`)) otro.setAttribute('aria-pressed', String(otro.getAttribute(atributo) === valor));
  };
  dialogo.addEventListener('click', async (evento) => {
    const elegido = evento.target.closest('button');
    if (!elegido) return;
    const { herramienta: nueva, color: tono, accion } = elegido.dataset;
    if (nueva) {
      herramienta = nueva;
      marcarElegido('data-herramienta', nueva);
      campo.hidden = nueva !== 'texto';
      if (nueva === 'texto') campo.focus();
    }
    if (tono) {
      color = tono;
      marcarElegido('data-color', tono);
    }
    if (accion === 'deshacer' && historial.length) {
      marcas = historial.pop();
      pintar();
    }
    if (accion === 'limpiar' && marcas.length) {
      recordar();
      marcas = [];
      pintar();
    }
    if (accion === 'cerrar') dialogo.close();
    if (accion === 'copiar') {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': await imagen() })]);
        avisar('Captura copiada', 'ok');
      } catch {
        avisar('El navegador no dejó copiar. Usa Descargar.', 'falla');
      }
    }
    if (accion === 'guardar') {
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(await imagen());
      enlace.download = `${nombre}.png`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000);
    }
  });
  dialogo.addEventListener('keydown', (evento) => {
    if (evento.target !== campo && (evento.ctrlKey || evento.metaKey) && evento.key === 'z' && historial.length) {
      evento.preventDefault();
      marcas = historial.pop();
      pintar();
    }
  });
  dialogo.addEventListener('close', () => dialogo.remove());
  pintar();
  dialogo.showModal();
}

export function capturarImagen(imagen, nombre) {
  if (imagen.hidden || !imagen.naturalWidth) {
    avisar('Todavía no hay pantalla que capturar.', 'falla');
    return;
  }
  const base = document.createElement('canvas');
  base.width = imagen.naturalWidth;
  base.height = imagen.naturalHeight;
  base.getContext('2d').drawImage(imagen, 0, 0);
  abrirEditorCaptura(base, nombre);
}
