import { api } from './api.js';
import { cifraDeTokens } from './consumo.js';

export function iniciarTokensLateral() {
  const bloque = document.querySelector('#tokens-lateral');
  if (!bloque) return;
  const valor = bloque.querySelector('strong');
  async function actualizar() {
    if (document.hidden) return;
    try {
      const { automatizacion } = await api('GET', '/api/automatizacion');
      const tokens = automatizacion?.tokens ?? 0;
      bloque.hidden = tokens <= 0;
      valor.textContent = cifraDeTokens(tokens);
      bloque.title = `${tokens.toLocaleString('es-CL')} tokens en la última corrida`;
    } catch {
      bloque.hidden = true;
    }
  }
  void actualizar();
  setInterval(actualizar, 5000);
  addEventListener('hashchange', () => void actualizar());
}
