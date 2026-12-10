import { esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

export function confirmar({ titulo, texto = '', aceptar = 'Aceptar', cancelar = 'Cancelar', dibujo = 'circle-help', peligro = false }) {
  return new Promise((resolver) => {
    const dialogo = document.createElement('dialog');
    dialogo.className = `dialogo-confirmar${peligro ? ' peligro' : ''}`;
    dialogo.setAttribute('aria-labelledby', 'titulo-confirmar');
    dialogo.innerHTML = `<form method="dialog">
      <span class="confirmar-icono">${icono(dibujo)}</span>
      <h2 id="titulo-confirmar">${esc(titulo)}</h2>
      ${texto ? `<p>${esc(texto)}</p>` : ''}
      <div class="confirmar-acciones">
        <button class="boton boton-grande" type="submit" value="">${esc(cancelar)}</button>
        <button class="boton boton-grande ${peligro ? 'boton-peligro' : 'boton-primario'}" type="submit" value="si">${esc(aceptar)}</button>
      </div>
    </form>`;
    document.body.append(dialogo);
    pintarIconos(dialogo);
    dialogo.addEventListener('close', () => {
      const si = dialogo.returnValue === 'si';
      dialogo.remove();
      resolver(si);
    });
    dialogo.showModal();
  });
}
