import { api, avisar, conCarga, esc } from './api.js';
import { conClaude, elegirAsistente } from './asistente.js';
import { confirmar } from './confirmar.js';
import { icono, pintarIconos } from './iconos.js';

export function campoPrevia() {
  return `<div class="previa-columnas" aria-live="polite">
    <p class="sin-casos" hidden>${icono('triangle-alert')}<span></span></p>
    <details class="previa-casos" open><summary></summary><ul></ul></details>
    <button class="enlace-boton" type="button" data-leer-claude>${icono('sparkles')}¿La tabla es muy distinta? Que la lea Claude</button>
  </div>`;
}

export function activarPrevia(contenedor, requerimiento, alLeer) {
  const formulario = contenedor.querySelector('#form-columnas');
  const caja = formulario.querySelector('.previa-columnas');
  const ruta = `/api/requerimientos/${encodeURIComponent(requerimiento)}`;
  let pedido = 0;

  async function actualizar() {
    const { modulo, url, nota, ...columnas } = Object.fromEntries(new FormData(formulario));
    const mio = ++pedido;
    try {
      const { total, casos } = await api('POST', `${ruta}/previa`, columnas);
      if (mio !== pedido) return;
      contenedor.querySelector('#titulo-confirmacion').textContent = total ? `Encontramos ${total} ${total === 1 ? 'caso' : 'casos'}` : 'Todavía no encuentro casos';
      caja.querySelector('.sin-casos').hidden = total > 0;
      caja.querySelector('.sin-casos span').innerHTML = columnas.nombre || columnas.pasos
        ? 'No hay filas con casos debajo de los encabezados. Revisa la hoja o indica la fila del primer caso.'
        : 'No salen casos. Elige arriba la columna de <strong>Nombre</strong> o de <strong>Pasos</strong> (el ID es opcional).';
      const lista = caja.querySelector('.previa-casos');
      lista.hidden = !total;
      lista.querySelector('summary').textContent = total > casos.length ? `Así quedan (primeros ${casos.length} de ${total})` : 'Así quedan';
      lista.querySelector('ul').innerHTML = casos.map((caso) => {
        const pasos = (caso.pasos ?? '').split('\n').filter((linea) => linea.trim()).length;
        return `<li><span class="chip">${esc(caso.id)}</span><span class="fila-nombre">${esc(caso.nombre || 'Sin nombre')}</span><span class="texto-suave">${pasos} ${pasos === 1 ? 'paso' : 'pasos'}</span></li>`;
      }).join('');
      const aviso = formulario.querySelector('.aviso-sin-esperado');
      if (aviso) aviso.hidden = !total || Boolean(columnas.esperado);
      for (const boton of formulario.querySelectorAll('button[type="submit"]')) {
        boton.disabled = !total;
        if (boton.value === 'todos') boton.firstChild.textContent = `Crear las ${total} pruebas`;
      }
    } catch (error) {
      avisar(error.message, 'falla');
    }
  }

  formulario.addEventListener('change', (evento) => {
    if (evento.target.matches('.rejilla-campos select, .rejilla-campos input')) void actualizar();
  });
  caja.querySelector('[data-leer-claude]').addEventListener('click', async (evento) => {
    const boton = evento.currentTarget;
    if (!conClaude()) await elegirAsistente();
    if (!conClaude()) return;
    if (!await confirmar({ titulo: '¿Que Claude lea la tabla?', texto: 'Gasta tokens de tu cuenta y puede tardar un minuto. Después revisas los casos.', aceptar: 'Que la lea', cancelar: 'No', dibujo: 'sparkles' })) return;
    await conCarga(boton, 'Claude está leyendo…', async () => {
      try {
        alLeer(await api('POST', `${ruta}/leer-con-claude`));
      } catch (error) {
        avisar(error.message, 'falla');
      }
    });
  });
  pintarIconos(caja);
  void actualizar();
}
