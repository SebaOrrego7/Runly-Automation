import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { RAIZ, resolverRutaSegura, rutaRelativa } from './archivos';
import { cargarCatalogo } from './catalogo';
import { CARPETA_FEATURES, pasosSinDefinir } from './escenarios';
import { nuevoEscenario } from './estructura';
import { escribirFeature, type FeatureEditable, leerFeature } from './gherkin';
import { leerCasos } from './planilla';
import { type Enrutador, ErrorDeUsuario, leerJson, responderJson } from './rutas';

function rutaDeFeature(relativa: string | null): string {
  const absoluta = resolverRutaSegura(relativa ?? '');
  const relativaAFeatures = path.relative(CARPETA_FEATURES, absoluta);
  if (relativaAFeatures.startsWith('..') || path.isAbsolute(relativaAFeatures) || !absoluta.endsWith('.feature')) {
    throw new ErrorDeUsuario('Solo se pueden editar archivos .feature dentro de src/features.');
  }
  return absoluta;
}

function analizar(texto: string) {
  const resultado = leerFeature(texto);
  if ('soloTexto' in resultado) return { feature: null, motivo: resultado.motivo, pasosSinDefinir: [] as string[] };
  return { feature: resultado, motivo: null, pasosSinDefinir: pasosSinDefinir(resultado, cargarCatalogo()) };
}

function revisarConBddgen(): Promise<{ ok: boolean; salida: string }> {
  return new Promise((resolver) => {
    const proceso = spawn(process.execPath, [path.join(RAIZ, 'node_modules', 'playwright-bdd', 'dist', 'cli', 'index.js'), 'test'], {
      cwd: RAIZ, windowsHide: true, env: { ...process.env, FORCE_COLOR: '0', PASOS_FALTANTES: 'fail-on-gen' },
    });
    let salida = '';
    proceso.stdout.on('data', (parte: Buffer) => { salida += parte.toString(); });
    proceso.stderr.on('data', (parte: Buffer) => { salida += parte.toString(); });
    proceso.on('close', (codigo) => resolver({ ok: codigo === 0, salida: salida.trim() }));
    proceso.on('error', (error) => resolver({ ok: false, salida: error.message }));
  });
}

export function registrarFeatures(enrutador: Enrutador): void {
  enrutador.ruta('GET', '/api/features', ({ url }, res) => {
    const ruta = rutaDeFeature(url.searchParams.get('ruta'));
    if (!fs.existsSync(ruta)) throw new ErrorDeUsuario('No existe el archivo.', 404);
    const texto = fs.readFileSync(ruta, 'utf-8');
    responderJson(res, 200, { ruta: rutaRelativa(ruta), texto, ...analizar(texto) });
  });

  enrutador.ruta('PUT', '/api/features', async ({ url, req }, res) => {
    const ruta = rutaDeFeature(url.searchParams.get('ruta'));
    const cuerpo = await leerJson<{ texto?: string; feature?: FeatureEditable; crear?: boolean }>(req);
    if (cuerpo.crear && fs.existsSync(ruta)) {
      throw new ErrorDeUsuario('Ya existe un escenario con ese nombre en ese módulo. Cambia el módulo o marca "reemplazarlo".', 409);
    }
    const texto = cuerpo.feature ? escribirFeature(cuerpo.feature) : cuerpo.texto;
    if (typeof texto !== 'string' || !texto.trim()) throw new ErrorDeUsuario('El escenario está vacío.');
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    fs.writeFileSync(ruta, texto.replace(/\r\n/g, '\n'), 'utf-8');
    responderJson(res, 200, { ruta: rutaRelativa(ruta), texto, ...analizar(texto) });
  });

  enrutador.ruta('POST', '/api/features/analizar', async ({ req }, res) => {
    const { texto, feature } = await leerJson<{ texto?: string; feature?: FeatureEditable }>(req);
    const textoFinal = feature ? escribirFeature(feature) : texto ?? '';
    responderJson(res, 200, { texto: textoFinal, ...analizar(textoFinal) });
  });

  enrutador.ruta('POST', '/api/features/borrador', async ({ req }, res) => {
    const { requerimiento, modulo, caso: idCaso } = await leerJson<{ requerimiento?: string; modulo?: string; caso?: string }>(req);
    if (!requerimiento || !modulo || !idCaso) throw new ErrorDeUsuario('Faltan el requerimiento, el módulo o el caso.');
    const caso = leerCasos(requerimiento).casos.find((item) => item.id === idCaso);
    if (!caso) throw new ErrorDeUsuario(`No está el caso ${idCaso} en el Excel.`, 404);
    const { ruta, texto } = nuevoEscenario(caso, requerimiento, modulo);
    responderJson(res, 200, { ruta, texto, existe: fs.existsSync(rutaDeFeature(ruta)), ...analizar(texto) });
  });

  enrutador.ruta('POST', '/api/features/revisar', async (_pedido, res) => {
    responderJson(res, 200, await revisarConBddgen());
  });

  enrutador.ruta('GET', '/api/catalogo', (_pedido, res) => {
    responderJson(res, 200, { pasos: cargarCatalogo() });
  });
}
