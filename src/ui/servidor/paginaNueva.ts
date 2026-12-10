import * as path from 'node:path';
import { ErrorDeUsuario } from './rutas';

export interface AccionSimple { tipo?: string; elemento?: string; valor?: string }

export interface Llamada { metodo: string; conValor: boolean; booleano: boolean }

export const BUSCADORES: Record<string, (valor: string) => string> = {
  boton: (valor) => `getByRole('button', { name: ${literal(valor)} })`,
  enlace: (valor) => `getByRole('link', { name: ${literal(valor)} })`,
  campo: (valor) => `getByLabel(${literal(valor)})`,
  casilla: (valor) => `getByRole('checkbox', { name: ${literal(valor)} })`,
  lista: (valor) => `getByRole('combobox', { name: ${literal(valor)} })`,
  texto: (valor) => `getByText(${literal(valor)})`,
  css: (valor) => `locator(${literal(valor)})`,
};

const PREFIJOS: Record<string, string> = { boton: 'btn', enlace: 'lnk', campo: 'input', casilla: 'chk', lista: 'lista', texto: 'txt', css: 'elemento' };
const TIPOS = new Set(['ir', 'clic', 'escribir', 'elegir', 'ver']);

export function literal(valor: string): string {
  return `'${valor.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replace(/\r?\n/g, ' ')}'`;
}

export function palabrasDe(texto: string): string[] {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
}

export function enMayusculas(texto: string): string {
  return palabrasDe(texto).slice(0, 8).map((palabra) => palabra[0].toUpperCase() + palabra.slice(1)).join('');
}

export function buscador(elemento: string): { tipo: string; valor: string; expresion: string } {
  const [tipo, ...resto] = elemento.split(':');
  const conocido = Object.hasOwn(BUSCADORES, tipo) && resto.length > 0;
  const valor = conocido ? resto.join(':') : elemento;
  return { tipo: conocido ? tipo : 'css', valor, expresion: BUSCADORES[conocido ? tipo : 'css'](valor) };
}

export function revisarAccion(accion: AccionSimple, frase: string): { tipo: string; elemento: string; valor: string } {
  const tipo = String(accion.tipo);
  const elemento = String(accion.elemento ?? '').trim().replace(/^\w+:$/, '');
  const valor = String(accion.valor ?? '').trim();
  if (!TIPOS.has(tipo)) throw new ErrorDeUsuario(`No conozco la acción "${tipo}".`);
  if (tipo !== 'ir' && !elemento) throw new ErrorDeUsuario(`Falta decir sobre qué elemento (paso "${frase}").`);
  if (tipo === 'ir' && !valor) throw new ErrorDeUsuario(`Falta la dirección a abrir (paso "${frase}").`);
  if ((tipo === 'escribir' || tipo === 'elegir') && !valor) throw new ErrorDeUsuario(`Falta qué ${tipo} (paso "${frase}").`);
  return { tipo, elemento, valor };
}

export function enLinea(pagina: string, accion: { tipo: string; elemento: string }, valor: string): string {
  if (accion.tipo === 'ir') return `await ${pagina}.goto(${valor})`;
  const elemento = `${pagina}.${buscador(accion.elemento).expresion}`;
  if (accion.tipo === 'clic') return `await ${elemento}.click()`;
  if (accion.tipo === 'escribir') return `await ${elemento}.fill(${valor})`;
  if (accion.tipo === 'elegir') return `await ${elemento}.selectOption({ label: ${valor} })`;
  return `await ${elemento}.waitFor({ state: 'visible' })`;
}

export interface Base { clase: string; archivo: string; texto: string; metodos: string[] }

