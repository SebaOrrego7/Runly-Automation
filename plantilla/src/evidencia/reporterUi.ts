import * as fs from 'node:fs';
import * as path from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult, TestStep } from '@playwright/test/reporter';
import { rutaDelFeature } from './rutaFeature';

export const CARPETA_UI = path.join('target', 'ui');

type Evento = Record<string, unknown> & { tipo: string };

const RESULTADOS_FALLIDOS = ['failed', 'timedOut', 'interrupted'];

function sinColores(texto: string): string {
  return texto.replace(/\u001b\[[0-9;]*m/g, '');
}

function primerMensaje(error: { message?: string } | undefined): string | undefined {
  const mensaje = error?.message ? sinColores(error.message).trim() : '';
  const sinCodigo = /Missing step(?: definition)?s?:?\s*(?:Given|When|Then|And|But|\*)?\s*(.*)/.exec(mensaje.split('\n')[0] ?? '')?.[1];
  if (sinCodigo !== undefined) return `Falta automatizar el paso «${sinCodigo}»: pide a Claude que lo escriba o cámbialo en «Editar» por un paso disponible.`;
  return mensaje ? mensaje.split('\n')[0] : undefined;
}

export function tituloDelEscenario(prueba: TestCase): string {
  const grupo = prueba.parent as unknown as { type?: string; title: string; parent?: { type?: string } } | undefined;
  return grupo?.type === 'describe' && grupo.parent?.type === 'describe' ? grupo.title : prueba.title;
}

function imagenDelPaso(paso: TestStep): Buffer | null {
  const pendientes: TestStep[] = [paso];
  while (pendientes.length > 0) {
    const actual = pendientes.shift() as TestStep;
    const imagen = (actual.attachments ?? []).find((adjunto) => adjunto.contentType?.startsWith('image/') && adjunto.body);
    if (imagen?.body) return imagen.body;
    pendientes.push(...(actual.steps ?? []).filter((hijo) => hijo.category === 'test.attach'));
  }
  return null;
}

export default class ReporterUi implements Reporter {
  private readonly carpeta: string;
  private readonly idsDePasos = new WeakMap<TestStep, string>();
  private readonly actualizadosEnEstaEjecucion = new Set<string>();
  private contadorPasos = 0;

  constructor(opciones: { carpeta?: string } = {}) {
    this.carpeta = path.resolve(opciones.carpeta ?? CARPETA_UI);
  }

  private get archivoEventos(): string {
    return path.join(this.carpeta, 'ejecucion.ndjson');
  }

  private get archivoEstado(): string {
    return path.join(this.carpeta, 'estado.json');
  }

  private emitir(evento: Evento): void {
    fs.appendFileSync(this.archivoEventos, `${JSON.stringify({ ...evento, hora: new Date().toISOString() })}\n`);
  }

  onBegin(_config: FullConfig, suite: Suite): void {
    fs.mkdirSync(path.join(this.carpeta, 'capturas'), { recursive: true });
    fs.writeFileSync(this.archivoEventos, '');
    this.emitir({ tipo: 'inicio', total: suite.allTests().length });
  }

  onTestBegin(prueba: TestCase): void {
    this.emitir({
      tipo: 'escenario', estado: 'inicio', id: prueba.id, titulo: tituloDelEscenario(prueba),
      ejemplo: tituloDelEscenario(prueba) === prueba.title ? undefined : prueba.title,
      rutaFeature: rutaDelFeature(prueba.location.file),
    });
  }

  onStepBegin(prueba: TestCase, _resultado: TestResult, paso: TestStep): void {
    if (paso.category !== 'test.step') return;
    const idPaso = `${prueba.id}-${++this.contadorPasos}`;
    this.idsDePasos.set(paso, idPaso);
    this.emitir({
      tipo: 'paso', estado: 'inicio', idEscenario: prueba.id, idPaso,
      padre: paso.parent ? this.idsDePasos.get(paso.parent) : undefined, titulo: paso.title,
    });
  }

  onStepEnd(prueba: TestCase, _resultado: TestResult, paso: TestStep): void {
    const idPaso = this.idsDePasos.get(paso);
    if (paso.category !== 'test.step' || !idPaso) return;
    const imagen = imagenDelPaso(paso);
    let captura: string | undefined;
    if (imagen) {
      captura = `capturas/${idPaso}.jpg`;
      fs.mkdirSync(path.join(this.carpeta, 'capturas'), { recursive: true });
      fs.writeFileSync(path.join(this.carpeta, 'capturas', `${idPaso}.jpg`), imagen);
    }
    this.emitir({
      tipo: 'paso', estado: 'fin', idEscenario: prueba.id, idPaso, titulo: paso.title,
      resultado: paso.error ? 'failed' : 'passed', error: primerMensaje(paso.error), captura,
    });
  }

  onTestEnd(prueba: TestCase, resultado: TestResult): void {
    const rutaFeature = rutaDelFeature(prueba.location.file);
    const titulo = tituloDelEscenario(prueba);
    const error = primerMensaje(resultado.error);
    this.emitir({ tipo: 'escenario', estado: 'fin', id: prueba.id, titulo, rutaFeature, resultado: resultado.status, error });
    this.actualizarEstado(`${rutaFeature} › ${titulo}`, resultado.status, error);
  }

  private actualizarEstado(clave: string, resultado: string, error: string | undefined): void {
    let estado: Record<string, { resultado: string; fecha: string; error?: string }> = {};
    try {
      estado = JSON.parse(fs.readFileSync(this.archivoEstado, 'utf-8'));
    } catch {
      estado = {};
    }
    const anterior = estado[clave];
    const yaFallo = this.actualizadosEnEstaEjecucion.has(clave) && anterior && RESULTADOS_FALLIDOS.includes(anterior.resultado);
    if (!yaFallo) estado[clave] = { resultado, fecha: new Date().toISOString(), error };
    this.actualizadosEnEstaEjecucion.add(clave);
    fs.mkdirSync(this.carpeta, { recursive: true });
    fs.writeFileSync(this.archivoEstado, JSON.stringify(estado, null, 2));
  }

  onEnd(resultado: FullResult): void {
    this.emitir({ tipo: 'fin', resultado: resultado.status });
  }

  printsToStdio(): boolean {
    return false;
  }
}
