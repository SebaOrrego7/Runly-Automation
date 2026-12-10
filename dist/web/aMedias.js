import { api, avisar, esc } from './api.js';
import { confirmar } from './confirmar.js';
import { icono } from './iconos.js';

export async function buscarAMedias(requerimiento, casos) {
  if (!casos.length) return {};
  const { trabajo } = await api('POST', '/api/automatizacion/trabajo', { requerimiento, casos });
  return trabajo;
}

export function botonBorrar(id) {
  return `<button type="button" class="boton-icono borrar-medias" data-borrar-medias="${esc(id)}" aria-label="Borrar lo que quedó a medias de ${esc(id)}" title="Borrar lo que quedó a medias">${icono('trash-2')}</button>`;
}

export async function borrarAMedias(requerimiento, id) {
  const archivos = (await buscarAMedias(requerimiento, [id]))[id];
  if (!archivos) return false;
  const borrar = await confirmar({ titulo: `¿Borrar lo que quedó a medias de ${id}?`, texto: `${archivos.join(', ')}. Guardo una copia en target/runly/descartados. Si lo conservas, la próxima vez Claude sigue desde ahí.`, aceptar: 'Borrar', cancelar: 'Conservar', dibujo: 'circle-help', peligro: true });
  if (!borrar) return false;
  const { borrados, restaurados, conservados } = await api('POST', '/api/automatizacion/descartar', { requerimiento, caso: id });
  const limpios = borrados.length + restaurados.length;
  avisar(conservados.length ? `Dejé sin tocar ${conservados.join(', ')}: cambió después o lo usa otro archivo` : `Limpié ${limpios} ${limpios === 1 ? 'archivo' : 'archivos'}`, 'info');
  return true;
}