function moverImport(linea: string, desde: string, hacia: string): string {
  return linea.replace(/from\s+(['"])(\.[^'"]+)\1/, (_todo, _comilla, relativa) => {
    const completa = path.posix.join(path.posix.dirname(desde), relativa);
    const nueva = path.posix.relative(path.posix.dirname(hacia), completa);
    return `from '${nueva.startsWith('.') ? nueva : `./${nueva}`}'`;
  });
}

export function crearPagina(ruta: string, clase: string, base: Base | null) {
  const firma = base ? /constructor\s*\(([\s\S]*?)\)\s*\{/.exec(base.texto)?.[1] ?? '' : '';
  const parametros = firma.split(',').map((parte) => parte.replace(/\b(private|public|protected|readonly)\b/g, '').trim()).filter(Boolean)
    .map((parte) => ({ nombre: parte.split(':')[0].replace('?', '').trim(), tipo: parte.split(':').slice(1).join(':').split('=')[0].trim() }));
  const campos = new Map<string, string>();
  const metodos = new Map<string, string>();
  const tiene = (metodo: string) => Boolean(base?.metodos.includes(metodo));

  const campo = (elemento: string): { nombre: string; rotulo: string } => {
    const { tipo, valor, expresion } = buscador(elemento);
    const rotulo = valor.replace(/\s+/g, ' ');
    const raiz = `${PREFIJOS[tipo]}${enMayusculas(valor) || 'Elemento'}`;
    let nombre = raiz;
    for (let numero = 2; campos.has(nombre) && campos.get(nombre) !== expresion; numero++) nombre = `${raiz}${numero}`;
    campos.set(nombre, expresion);
    return { nombre, rotulo };
  };

  const agregar = (accion: { tipo: string; elemento: string }): Llamada => {
    if (accion.tipo === 'ir') {
      metodos.set('abrirPagina', `  async abrirPagina(url: string): Promise<void> {\n    ${tiene('navegar') ? "await this.navegar(url, 'Abrir la página', 'Se abre la página');" : 'await this.page.goto(url);'}\n  }`);
      return { metodo: 'abrirPagina', conValor: true, booleano: false };
    }
    const { nombre, rotulo } = campo(accion.elemento);
    const sufijo = nombre.replace(new RegExp(`^${PREFIJOS[buscador(accion.elemento).tipo]}`), '');
    const este = `this.${nombre}`;
    if (accion.tipo === 'ver') {
      const metodo = `seVe${sufijo}`;
      metodos.set(metodo, `  async ${metodo}(): Promise<boolean> {\n    try {\n      await ${este}.waitFor({ state: 'visible' });\n      return true;\n    } catch {\n      return false;\n    }\n  }`);
      return { metodo, conValor: false, booleano: true };
    }
    const [verbo, titulo, deBase, directo] = accion.tipo === 'clic'
      ? ['clic', `Clic en ${rotulo}`, 'click', 'click()']
      : accion.tipo === 'escribir'
        ? ['escribir', `Escribir en ${rotulo}`, 'sendKeys', 'fill(valor)']
        : ['elegir', `Elegir en ${rotulo}`, 'selectText', 'selectOption({ label: valor })'];
    const conValor = accion.tipo !== 'clic';
    const metodo = `${verbo}${sufijo}`;
    const descripcion = accion.tipo === 'clic' ? titulo : accion.tipo === 'escribir' ? `Se escribe en ${rotulo}` : `Se elige en ${rotulo}`;
    const cuerpo = tiene(deBase)
      ? `await this.${deBase}(${este}, ${conValor ? 'valor, ' : ''}${literal(titulo)}, ${literal(descripcion)});`
      : `await ${este}.${directo};`;
    metodos.set(metodo, `  async ${metodo}(${conValor ? 'valor: string' : ''}): Promise<void> {\n    ${cuerpo}\n  }`);
    return { metodo, conValor, booleano: false };
  };

  const texto = (): string => {
    const importados = base ? base.texto.split('\n').filter((linea) => /^import\s/.test(linea)) : [];
    const tipos = parametros.flatMap((parametro) => importados.filter((linea) => new RegExp(`[{,]\\s*(?:type\\s+)?${parametro.tipo}\\s*[,}]`).test(linea) && !/\bPage\b/.test(parametro.tipo)));
    const deNavegador = importados.map((linea) => /from\s+['"](playwright|playwright-core|@playwright\/test)['"]/.exec(linea)?.[1]).find(Boolean) ?? '@playwright/test';
    const cabecera = [
      `import type { ${campos.size ? 'Locator, ' : ''}Page } from '${deNavegador}';`,
      ...new Set(tipos.map((linea) => moverImport(linea, base!.archivo, ruta))),
      ...(base ? [`import { ${base.clase} } from '${moverImport(`from './${path.posix.basename(base.archivo).replace(/\.[jt]s$/, '')}'`, base.archivo, ruta).slice(6, -1)}';`] : []),
    ];
    const declarados = [...campos.keys()].map((nombre) => `  private readonly ${nombre}: Locator;`);
    const asignados = [...campos].map(([nombre, expresion]) => `    this.${nombre} = page.${expresion};`);
    const constructor = base
      ? [`  constructor(${parametros.map((parametro) => `${parametro.nombre}: ${parametro.tipo}`).join(', ')}) {`, `    super(${parametros.map((parametro) => parametro.nombre).join(', ')});`, ...asignados, '  }']
      : ['  constructor(private readonly page: Page) {', ...asignados, '  }'];
    return `${cabecera.join('\n')}\n\nexport class ${clase}${base ? ` extends ${base.clase}` : ''} {\n${declarados.length ? `${declarados.join('\n')}\n\n` : ''}${constructor.join('\n')}\n\n${[...metodos.values()].join('\n\n')}\n}\n`;
  };

  return { agregar, texto, parametros: base ? parametros.map((parametro) => parametro.nombre) : ['page'], usada: () => metodos.size > 0 };
}
