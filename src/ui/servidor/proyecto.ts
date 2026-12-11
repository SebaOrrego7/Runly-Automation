import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { detectarProyecto, esCarpetaPersonal, guardarPerfil, leerPerfil, SIN_PESO, SUBCARPETA } from './perfil';
import { copiarPlantilla, DIR_PLANTILLA } from './plantilla';
import { exigirRequisitos } from './requisitos';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

const INSTALAR = 'npm install --no-audit --no-fund';

export function crearProyecto(carpeta: string, instalar = INSTALAR): Promise<void> {
  fs.mkdirSync(carpeta, { recursive: true });
  copiarPlantilla(DIR_PLANTILLA, carpeta);
  return new Promise((resolver, rechazar) => {
    const proceso = spawn(instalar, { cwd: carpeta, shell: true, windowsHide: true });
    let salida = '';
    const juntar = (parte: Buffer): void => { salida = (salida + parte.toString()).slice(-600); };
    proceso.stdout.on('data', juntar);
    proceso.stderr.on('data', juntar);
    proceso.on('close', (codigo) => {
      if (codigo !== 0) return rechazar(new ErrorDeUsuario(`No se pudieron instalar las dependencias. Revisa tu red y reintenta. ${salida.trim()}`));
      guardarPerfil(carpeta, { tipo: 'plantilla' });
      resolver();
    });
  });
}

function abrirEn(carpeta: string): Promise<string> {
  const registro = path.join(carpeta, 'target', 'ui', 'servidor.json');
  fs.rmSync(registro, { force: true });
  const guion = process.argv[1];
  spawn(process.execPath, [...(guion.endsWith('.ts') ? ['--import', 'tsx'] : []), guion, '--oculto', '--sin-abrir', '--sin-actualizar'], {
    cwd: carpeta, detached: true, windowsHide: true, stdio: 'ignore',
  }).unref();
  return new Promise((resolver, rechazar) => {
    const limite = Date.now() + 20_000;
    const revisar = (): void => {
      try {
        resolver(`http://127.0.0.1:${JSON.parse(fs.readFileSync(registro, 'utf8')).puerto}/`);
      } catch {
        if (Date.now() > limite) rechazar(new ErrorDeUsuario(`No se pudo abrir Runly en ${path.basename(carpeta)}. Ábrelo con /runly desde esa carpeta.`));
        else setTimeout(revisar, 300);
      }
    };
    revisar();
  });
}

const aMedias = (carpeta: string): boolean => leerPerfil(carpeta)?.tipo === 'plantilla'
  || (fs.existsSync(path.join(carpeta, 'package.json')) && !fs.existsSync(path.join(carpeta, 'node_modules')) && fs.existsSync(path.join(carpeta, 'src', 'scripts', 'ejecutar.ts')));

const sinUsar = (carpeta: string): boolean => aMedias(carpeta) || fs.readdirSync(carpeta).every((nombre) => SIN_PESO.test(nombre));

export function problemaDeDestino(carpeta: string, casa: string = os.homedir(), abrir = false): string {
  if (esCarpetaPersonal(carpeta, casa)) return 'Es una carpeta personal: entra en otra o crea una nueva.';
  if (abrir) return '';
  if (leerPerfil(carpeta)?.tipo === 'plantilla' && fs.existsSync(path.join(carpeta, 'node_modules'))) return '';
  if (!sinUsar(carpeta)) return 'Ya tiene cosas: elige una vacía o crea una nueva.';
  return '';
}

export const esRutaLocal = (ruta: string): boolean => path.isAbsolute(ruta) && !/^[\\/]{2}/.test(ruta);

export function listarCarpetas(pedida?: string, casa: string = os.homedir(), abrir = false) {
  const existe = Boolean(pedida) && esRutaLocal(pedida!) && fs.existsSync(pedida!) && fs.statSync(pedida!).isDirectory();
  const ruta = existe ? path.resolve(pedida!) : casa;
  let entradas: fs.Dirent[];
  try {
    entradas = fs.readdirSync(ruta, { withFileTypes: true });
  } catch {
    throw new ErrorDeUsuario('No tienes permiso para abrir esa carpeta.', 403);
  }
  const carpetas = entradas.filter((entrada) => entrada.isDirectory() && !/^[.$]/.test(entrada.name) && !['node_modules', 'AppData'].includes(entrada.name))
    .map((entrada) => entrada.name).sort((a, b) => a.localeCompare(b, 'es')).slice(0, 500);
  const atajos = [['Mi usuario', ''], ['Escritorio', 'Desktop'], ['Documentos', 'Documents']]
    .map(([nombre, sub]) => ({ nombre, ruta: path.join(casa, sub) })).filter((atajo) => fs.existsSync(atajo.ruta));
  const padre = path.dirname(ruta);
  return { ruta, padre: padre === ruta ? '' : padre, carpetas, atajos, problema: problemaDeDestino(ruta, casa, abrir) };
}

