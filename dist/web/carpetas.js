import { api, avisar, esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

export function elegirCarpeta(inicial, { abrir: abrirProyecto = false } = {}) {
  const dialogo = document.createElement('dialog');
  dialogo.className = 'selector-carpetas';
  dialogo.setAttribute('aria-labelledby', 'titulo-carpetas');
  document.body.append(dialogo);
  let datos = null;

  function pintar() {
    dialogo.innerHTML = `<header><h2 id="titulo-carpetas">Elige la carpeta del proyecto</h2><button type="button" class="boton-icono" data-cerrar aria-label="Cerrar">${icono('x')}</button></header>
      <div class="atajos-carpetas">
        <button type="button" class="boton" data-ir="${esc(datos.padre)}" ${datos.padre ? '' : 'disabled'}>${icono('arrow-left')}Subir</button>
        ${datos.atajos.map((atajo) => `<button type="button" class="boton boton-fantasma" data-ir="${esc(atajo.ruta)}">${atajo.nombre}</button>`).join('')}
      </div>
      <code class="ruta-carpetas">${esc(datos.ruta)}</code>
      <ul class="lista-carpetas">${datos.carpetas.map((nombre, indice) => `<li><button type="button" data-entrar="${indice}">${icono('folder-open')}<span>${esc(nombre)}</span></button></li>`).join('') || '<li class="texto-suave">No hay carpetas dentro.</li>'}</ul>
      <form class="nueva-carpeta">
        <input name="nombre" maxlength="60" autocomplete="off" placeholder="Nombre de la carpeta nueva" aria-label="Nombre de la carpeta nueva">
        <button class="boton" type="submit">${icono('folder-plus')}Nueva carpeta</button>
      </form>
      <footer><span class="texto-suave">${esc(datos.problema)}</span><button type="button" class="boton boton-primario" data-elegir ${datos.problema ? 'disabled' : ''}>Usar esta carpeta</button></footer>`;
    pintarIconos(dialogo);
  }

  async function abrir(ruta) {
    try {
      const consulta = new URLSearchParams({ ...(ruta ? { ruta } : {}), ...(abrirProyecto ? { abrir: '1' } : {}) });
      datos = await api('GET', `/api/carpetas${consulta.size ? `?${consulta}` : ''}`);
      pintar();
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  return new Promise((resolver) => {
    let elegida = '';
    dialogo.addEventListener('click', (evento) => {
      const boton = evento.target.closest('button');
      if (!boton) return;
      if (boton.hasAttribute('data-cerrar')) dialogo.close();
      else if (boton.dataset.ir) void abrir(boton.dataset.ir);
      else if (boton.dataset.entrar) void abrir(`${datos.ruta.replace(/[\\/]$/, '')}/${datos.carpetas[Number(boton.dataset.entrar)]}`);
      else if (boton.hasAttribute('data-elegir')) {
        elegida = datos.ruta;
        dialogo.close();
      }
    });
    dialogo.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      try {
        const creada = await api('POST', '/api/carpetas', { dentro: datos.ruta, nombre: evento.target.elements.nombre.value });
        await abrir(creada.ruta);
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
    dialogo.addEventListener('close', () => {
      dialogo.remove();
      resolver(elegida);
    });
    void abrir(inicial).then(() => datos && dialogo.showModal());
  });
}
