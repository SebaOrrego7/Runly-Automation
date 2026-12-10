import { api } from './api.js';

let actual = null;

export async function cargarProyecto() {
  actual = await api('GET', '/api/proyecto');
  return actual;
}

export function proyecto() {
  return actual;
}

export function esExistente() {
  return actual?.guardado?.tipo === 'existente';
}

export function faltaConfigurar() {
  const tipo = actual?.guardado?.tipo;
  return !tipo || tipo === 'subcarpeta' || (tipo === 'plantilla' && !actual.instalado);
}
