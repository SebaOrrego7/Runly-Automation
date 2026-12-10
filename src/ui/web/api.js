import { icono, pintarIconos } from './iconos.js';

export class ErrorApi extends Error {
  constructor(mensaje, estado, datos) {
    super(mensaje);
    this.estado = estado;
    this.datos = datos;
  }
}

const APAGADO = 'Runly se apagó. Ábrelo de nuevo con doble clic en "Abrir automatizador.vbs" y vuelve a intentarlo.';

async function pedir(ruta, opciones) {
  try {
    return await fetch(ruta, opciones);
  } catch {
    throw new ErrorApi(APAGADO, 0, { apagado: true });
  }
}

async function respuestaJson(respuesta) {
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new ErrorApi(datos.error ?? `Error ${respuesta.status}`, respuesta.status, datos);
  return datos;
}

export async function api(metodo, ruta, cuerpo) {
  const respuesta = await pedir(ruta, {
    method: metodo,
    headers: cuerpo === undefined ? {} : { 'Content-Type': 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  return respuestaJson(respuesta);
}

export async function subirExcel(archivo, requerimiento) {
  const encabezados = { 'Content-Type': 'application/octet-stream', 'x-nombre-archivo': encodeURIComponent(archivo.name) };
  if (requerimiento) encabezados['x-requerimiento'] = requerimiento;
  const respuesta = await pedir('/api/requerimientos/subir', { method: 'POST', headers: encabezados, body: archivo });
  return respuestaJson(respuesta);
}

export async function subirDocumento(archivo, requerimiento) {
  const encabezados = { 'Content-Type': 'application/octet-stream', 'x-nombre-archivo': encodeURIComponent(archivo.name) };
  if (requerimiento) encabezados['x-requerimiento'] = requerimiento;
  const respuesta = await pedir('/api/requerimientos/subir-documento', { method: 'POST', headers: encabezados, body: archivo });
  return respuestaJson(respuesta);
}

export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (caracter) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[caracter]);
}

export function rutaArchivo(relativa) {
  return `/${relativa.split('/').map(encodeURIComponent).join('/')}`;
}

export function fechaCorta(iso) {
  if (!iso) return '';
  const fecha = new Date(iso);
  const hoy = new Date();
  const hora = fecha.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  if (fecha.toDateString() === hoy.toDateString()) return `hoy, ${hora}`;
  return `${fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}, ${hora}`;
}

export function avisar(mensaje, tipo = 'info') {
  const contenedor = document.getElementById('avisos');
  const aviso = document.createElement('div');
  aviso.className = `aviso aviso-${tipo}`;
  const dibujo = document.createElement('span');
  dibujo.className = 'aviso-dibujo';
  dibujo.setAttribute('aria-hidden', 'true');
  dibujo.innerHTML = icono(tipo === 'ok' ? 'circle-check' : tipo === 'falla' ? 'circle-x' : 'info');
  const texto = document.createElement('span');
  texto.textContent = mensaje;
  aviso.append(dibujo, texto);
  pintarIconos(aviso);
  contenedor.append(aviso);
  setTimeout(() => aviso.remove(), tipo === 'falla' ? 5000 : 3000);
}

export function spinner(tamano = '') {
  return `<span class="spinner ${tamano}" role="presentation"></span>`;
}

export async function conCarga(boton, texto, accion) {
  const original = boton.innerHTML;
  boton.disabled = true;
  boton.setAttribute('aria-busy', 'true');
  boton.innerHTML = `${spinner('chico')}${esc(texto)}`;
  try {
    return await accion();
  } finally {
    if (boton.isConnected) {
      boton.disabled = false;
      boton.removeAttribute('aria-busy');
      boton.innerHTML = original;
    }
  }
}

export function irA(url, texto) {
  const capa = document.createElement('div');
  capa.className = 'capa-carga';
  capa.setAttribute('role', 'status');
  capa.innerHTML = `${spinner('grande')}<strong>${esc(texto)}</strong><span class="texto-suave">Se abre en esta misma pestaña.</span>`;
  document.body.append(capa);
  addEventListener('pageshow', () => capa.remove(), { once: true });
  location.href = url;
}