export function carpetaNueva(raiz: string, nombre: string): string {
  const limpio = nombre.trim();
  if (!/^[\p{L}\p{N}_][\p{L}\p{N}_ -]{0,59}$/u.test(limpio)) throw new ErrorDeUsuario('El nombre de la carpeta solo puede tener letras, números, espacios y guiones.');
  const carpeta = path.join(raiz, limpio);
  if (!aMedias(carpeta) && fs.existsSync(carpeta) && (!fs.statSync(carpeta).isDirectory() || fs.readdirSync(carpeta).length)) throw new ErrorDeUsuario(`Ya existe "${limpio}" y tiene cosas. Elige otro nombre.`, 409);
  return carpeta;
}

function estadoDelProyecto() {
  const { situacion, perfil, ejemplos } = detectarProyecto(RAIZ);
  return {
    nombre: path.basename(RAIZ),
    ruta: RAIZ,
    guardado: leerPerfil(RAIZ),
    instalado: fs.existsSync(path.join(RAIZ, 'node_modules')),
    situacion,
    detectado: perfil,
    ejemplos,
  };
}

export function registrarProyecto(enrutador: Enrutador): void {
  let creando = false;
  const unaVez = async <T>(accion: () => Promise<T>): Promise<T> => {
    if (creando) throw new ErrorDeUsuario('Ya se está creando el proyecto.', 409);
    creando = true;
    try {
      return await accion();
    } finally {
      creando = false;
    }
  };

  enrutador.ruta('GET', '/api/proyecto', (_pedido, res) => {
    responderJson(res, 200, estadoDelProyecto());
  });

  enrutador.ruta('PUT', '/api/proyecto', async ({ req }, res) => {
    if (esCarpetaPersonal(RAIZ)) throw new ErrorDeUsuario('Esta es una carpeta personal. Abre Runly dentro de la carpeta de tu proyecto.', 409);
    guardarPerfil(RAIZ, { ...await leerJson<Record<string, unknown>>(req), tipo: 'existente' });
    responderJson(res, 200, estadoDelProyecto());
  });

  enrutador.ruta('POST', '/api/proyecto/nuevo', async (_pedido, res) => {
    const pendiente = leerPerfil(RAIZ)?.tipo === 'plantilla' && !fs.existsSync(path.join(RAIZ, 'node_modules'));
    if (!pendiente && detectarProyecto(RAIZ).situacion !== 'nuevo') throw new ErrorDeUsuario('Esta carpeta ya tiene un proyecto.', 409);
    await unaVez(() => {
      exigirRequisitos();
      return crearProyecto(RAIZ);
    });
    responderJson(res, 200, estadoDelProyecto());
  });

  enrutador.ruta('GET', '/api/carpetas', ({ url }, res) => {
    responderJson(res, 200, listarCarpetas(url.searchParams.get('ruta') ?? path.dirname(RAIZ), os.homedir(), url.searchParams.has('abrir')));
  });

  enrutador.ruta('POST', '/api/carpetas', async ({ req }, res) => {
    const { dentro, nombre } = await leerJson<{ dentro?: string; nombre?: string }>(req);
    const carpeta = carpetaNueva(listarCarpetas(dentro).ruta, String(nombre ?? ''));
    fs.mkdirSync(carpeta, { recursive: true });
    responderJson(res, 200, listarCarpetas(carpeta));
  });

  enrutador.ruta('POST', '/api/proyecto/carpeta', async ({ req }, res) => {
    const { ruta, abrir } = await leerJson<{ ruta?: string; abrir?: boolean }>(req);
    const carpeta = path.resolve(String(ruta ?? ''));
    if (!ruta || !esRutaLocal(ruta) || !fs.existsSync(carpeta) || !fs.statSync(carpeta).isDirectory()) throw new ErrorDeUsuario('Elige una carpeta.');
    const problema = problemaDeDestino(carpeta, os.homedir(), abrir === true);
    if (problema) throw new ErrorDeUsuario(problema, 409);
    const url = await unaVez(async () => {
      if (!fs.existsSync(path.join(carpeta, 'node_modules')) && sinUsar(carpeta)) {
        exigirRequisitos();
        await crearProyecto(carpeta);
      }
      return abrirEn(carpeta);
    });
    responderJson(res, 200, { url });
  });

  enrutador.ruta('POST', '/api/proyecto/subcarpeta', async (_pedido, res) => {
    const carpeta = path.join(RAIZ, SUBCARPETA);
    const url = await unaVez(async () => {
      const listo = leerPerfil(carpeta)?.tipo === 'plantilla' && fs.existsSync(path.join(carpeta, 'node_modules'));
      if (!listo) {
        if (fs.existsSync(carpeta) && !leerPerfil(carpeta) && fs.readdirSync(carpeta).length) throw new ErrorDeUsuario(`La carpeta ${SUBCARPETA} ya existe y tiene otras cosas.`, 409);
        exigirRequisitos();
        await crearProyecto(carpeta);
      }
      guardarPerfil(RAIZ, { tipo: 'subcarpeta' });
      return abrirEn(carpeta);
    });
    responderJson(res, 200, { url });
  });
}
