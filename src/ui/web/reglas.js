import { api, avisar, esc } from './api.js';
import { icono, pintarIconos } from './iconos.js';

const propias = (reglas) => reglas.propias.map((texto, indice) => `<li><span>${esc(texto)}</span><button type="button" class="boton-icono" data-quitar-regla="${indice}" aria-label="Quitar la regla ${esc(texto)}">${icono('x')}</button></li>`).join('');

export function campoReglas(reglas) {
  return `<fieldset class="reglas-plan">
    <legend>Reglas para Claude</legend>
    <small class="texto-suave">Quedan guardadas en este proyecto.</small>
    ${reglas.base.map((regla) => `<label class="regla-base"><input type="checkbox" data-regla="${regla.id}" ${reglas.apagadas.includes(regla.id) ? '' : 'checked'}><span>${esc(regla.texto)}</span>${regla.revisada ? '<small title="Runly lo revisa en el código sin gastar tokens">Runly lo revisa</small>' : ''}</label>`).join('')}
    <ul class="reglas-propias">${propias(reglas)}</ul>
    <div class="regla-nueva">
      <input type="text" maxlength="200" autocomplete="off" aria-label="Regla nueva" placeholder="Ej.: usa data-testid cuando exista">
      <button class="boton" type="button" data-agregar-regla>${icono('plus')}Agregar</button>
    </div>
  </fieldset>`;
}

export function activarReglas(contenedor, reglas) {
  const campo = contenedor.querySelector('.reglas-plan');
  const entrada = campo.querySelector('.regla-nueva input');
  const guardar = async (cambio) => {
    try {
      reglas = await api('PUT', '/api/reglas', { apagadas: reglas.apagadas, propias: reglas.propias, ...cambio });
    } catch (error) {
      avisar(error.message, 'falla');
    }
    const lista = campo.querySelector('.reglas-propias');
    lista.innerHTML = propias(reglas);
    pintarIconos(lista);
  };
  const agregar = async () => {
    const texto = entrada.value.trim();
    if (!texto) return entrada.focus();
    entrada.value = '';
    await guardar({ propias: [...reglas.propias, texto] });
  };
  campo.addEventListener('change', (evento) => {
    if (!evento.target.dataset.regla) return;
    void guardar({ apagadas: [...campo.querySelectorAll('[data-regla]')].filter((casilla) => !casilla.checked).map((casilla) => casilla.dataset.regla) });
  });
  campo.addEventListener('click', (evento) => {
    const quitar = evento.target.closest('[data-quitar-regla]');
    if (quitar) void guardar({ propias: reglas.propias.filter((_, indice) => indice !== Number(quitar.dataset.quitarRegla)) });
    if (evento.target.closest('[data-agregar-regla]')) void agregar();
  });
  entrada.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Enter') return;
    evento.preventDefault();
    void agregar();
  });
}
