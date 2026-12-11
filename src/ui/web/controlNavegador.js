import { api, avisar } from './api.js';
import { icono, pintarIconos } from './iconos.js';

const TECLAS = new Set(['Enter', 'Tab', 'Backspace', 'Delete', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);

export async function abrirControl() {
  if (document.querySelector('.control-navegador')) return;
  const { pausado, url } = await api('POST', '/api/navegador/abrir');
  const dialogo = document.createElement('dialog');
  dialogo.className = 'control-navegador';
  dialogo.setAttribute('aria-label', 'Usar el navegador de Claude');
  dialogo.innerHTML = `<header>
      <button type="button" class="boton-icono boton-control" data-atras aria-label="Atrás" title="Atrás">${icono('arrow-left')}</button>
      <form><input name="url" autocomplete="off" spellcheck="false" placeholder="Escribe una dirección y pulsa Enter" aria-label="Dirección"></form>
      <button type="button" class="boton boton-primario" data-listo>${icono('check')}${pausado ? 'Listo, que siga Claude' : 'Listo'}</button>
    </header>
    <div class="control-pantalla"><img src="/api/vivo?control" alt="Navegador de Claude" draggable="false"><textarea aria-label="Lo que escribas va al navegador" autocomplete="off" spellcheck="false"></textarea></div>
    <p>Haz clic y escribe como en cualquier navegador. Lo que haces aquí va directo al navegador y no gasta tokens.${pausado ? ' Claude está en pausa.' : ' Si inicias sesión, Claude la encontrará abierta.'}</p>`;
  dialogo.querySelector('input[name="url"]').value = url ?? '';
  const imagen = dialogo.querySelector('img');
  const teclado = dialogo.querySelector('textarea');
  let cola = Promise.resolve();
  const enviar = (gesto) => {
    cola = cola.then(() => api('POST', '/api/navegador/gesto', gesto)).catch((error) => avisar(error.message, 'falla'));
  };
  const punto = (evento) => {
    const caja = imagen.getBoundingClientRect();
    const escala = Math.min(caja.width / imagen.naturalWidth, caja.height / imagen.naturalHeight);
    const [ancho, alto] = [imagen.naturalWidth * escala, imagen.naturalHeight * escala];
    const x = (evento.clientX - caja.left - (caja.width - ancho) / 2) / ancho;
    const y = (evento.clientY - caja.top - (caja.height - alto) / 2) / alto;
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
  };
  const pantalla = dialogo.querySelector('.control-pantalla');
  pantalla.addEventListener('mousedown', (evento) => {
    evento.preventDefault();
    teclado.focus();
    const destino = punto(evento);
    if (destino) enviar({ tipo: 'clic', ...destino });
  });
  pantalla.addEventListener('wheel', (evento) => {
    evento.preventDefault();
    const destino = punto(evento);
    if (destino) enviar({ tipo: 'rueda', ...destino, dy: Math.round(evento.deltaY) });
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
    if (!TECLAS.has(evento.key)) return;
    evento.preventDefault();
    enviar({ tipo: 'tecla', tecla: evento.key });
  });
  dialogo.querySelector('form').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const url = evento.target.url.value.trim();
    if (url) enviar({ tipo: 'ir', url: /^https?:\/\//i.test(url) ? url : `https://${url}` });
    teclado.focus();
  });
  dialogo.querySelector('[data-atras]').addEventListener('click', () => enviar({ tipo: 'atras' }));
  dialogo.querySelector('[data-listo]').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('close', async () => {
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
  teclado.focus();
}
