import { esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

function dolares(valor) {
  return `US$${valor.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function elegirCasos(casos, anterior) {
  const hechos = anterior?.casos?.filter((caso) => caso.intentos > 0).length ?? 0;
  const medido = anterior?.costo > 0 && hechos > 0 ? anterior.costo / hechos : 0;
  return new Promise((resolver) => {
    const dialogo = document.createElement('dialog');
    dialogo.className = 'dialogo-casos';
    dialogo.setAttribute('aria-labelledby', 'titulo-elegir');
    dialogo.innerHTML = `<form method="dialog">
      <h2 id="titulo-elegir">¿Qué casos automatizo?</h2>
      <p class="texto-suave">Empieza con pocos para ver cómo queda.</p>
      <ul class="lista-elegir">${casos.map((caso, indice) => `<li><label><input type="checkbox" value="${esc(caso.id)}" ${indice < 3 ? 'checked' : ''}>
        <span><strong>${esc(caso.id)}</strong> ${esc(caso.nombre || 'Sin nombre')}${caso.esperado?.trim() ? '' : ' <span class="pendiente">(sin resultado esperado)</span>'}</span></label></li>`).join('')}</ul>
      <p id="costo-estimado" aria-live="polite"></p>
      <div class="acciones">
        <button class="boton boton-primario boton-grande" type="submit" value="ir">${icono('sparkles')}Automatizar</button>
        <button class="boton" type="submit" value="">Cancelar</button>
      </div>
    </form>`;
    document.body.append(dialogo);
    pintarIconos(dialogo);
    const marcados = () => [...dialogo.querySelectorAll('input:checked')].map((entrada) => entrada.value);
    const calcular = () => {
      const total = marcados().length;
      dialogo.querySelector('#costo-estimado').textContent = total
        ? `${total} ${total === 1 ? 'caso' : 'casos'}. ${medido ? `Tus casos anteriores costaron en promedio ${dolares(medido)} cada uno, según Claude Code.` : 'El costo que informa Claude Code se ve mientras trabaja.'}`
        : 'Marca al menos un caso.';
      dialogo.querySelector('[value="ir"]').disabled = !total;
    };
    dialogo.addEventListener('change', calcular);
    dialogo.addEventListener('close', () => {
      const elegidos = dialogo.returnValue === 'ir' ? marcados() : null;
      dialogo.remove();
      resolver(elegidos);
    });
    calcular();
    dialogo.showModal();
  });
}
