import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ } from './archivos';
import { detectarProyecto, guardarPerfil, leerPerfil, SUBCARPETA } from './perfil';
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
  spawn(process.execPath, [...(guion.endsWith('.ts') ? ['--import', 'tsx'] : []), guion, '--oculto', '--sin-abrir'], {
    cwd: carpeta, detached: true, windowsHide: true, stdio: 'ignore',
  }).unref();
  return new Promise((resolver, rechazar) => {
    const limite = Date.now() + 20_000;
    const revisar = (): void => {
      try {
        resolver(`http://127.0.0.1:${JSON.parse(fs.readFileSync(registro, 'utf8')).puerto}/`);
      } catch {
        if (Date.now() > limite) rechazar(new ErrorDeUsuario(`No se pudo abrir Runly en ${SUBCARPETA}. Ábrelo con /runly desde esa carpeta.`));
        else setTimeout(revisar, 300);
      }
    };
    revisar();
  });
}

function estadoDelProyecto() {
  const { situacion, perfil, ejemplos } = detectarProyecto(RAIZ);
  return {
    nombre: path.basename(RAIZ),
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
