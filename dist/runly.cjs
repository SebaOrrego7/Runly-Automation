process.env.NODE_PATH = require('node:path').join(process.cwd(), 'node_modules'); require('node:module')._initPaths();
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/ui/servidor/servidor.ts
var servidor_exports = {};
__export(servidor_exports, {
  ARCHIVO_SERVIDOR: () => ARCHIVO_SERVIDOR,
  debeApagarse: () => debeApagarse,
  iniciarServidor: () => iniciarServidor,
  pedidoPropio: () => pedidoPropio
});
module.exports = __toCommonJS(servidor_exports);
var import_node_child_process7 = require("node:child_process");
var fs17 = __toESM(require("node:fs"));
var import_node_http = require("node:http");
var path18 = __toESM(require("node:path"));

// src/ui/servidor/archivos.ts
var path = __toESM(require("node:path"));
var RAIZ = process.cwd();
var CARPETAS_PERMITIDAS = ["planillas", path.join("src", "features"), "target"].map((carpeta) => path.resolve(RAIZ, carpeta));
var RutaNoPermitida = class extends Error {
  constructor(ruta) {
    super(`Ruta no permitida: ${ruta}`);
  }
};
function estaDentro(carpeta, ruta) {
  const relativa = path.relative(carpeta, ruta);
  return relativa === "" || !relativa.startsWith("..") && !path.isAbsolute(relativa);
}
function resolverRutaSegura(relativa) {
  if (path.isAbsolute(relativa) || /^[a-zA-Z]:/.test(relativa) || relativa.startsWith("/")) {
    throw new RutaNoPermitida(relativa);
  }
  const absoluta = path.resolve(RAIZ, relativa.split("\\").join("/"));
  if (!CARPETAS_PERMITIDAS.some((carpeta) => estaDentro(carpeta, absoluta))) throw new RutaNoPermitida(relativa);
  return absoluta;
}
function rutaRelativa(absoluta) {
  return path.relative(RAIZ, absoluta).split(path.sep).join("/");
}

// src/ui/servidor/ejecucion.ts
var import_node_child_process = require("node:child_process");
var import_node_events = require("node:events");
var fs3 = __toESM(require("node:fs"));
var path4 = __toESM(require("node:path"));

// src/ui/servidor/escenarios.ts
var fs2 = __toESM(require("node:fs"));
var path3 = __toESM(require("node:path"));

// src/ui/servidor/catalogo.ts
var fs = __toESM(require("node:fs"));
var path2 = __toESM(require("node:path"));
var CARPETA_STEPS = path2.join(RAIZ, "src", "steps");
var DEFINICION = /\b(?:Given|When|Then|Step)\(\s*(?:(['"`])((?:\\.|(?!\1).)*)\1|(\/(?:\\.|[^/\n])+\/[a-z]*))/g;
function catalogoDesdeCodigo(codigo, archivo) {
  return [...codigo.matchAll(DEFINICION)].map((coincidencia) => ({
    patron: coincidencia[3] ?? coincidencia[2].replace(/\\(.)/g, "$1"),
    archivo
  }));
}
function archivosDeSteps(carpeta) {
  if (!fs.existsSync(carpeta)) return [];
  return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path2.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosDeSteps(ruta);
    return /\.(ts|js)$/.test(entrada.name) ? [ruta] : [];
  });
}
function cargarCatalogo() {
  return archivosDeSteps(CARPETA_STEPS).flatMap((archivo) => catalogoDesdeCodigo(fs.readFileSync(archivo, "utf-8"), rutaRelativa(archivo))).sort((primero, segundo) => primero.patron.localeCompare(segundo.patron, "es"));
}
var PARAMETROS = {
  string: `(?:"[^"]*"|'[^']*')`,
  int: "-?\\d+",
  float: "-?\\d*[.,]?\\d+",
  word: "[^\\s]+",
  "": ".*"
};
function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function expresionDelPatron(patron) {
  const regex = /^\/(.*)\/([a-z]*)$/.exec(patron);
  if (regex) return new RegExp(regex[1], regex[2]);
  let expresion = "";
  for (const parte of patron.split(/(\{\w*\}|\([^)]*\))/)) {
    const parametro = /^\{(\w*)\}$/.exec(parte);
    const opcional = /^\(([^)]*)\)$/.exec(parte);
    if (parametro) expresion += PARAMETROS[parametro[1]] ?? ".*";
    else if (opcional) expresion += `(?:${escaparRegex(opcional[1])})?`;
    else expresion += escaparRegex(parte);
  }
  return new RegExp(`^${expresion}$`);
}
function pasoDefinido(texto, catalogo) {
  return catalogo.some((paso) => expresionDelPatron(paso.patron).test(texto.trim()));
}

// src/ui/servidor/gherkin.ts
var PALABRAS = ["Given", "When", "Then", "And", "But"];
var ANCHO_PALABRA = 6;
function celdas(linea) {
  return linea.replace(/^\|/, "").replace(/\|$/, "").split("|").map((celda) => celda.trim());
}
function analizarFeature(texto) {
  const feature = { nombre: "", descripcion: "", tags: [], escenarios: [] };
  let motivo = null;
  const marcar = (razon) => {
    motivo ??= razon;
  };
  let tagsPendientes = [];
  let comandoPendiente;
  let destino = null;
  let escenario = null;
  let enEjemplos = false;
  let enDescripcion = false;
  const descripcion = [];
  for (const lineaOriginal of texto.replace(/\r\n/g, "\n").split("\n")) {
    const linea = lineaOriginal.trim();
    if (linea === "") continue;
    if (/^#\s*language/i.test(linea)) {
      marcar("Est\xE1 escrito en otro idioma de Gherkin.");
      continue;
    }
    if (linea.startsWith("#")) {
      const comando = /^#\s*(npm .*)$/.exec(linea);
      if (comando) comandoPendiente = comando[1];
      else marcar("Tiene comentarios que el editor por pasos no conserva.");
      continue;
    }
    if (linea.startsWith("@")) {
      tagsPendientes.push(...linea.split(/\s+/).filter(Boolean));
      enDescripcion = false;
      continue;
    }
    const encabezado = /^(Feature|Background|Scenario Outline|Scenario Template|Scenario|Example|Examples|Rule):\s*(.*)$/.exec(linea);
    if (encabezado) {
      const [, palabra, nombre] = encabezado;
      enDescripcion = false;
      enEjemplos = false;
      if (palabra === "Feature") {
        feature.nombre = nombre;
        feature.tags = tagsPendientes;
        enDescripcion = true;
      } else if (palabra === "Background") {
        feature.antecedentes = [];
        destino = feature.antecedentes;
        escenario = null;
      } else if (palabra === "Examples") {
        if (!escenario || escenario.ejemplos || nombre || tagsPendientes.length > 0) marcar("Tiene varias tablas de ejemplos o ejemplos con nombre.");
        if (escenario) escenario.ejemplos = { encabezados: [], filas: [] };
        enEjemplos = true;
      } else if (palabra === "Rule") {
        marcar("Usa Rule.");
      } else {
        escenario = {
          nombre,
          tags: tagsPendientes,
          tipo: palabra === "Scenario" || palabra === "Example" ? "Scenario" : "Scenario Outline",
          pasos: []
        };
        if (comandoPendiente) escenario.comando = comandoPendiente;
        feature.escenarios.push(escenario);
        destino = escenario.pasos;
      }
      tagsPendientes = [];
      comandoPendiente = void 0;
      continue;
    }
    if (linea.startsWith("|")) {
      if (enEjemplos && escenario?.ejemplos) {
        if (escenario.ejemplos.encabezados.length === 0) escenario.ejemplos.encabezados = celdas(linea);
        else escenario.ejemplos.filas.push(celdas(linea));
      } else marcar("Tiene tablas de datos en los pasos.");
      continue;
    }
    if (linea.startsWith('"""') || linea.startsWith("```")) {
      marcar("Tiene textos de varias l\xEDneas en los pasos.");
      continue;
    }
    const paso = /^(\S+)\s+(.*)$/.exec(linea);
    if (paso && PALABRAS.includes(paso[1]) && destino) {
      destino.push({ palabra: paso[1], texto: paso[2].trim() });
      continue;
    }
    if (enDescripcion) {
      descripcion.push(linea);
      continue;
    }
    if (paso?.[1] === "*") marcar("Usa * como palabra de paso.");
    else if (motivo === null) marcar(`No se reconoce la l\xEDnea: ${linea}`);
  }
  feature.descripcion = descripcion.join("\n");
  if (!feature.nombre) marcar("No tiene la l\xEDnea Feature.");
  return { feature, motivo };
}
function leerFeature(texto) {
  const { feature, motivo } = analizarFeature(texto);
  return motivo ? { soloTexto: true, motivo } : feature;
}
function escribirPasos(pasos) {
  return pasos.map((paso) => `    ${paso.palabra.padEnd(ANCHO_PALABRA)}${paso.texto}`);
}
function escribirTabla(filas) {
  const anchos = filas[0].map((_celda, indice) => Math.max(...filas.map((fila) => (fila[indice] ?? "").length)));
  return filas.map((fila) => `      | ${anchos.map((ancho, indice) => (fila[indice] ?? "").padEnd(ancho)).join(" | ")} |`);
}
function escribirFeature(feature) {
  const lineas = [];
  if (feature.tags.length > 0) lineas.push(feature.tags.join(" "));
  lineas.push(`Feature: ${feature.nombre}`, "");
  if (feature.descripcion.trim()) {
    lineas.push(...feature.descripcion.trim().split("\n").map((linea) => `  ${linea.trim()}`), "");
  }
  if (feature.antecedentes && feature.antecedentes.length > 0) {
    lineas.push("  Background:", ...escribirPasos(feature.antecedentes), "");
  }
  for (const escenario of feature.escenarios) {
    if (escenario.comando) lineas.push(`  #${escenario.comando}`);
    if (escenario.tags.length > 0) lineas.push(`  ${escenario.tags.join(" ")}`);
    lineas.push(`  ${escenario.tipo}: ${escenario.nombre}`, "", ...escribirPasos(escenario.pasos));
    if (escenario.ejemplos && escenario.ejemplos.encabezados.length > 0) {
      lineas.push("", "    Examples:", ...escribirTabla([escenario.ejemplos.encabezados, ...escenario.ejemplos.filas]));
    }
    lineas.push("");
  }
  while (lineas.length > 0 && lineas[lineas.length - 1] === "") lineas.pop();
  return `${lineas.join("\n")}
`;
}
function palabrasSinTildes(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[^A-Za-z0-9]+/).filter(Boolean);
}
function camelCase(texto) {
  return palabrasSinTildes(texto).map((palabra, indice) => indice === 0 ? palabra.toLowerCase() : palabra[0].toUpperCase() + palabra.slice(1).toLowerCase()).join("");
}
function lineasDePasos(texto) {
  return texto.split(/\r?\n/).map((linea) => linea.replace(/^\s*(\d+[.)-]|[-•*])\s*/, "").trim()).filter(Boolean);
}
function nuevoEscenarioDesdeCaso(caso, requerimiento, modulo) {
  const moduloCamel = camelCase(modulo) || "general";
  const tagModulo = `@${moduloCamel[0].toUpperCase()}${moduloCamel.slice(1)}`;
  const acciones = lineasDePasos(caso.pasos);
  const pasos = acciones.map((texto, indice) => ({ palabra: indice === 0 ? "Given" : "When", texto }));
  for (const [indice, texto] of lineasDePasos(caso.esperado).entries()) {
    pasos.push({ palabra: indice === 0 ? "Then" : "And", texto });
  }
  const nombre = caso.nombre || caso.id;
  const feature = {
    nombre,
    descripcion: "",
    tags: [],
    escenarios: [{
      nombre,
      tags: [`@${caso.id}`, tagModulo, `@${requerimiento}`],
      comando: `npm test -- --tags "@${caso.id}"`,
      tipo: "Scenario",
      pasos
    }]
  };
  return {
    ruta: `src/features/${requerimiento}/${moduloCamel}/${camelCase(nombre) || caso.id.toLowerCase()}.feature`,
    texto: escribirFeature(feature)
  };
}

// src/ui/servidor/escenarios.ts
var CARPETA_FEATURES = path3.join(RAIZ, "src", "features");
var ARCHIVO_ESTADO = path3.join(RAIZ, "target", "ui", "estado.json");
function archivosFeature(carpeta) {
  if (!fs2.existsSync(carpeta)) return [];
  return fs2.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path3.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosFeature(ruta);
    return entrada.name.endsWith(".feature") ? [ruta] : [];
  });
}
function conEjemplos(texto, escenario) {
  const ejemplos = escenario.ejemplos;
  if (!ejemplos || ejemplos.filas.length === 0) return texto;
  return texto.replace(/<([^>]+)>/g, (original, nombre) => {
    const indice = ejemplos.encabezados.indexOf(nombre);
    return indice >= 0 ? ejemplos.filas[0][indice] ?? original : original;
  });
}
function pasosSinDefinir(feature, catalogo) {
  const faltantes = /* @__PURE__ */ new Set();
  const revisar = (pasos, escenario) => {
    for (const paso of pasos) {
      const texto = escenario ? conEjemplos(paso.texto, escenario) : paso.texto;
      if (!pasoDefinido(texto, catalogo)) faltantes.add(paso.texto);
    }
  };
  revisar(feature.antecedentes ?? []);
  for (const escenario of feature.escenarios) revisar(escenario.pasos, escenario);
  return [...faltantes];
}
function rutaDelFeatureEnDisco(absoluta) {
  return path3.relative(CARPETA_FEATURES, absoluta).split(path3.sep).join("/");
}
function escenariosEnDisco(catalogo, subcarpeta = "") {
  return archivosFeature(path3.join(CARPETA_FEATURES, subcarpeta)).flatMap((archivo) => {
    const { feature } = analizarFeature(fs2.readFileSync(archivo, "utf-8"));
    const antecedentesSinDefinir = pasosSinDefinir({ ...feature, escenarios: [] }, catalogo).length;
    return feature.escenarios.map((escenario) => ({
      rutaFeature: rutaDelFeatureEnDisco(archivo),
      titulo: escenario.nombre,
      esquema: Boolean(escenario.ejemplos),
      tags: [...feature.tags, ...escenario.tags],
      pasosSinDefinir: antecedentesSinDefinir + pasosSinDefinir({ ...feature, antecedentes: [], escenarios: [escenario] }, catalogo).length
    }));
  });
}
function leerEstado() {
  try {
    return JSON.parse(fs2.readFileSync(ARCHIVO_ESTADO, "utf-8"));
  } catch {
    return {};
  }
}

// src/ui/servidor/rutas.ts
var ErrorDeUsuario = class extends Error {
  constructor(mensaje, estado = 400, datos = {}) {
    super(mensaje);
    this.estado = estado;
    this.datos = datos;
  }
  estado;
  datos;
};
var Enrutador = class {
  rutas = [];
  ruta(metodo, patron, manejador) {
    const nombres = [];
    const expresion = patron.replace(/:(\w+)/g, (_coincidencia, nombre) => {
      nombres.push(nombre);
      return "([^/]+)";
    });
    this.rutas.push({ metodo, patron: new RegExp(`^${expresion}$`), nombres, manejador });
  }
  async manejar(req, res, url) {
    for (const ruta of this.rutas) {
      const coincidencia = ruta.metodo === req.method ? ruta.patron.exec(url.pathname) : null;
      if (!coincidencia) continue;
      try {
        const parametros = Object.fromEntries(ruta.nombres.map((nombre, indice) => [nombre, decodificar(coincidencia[indice + 1])]));
        await ruta.manejador({ metodo: req.method ?? "GET", url, parametros, req }, res);
      } catch (error) {
        responderError(res, error);
      }
      return true;
    }
    return false;
  }
};
function decodificar(texto) {
  try {
    return decodeURIComponent(texto);
  } catch {
    throw new ErrorDeUsuario("La direcci\xF3n est\xE1 mal escrita.");
  }
}
function responderJson(res, estado, datos) {
  if (res.headersSent) return;
  res.writeHead(estado, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(datos));
}
function responderError(res, error) {
  if (error instanceof RutaNoPermitida) return responderJson(res, 400, { error: error.message });
  if (error instanceof ErrorDeUsuario) return responderJson(res, error.estado, { error: error.message, ...error.datos });
  console.error(error);
  responderJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
}
async function leerCuerpo(req, limiteBytes = 50 * 1024 * 1024) {
  const partes = [];
  let total = 0;
  for await (const parte of req) {
    total += parte.length;
    if (total > limiteBytes) throw new ErrorDeUsuario("El archivo es demasiado grande.", 413);
    partes.push(parte);
  }
  return Buffer.concat(partes);
}
async function leerJson(req) {
  const cuerpo = (await leerCuerpo(req, 5 * 1024 * 1024)).toString("utf-8");
  try {
    return JSON.parse(cuerpo || "{}");
  } catch {
    throw new ErrorDeUsuario("El cuerpo no es JSON v\xE1lido.");
  }
}

// src/ui/servidor/ejecucion.ts
var EjecucionEnCurso = class extends Error {
  constructor() {
    super("Ya hay una ejecuci\xF3n en curso. Espera que termine o detenla.");
  }
};
var ARCHIVO_EVENTOS = path4.join(RAIZ, "target", "ui", "ejecucion.ndjson");
var COMANDO_PRUEBAS = [process.execPath, path4.join(RAIZ, "node_modules", "tsx", "dist", "cli.mjs"), path4.join(RAIZ, "src", "scripts", "ejecutar.ts")];
var avisos = new import_node_events.EventEmitter();
avisos.setMaxListeners(0);
var actual = null;
function ejecucionEnCurso() {
  return actual;
}
function ejecutar(argumentos, comando = COMANDO_PRUEBAS, entorno = {}) {
  if (actual) throw new EjecucionEnCurso();
  const [programa, ...base] = comando;
  const proceso2 = (0, import_node_child_process.spawn)(programa, [...base, ...argumentos], {
    cwd: RAIZ,
    env: { ...process.env, FORCE_COLOR: "0", ...entorno },
    windowsHide: true
  });
  const ejecucion = { proceso: proceso2, argumentos, inicio: (/* @__PURE__ */ new Date()).toISOString() };
  actual = ejecucion;
  const reenviar = (parte) => {
    avisos.emit("evento", { tipo: "consola", texto: parte.toString() });
  };
  proceso2.stdout?.on("data", reenviar);
  proceso2.stderr?.on("data", reenviar);
  const terminar = (codigo) => {
    if (actual !== ejecucion) return;
    actual = null;
    avisos.emit("evento", { tipo: "proceso", estado: "fin", codigo });
    avisos.emit("fin", codigo);
  };
  proceso2.on("close", terminar);
  proceso2.on("error", (error) => {
    avisos.emit("evento", { tipo: "consola", texto: `${error.message}
` });
    terminar(1);
  });
  avisos.emit("evento", { tipo: "proceso", estado: "inicio", argumentos, inicio: ejecucion.inicio });
  return ejecucion;
}
function detener() {
  const pid = actual?.proceso.pid;
  if (!pid) return;
  if (process.platform === "win32") (0, import_node_child_process.spawnSync)("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true });
  else actual?.proceso.kill("SIGTERM");
}
function argumentosDelPedido(pedido) {
  const argumentos = [];
  if (pedido.tags?.trim()) argumentos.push("--tags", pedido.tags.trim());
  if (pedido.ruta) {
    const absoluta = resolverRutaSegura(pedido.ruta);
    const relativa = path4.relative(CARPETA_FEATURES, absoluta);
    if (relativa.startsWith("..") || path4.isAbsolute(relativa) || !absoluta.endsWith(".feature")) {
      throw new ErrorDeUsuario("Solo se ejecutan archivos .feature de src/features.");
    }
    argumentos.push(`src/features/${relativa.split(path4.sep).join("/")}`);
  }
  if (pedido.headless) argumentos.push("--headless");
  return argumentos;
}
var SeguidorDeEventos = class {
  constructor(alLeer) {
    this.alLeer = alLeer;
    setInterval(() => this.leer(), 400).unref();
  }
  alLeer;
  posicion = 0;
  creado = 0;
  resto = "";
  leer() {
    let estado;
    try {
      estado = fs3.statSync(ARCHIVO_EVENTOS);
    } catch {
      return;
    }
    if (estado.birthtimeMs !== this.creado || estado.size < this.posicion) {
      this.creado = estado.birthtimeMs;
      this.posicion = 0;
      this.resto = "";
    }
    if (estado.size === this.posicion) return;
    const descriptor = fs3.openSync(ARCHIVO_EVENTOS, "r");
    const datos = Buffer.alloc(estado.size - this.posicion);
    fs3.readSync(descriptor, datos, 0, datos.length, this.posicion);
    fs3.closeSync(descriptor);
    this.posicion = estado.size;
    const lineas = (this.resto + datos.toString("utf-8")).split("\n");
    this.resto = lineas.pop() ?? "";
    for (const linea of lineas) {
      try {
        this.alLeer(JSON.parse(linea));
      } catch {
        continue;
      }
    }
  }
};
function eventosAnteriores() {
  if (!fs3.existsSync(ARCHIVO_EVENTOS)) return [];
  return fs3.readFileSync(ARCHIVO_EVENTOS, "utf-8").split("\n").flatMap((linea) => {
    try {
      return linea ? [JSON.parse(linea)] : [];
    } catch {
      return [];
    }
  });
}
function revisarConexion() {
  return new Promise((resolver) => {
    const proceso2 = (0, import_node_child_process.spawn)(process.execPath, [COMANDO_PRUEBAS[1], path4.join(RAIZ, "src", "scripts", "revisarConexion.ts")], {
      cwd: RAIZ,
      env: { ...process.env, FORCE_COLOR: "0" },
      windowsHide: true
    });
    let salida = "";
    proceso2.stdout.on("data", (parte) => {
      salida += parte.toString();
    });
    proceso2.stderr.on("data", (parte) => {
      salida += parte.toString();
    });
    proceso2.on("close", (codigo) => resolver({ ok: codigo === 0, mensaje: salida.trim() }));
  });
}
var clientes = /* @__PURE__ */ new Set();
function pestanasAbiertas() {
  return clientes.size;
}
function registrarEjecucion(enrutador) {
  const difundir = (evento) => {
    const linea = `data: ${JSON.stringify(evento)}

`;
    for (const cliente of clientes) cliente.write(linea);
  };
  new SeguidorDeEventos(difundir);
  avisos.on("evento", difundir);
  setInterval(() => {
    for (const cliente of clientes) cliente.write(": latido\n\n");
  }, 15e3).unref();
  enrutador.ruta("GET", "/api/eventos", ({ req }, res) => {
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", Connection: "keep-alive" });
    res.write(`data: ${JSON.stringify({ tipo: "historial", eventos: eventosAnteriores(), ejecutando: Boolean(actual) })}

`);
    clientes.add(res);
    req.on("close", () => clientes.delete(res));
  });
  enrutador.ruta("POST", "/api/ejecutar", async ({ req }, res) => {
    const argumentos = argumentosDelPedido(await leerJson(req));
    if (actual) throw new ErrorDeUsuario(new EjecucionEnCurso().message, 409);
    try {
      fs3.rmSync(ARCHIVO_EVENTOS, { force: true });
      const ejecucion = ejecutar(argumentos);
      responderJson(res, 200, { argumentos, inicio: ejecucion.inicio });
    } catch (error) {
      if (error instanceof EjecucionEnCurso) throw new ErrorDeUsuario(error.message, 409);
      throw error;
    }
  });
  enrutador.ruta("POST", "/api/detener", (_pedido, res) => {
    detener();
    responderJson(res, 200, { ok: true });
  });
  enrutador.ruta("GET", "/api/conexion", async (_pedido, res) => {
    responderJson(res, 200, await revisarConexion());
  });
}

// src/ui/servidor/aprender.ts
var import_node_child_process3 = require("node:child_process");

// src/ui/servidor/asistente.ts
var import_node_child_process2 = require("node:child_process");
var fs4 = __toESM(require("node:fs"));
var os = __toESM(require("node:os"));
var path5 = __toESM(require("node:path"));
function buscarEnPath(nombre) {
  const resultado = (0, import_node_child_process2.spawnSync)(process.platform === "win32" ? "where" : "which", [nombre], { encoding: "utf8", windowsHide: true });
  return resultado.status === 0 ? resultado.stdout.split(/\r?\n/).map((linea) => linea.trim()).filter(Boolean) : [];
}
function elegirClaude(rutas, plataforma = process.platform) {
  for (const ruta of rutas) {
    if (plataforma !== "win32" || /\.exe$/i.test(ruta)) return [ruta];
    const paquete = path5.join(path5.dirname(ruta), "node_modules", "@anthropic-ai", "claude-code");
    const programa = path5.join(paquete, "bin", "claude.exe");
    if (fs4.existsSync(programa)) return [programa];
    const cli = path5.join(paquete, "cli.js");
    if (fs4.existsSync(cli)) return [process.execPath, cli];
  }
  return null;
}
function comandoClaude() {
  const local = path5.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
  return elegirClaude([...buscarEnPath("claude"), ...fs4.existsSync(local) ? [local] : []]);
}
function correrClaude(comando, argumentos) {
  const [programa, ...base] = comando;
  const resultado = (0, import_node_child_process2.spawnSync)(programa, [...base, ...argumentos], { encoding: "utf8", windowsHide: true, timeout: 2e4 });
  return { ok: resultado.status === 0, salida: resultado.stdout ?? "" };
}
function estadoAsistente() {
  const comando = comandoClaude();
  if (!comando) return { instalado: false, version: "", sesion: false, cuenta: "", plan: "" };
  const version = correrClaude(comando, ["--version"]).salida.trim().split(" ")[0] ?? "";
  try {
    const estado = JSON.parse(correrClaude(comando, ["auth", "status", "--json"]).salida);
    return { instalado: true, version, sesion: Boolean(estado.loggedIn), cuenta: estado.email ?? "", plan: estado.planTier ?? estado.subscriptionType ?? "" };
  } catch {
    return { instalado: true, version, sesion: false, cuenta: "", plan: "" };
  }
}
function abrirConsola(titulo, comando) {
  if (process.platform === "win32") {
    const linea = comando.map((parte) => /\s/.test(parte) ? `"${parte}"` : parte).join(" ");
    (0, import_node_child_process2.spawn)("cmd", ["/c", "start", `"${titulo}"`, "cmd", "/k", linea], { detached: true, stdio: "ignore", windowsVerbatimArguments: true }).unref();
    return;
  }
  (0, import_node_child_process2.spawn)(comando[0], comando.slice(1), { detached: true, stdio: "ignore" }).unref();
}
function registrarAsistente(enrutador) {
  enrutador.ruta("GET", "/api/asistente", (_pedido, res) => {
    responderJson(res, 200, estadoAsistente());
  });
  enrutador.ruta("POST", "/api/asistente", async ({ req }, res) => {
    const { accion } = await leerJson(req);
    const comando = comandoClaude();
    if (accion === "instalar") {
      if (comando) throw new ErrorDeUsuario("Claude ya est\xE1 instalado.");
      abrirConsola("Instalar Claude", [process.platform === "win32" ? "npm.cmd" : "npm", "install", "-g", "@anthropic-ai/claude-code"]);
    } else if (accion === "iniciar") {
      if (!comando) throw new ErrorDeUsuario("Primero instala Claude.");
      abrirConsola("Iniciar sesion en Claude", [...comando, "auth", "login"]);
    } else if (accion === "cerrar") {
      if (!comando) throw new ErrorDeUsuario("Claude no est\xE1 instalado.");
      correrClaude(comando, ["auth", "logout"]);
    } else {
      throw new ErrorDeUsuario("Acci\xF3n no v\xE1lida.");
    }
    responderJson(res, 200, { ok: true });
  });
}

// src/ui/servidor/aprender.ts
var LIMITE_MS = 12e4;
function instruccion({ pregunta, concepto, ruta }) {
  return [
    "Eres un profesor paciente. Quien pregunta est\xE1 aprendiendo automatizaci\xF3n de pruebas y puede no saber programar.",
    "Responde en espa\xF1ol, simple y breve (m\xE1ximo 8 l\xEDneas), con un ejemplo corto si ayuda. Sin tecnicismos sin explicar.",
    "La base usa Playwright, playwright-bdd (Gherkin en espa\xF1ol), TypeScript y capas features \u2192 steps \u2192 pages.",
    concepto ? `Est\xE1 mirando el concepto: ${concepto}.` : "",
    ruta ? `Est\xE1 mirando el archivo ${ruta}; puedes leerlo si lo necesitas.` : "",
    `Pregunta: ${pregunta}`
  ].filter(Boolean).join("\n");
}
function preguntarAClaude(datos, comando = comandoClaude()) {
  if (!datos.pregunta?.trim()) return Promise.reject(new ErrorDeUsuario("Escribe tu pregunta."));
  if (!comando) return Promise.reject(new ErrorDeUsuario("Claude no est\xE1 instalado en este equipo."));
  const [programa, ...base] = comando;
  return new Promise((resolver, rechazar) => {
    const proceso2 = (0, import_node_child_process3.spawn)(programa, [...base, "-p", "--model", "haiku"], { cwd: RAIZ, windowsHide: true, env: { ...process.env, FORCE_COLOR: "0" } });
    let salida = "";
    let errores = "";
    const reloj = setTimeout(() => proceso2.kill(), LIMITE_MS);
    proceso2.stdout.on("data", (parte) => {
      salida += parte.toString();
    });
    proceso2.stderr.on("data", (parte) => {
      errores += parte.toString();
    });
    proceso2.on("error", (error) => {
      clearTimeout(reloj);
      rechazar(new ErrorDeUsuario(`No pude abrir Claude: ${error.message}`));
    });
    proceso2.on("close", (codigo) => {
      clearTimeout(reloj);
      if (codigo === 0 && salida.trim()) resolver(salida.trim());
      else rechazar(new ErrorDeUsuario(`Claude no pudo responder${errores.trim() ? `: ${errores.trim().slice(0, 300)}` : ""}.`));
    });
    proceso2.stdin.end(instruccion(datos));
  });
}
function registrarAprender(enrutador) {
  enrutador.ruta("POST", "/api/aprender", async ({ req }, res) => {
    const datos = await leerJson(req);
    responderJson(res, 200, { respuesta: await preguntarAClaude(datos) });
  });
}

// src/ui/servidor/automatizacion.ts
var import_node_child_process4 = require("node:child_process");
var fs12 = __toESM(require("node:fs"));
var path13 = __toESM(require("node:path"));

// plantilla/src/utilidades/conexion.ts
var CAUSAS = [
  [/ERR_NAME_NOT_RESOLVED/, "No se encuentra la direcci\xF3n. Con\xE9ctate a la VPN; si ya lo est\xE1s, revisa la URL."],
  [/Timeout|TIMED_OUT/i, "El sistema no responde. Con\xE9ctate a la VPN y vuelve a intentar."],
  [/ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_ADDRESS_UNREACHABLE/, "Sin conexi\xF3n. Revisa tu internet o la VPN."],
  [/ERR_CONNECTION/, "El servidor rechaz\xF3 o cort\xF3 la conexi\xF3n. Revisa la VPN, la URL y que el ambiente est\xE9 arriba."],
  [/ERR_PROXY|ERR_TUNNEL/, "Fall\xF3 el proxy. Revisa tu conexi\xF3n o la VPN."],
  [/ERR_CERT|ERR_SSL/, "Hay un problema con el certificado del sitio. Revisa la URL."],
  [/invalid URL/i, "La URL est\xE1 mal escrita. Debe empezar con https://"]
];
function explicarFalloDeCarga(detalle) {
  return CAUSAS.find(([patron]) => patron.test(detalle))?.[1] ?? "No se pudo abrir el sistema. Revisa la URL y la VPN.";
}
function explicarCodigoHttp(codigo) {
  if (codigo === 404) return "La p\xE1gina no existe (404). Revisa la URL.";
  if (codigo === 403) return "Acceso denegado (403). Con\xE9ctate a la VPN o revisa tus permisos.";
  if (codigo >= 500) return `El sistema est\xE1 con errores (${codigo}). Avisa al equipo del ambiente e intenta m\xE1s tarde.`;
  return null;
}

// plantilla/src/utilidades/navegador.ts
var path7 = __toESM(require("node:path"));

// plantilla/src/config/config.ts
var fs5 = __toESM(require("node:fs"));
var path6 = __toESM(require("node:path"));
var RECURSOS = path6.resolve(process.cwd(), "src", "resources");
function get(key, porDefecto) {
  const nombreEnv = key.toUpperCase().replace(/\./g, "_");
  const PROPERTIES = cargar("config.properties");
  const PROPERTIES_LOCALES = cargar("config.local.properties");
  const valor = [process.env[nombreEnv], PROPERTIES_LOCALES.get(key), PROPERTIES.get(key)].find((v) => !estaVacio(v));
  if (valor !== void 0) return valor.trim();
  if (porDefecto !== void 0) return porDefecto;
  throw new Error(`La propiedad '${key}' no est\xE1 definida. Definirla en config.local.properties o como variable de entorno ${nombreEnv}`);
}
function estaVacio(valor) {
  return valor === void 0 || valor.trim() === "";
}
function cargar(archivo) {
  const propiedades = /* @__PURE__ */ new Map();
  const ruta = path6.join(RECURSOS, archivo);
  if (!fs5.existsSync(ruta)) return propiedades;
  for (const linea of fs5.readFileSync(ruta, "utf-8").split(/\r?\n/)) {
    const limpia = linea.trim();
    if (limpia === "" || limpia.startsWith("#") || limpia.startsWith("!")) continue;
    const separador = limpia.indexOf("=");
    if (separador < 0) continue;
    propiedades.set(limpia.slice(0, separador).trim(), limpia.slice(separador + 1).trim());
  }
  return propiedades;
}

// plantilla/src/utilidades/navegador.ts
var AJUSTES_RED_PRIVADA = "--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWarn,PrivateNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,PrivateNetworkAccessPermissionPrompt";
var EN_VIVO = "AUTOMATIZADOR_EN_VIVO";
var FUERA_DE_PANTALLA = ["--window-position=-32000,-32000", "--window-size=1920,1080"];
var ARCHIVO_EN_VIVO = path7.resolve("target", "ui", "vivo.jpg");
function nombreDelCanal() {
  return get("navegador.canal", "chrome");
}
function opcionesDeLanzamiento(headless, modo = process.env[EN_VIVO]) {
  const canal = nombreDelCanal();
  const sinVentana = headless || Boolean(modo && modo !== "escondida");
  return {
    channel: canal === "chromium" ? void 0 : canal,
    headless: sinVentana,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [
      "--disable-notifications",
      "--disable-infobars",
      AJUSTES_RED_PRIVADA,
      ...sinVentana ? [] : modo === "escondida" ? FUERA_DE_PANTALLA : ["--start-maximized"]
    ]
  };
}
async function transmitir(pagina, alCuadro) {
  const sesion = await pagina.context().newCDPSession(pagina);
  sesion.on("Page.screencastFrame", ({ data, sessionId }) => {
    alCuadro(Buffer.from(data, "base64"));
    sesion.send("Page.screencastFrameAck", { sessionId }).catch(() => void 0);
  });
  await sesion.send("Page.startScreencast", { format: "jpeg", quality: 60, maxWidth: 1280, maxHeight: 720 });
  return () => sesion.send("Page.stopScreencast").then(() => void 0, () => void 0);
}

// src/ui/servidor/documentos.ts
var fs8 = __toESM(require("node:fs"));
var path9 = __toESM(require("node:path"));

// plantilla/src/utilidades/xlsx.ts
var fs6 = __toESM(require("node:fs"));
var import_node_zlib = require("node:zlib");
function entradasZip(zip) {
  const finDirectorio = zip.lastIndexOf(Buffer.from([80, 75, 5, 6]));
  if (finDirectorio < 0) throw new Error("El archivo no es un .zip v\xE1lido.");
  const archivos2 = /* @__PURE__ */ new Map();
  let posicion = zip.readUInt32LE(finDirectorio + 16);
  for (let numero = 0; numero < zip.readUInt16LE(finDirectorio + 10); numero++) {
    const utf8 = (zip.readUInt16LE(posicion + 8) & 2048) !== 0;
    const metodo = zip.readUInt16LE(posicion + 10);
    const tamano = zip.readUInt32LE(posicion + 20);
    const largoNombre = zip.readUInt16LE(posicion + 28);
    const inicioLocal = zip.readUInt32LE(posicion + 42);
    const nombre = zip.toString(utf8 ? "utf-8" : "latin1", posicion + 46, posicion + 46 + largoNombre);
    archivos2.set(nombre, () => {
      const inicio = inicioLocal + 30 + zip.readUInt16LE(inicioLocal + 26) + zip.readUInt16LE(inicioLocal + 28);
      const datos = zip.subarray(inicio, inicio + tamano);
      return metodo === 0 ? datos : (0, import_node_zlib.inflateRawSync)(datos);
    });
    posicion += 46 + largoNombre + zip.readUInt16LE(posicion + 30) + zip.readUInt16LE(posicion + 32);
  }
  return archivos2;
}
function descomprimir(ruta) {
  let entradas;
  try {
    entradas = entradasZip(fs6.readFileSync(ruta));
  } catch {
    throw new Error(`El archivo no es un Excel .xlsx v\xE1lido: ${ruta}`);
  }
  return new Map([...entradas].map(([nombre, leer]) => [nombre, () => leer().toString("utf-8")]));
}
function decodificar2(texto) {
  return texto.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_coincidencia, codigo) => String.fromCodePoint(Number(codigo))).replace(/&amp;/g, "&");
}
function textoDe(xml) {
  return decodificar2([...xml.matchAll(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g)].map((coincidencia) => coincidencia[1]).join(""));
}
function atributo(etiqueta, nombre) {
  return decodificar2(new RegExp(`\\b${nombre}="([^"]*)"`).exec(etiqueta)?.[1] ?? "");
}
function leerHojas(ruta) {
  const archivos2 = descomprimir(ruta);
  const leer = (nombre) => archivos2.get(nombre)?.() ?? "";
  const compartidos = [...leer("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((coincidencia) => textoDe(coincidencia[1]));
  const destinos = new Map([...leer("xl/_rels/workbook.xml.rels").matchAll(/<Relationship [^>]*>/g)].map((coincidencia) => [atributo(coincidencia[0], "Id"), atributo(coincidencia[0], "Target")]));
  const leerFilas = (destino) => {
    const filas = [];
    for (const fila of leer(destino).matchAll(/<row [^>]*?r="(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const celdas2 = [];
      for (const celda of (fila[2] ?? "").matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const [, columna, atributos, cuerpo = ""] = celda;
        const crudo = /<v>([\s\S]*?)<\/v>/.exec(cuerpo)?.[1] ?? "";
        let valor = decodificar2(crudo);
        if (atributos.includes('t="s"')) valor = compartidos[Number(crudo)] ?? "";
        if (atributos.includes('t="inlineStr"')) valor = textoDe(cuerpo);
        if (valor.trim() !== "") celdas2.push([columna, valor.trim()]);
      }
      if (celdas2.length > 0) filas.push({ numero: Number(fila[1]), celdas: celdas2 });
    }
    return filas;
  };
  return [...leer("xl/workbook.xml").matchAll(/<sheet [^>]*>/g)].map((coincidencia) => {
    const destino = (destinos.get(atributo(coincidencia[0], "r:id")) ?? "").replace(/^\/?(xl\/)?/, "xl/");
    return { nombre: atributo(coincidencia[0], "name"), leerFilas: () => leerFilas(destino) };
  });
}

// src/ui/servidor/planilla.ts
var fs7 = __toESM(require("node:fs"));
var path8 = __toESM(require("node:path"));
var ARCHIVO_COLUMNAS = "columnas.json";
var ARCHIVO_CASOS = "casos.json";
var EXTENSIONES_EXCEL = [".xlsx", ".xlsm"];
function requerimientoDelNombre(nombreArchivo) {
  return /R\d+/i.exec(path8.basename(nombreArchivo))?.[0].toUpperCase() ?? null;
}
function nombreLegible(nombreArchivo) {
  return path8.parse(nombreArchivo).name.replace(/R\d+/i, "").replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2").split(/[_\-\s]+/).filter(Boolean).join(" ");
}
function normalizar(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
var REGLAS = {
  id: [[/\bid\b/, 5], [/^(n°|nº|no\.?|nro\.?|numero|codigo|cod\.?)\s*(de\s*)?(caso|cp)\b/, 4], [/^(codigo|cod\.?|n°|nº|nro\.?)$/, 4], [/^caso$/, 2]],
  nombre: [[/nombre|titulo/, 4], [/descripcion/, 3], [/^caso( de)? prueba$/, 2], [/escenario/, 1]],
  pasos: [[/\bpasos\b|paso a paso|procedimiento|acciones/, 5], [/\bpaso\b/, 1]],
  esperado: [[/esperado/, 5], [/resultado/, 2]],
  datos: [[/datos de (entrada|prueba)|^datos$/, 5]]
};
var EXCLUIDOS = /critic|fecha|tester|observacion|evento|categor|prioridad|estado|proyecto|firma|requisito/;
function esNumeroDePaso(texto) {
  return /^(n°|nº|no\.?|nro\.?|numero|#)\s*(de\s*)?paso\b/.test(texto);
}
function puntaje(encabezado, campo) {
  const texto = normalizar(encabezado);
  if (EXCLUIDOS.test(texto) || esNumeroDePaso(texto)) return 0;
  return Math.max(0, ...REGLAS[campo].filter(([regla]) => regla.test(texto)).map(([, valor]) => valor));
}
function detectarColumnas(encabezados) {
  const candidatos = encabezados.flatMap(([columna, texto], orden) => Object.keys(REGLAS).map((campo) => ({ columna, campo, valor: puntaje(texto, campo), orden }))).filter((candidato) => candidato.valor > 0).sort((primero, segundo) => segundo.valor - primero.valor || primero.orden - segundo.orden);
  const columnas = {};
  const usadas = /* @__PURE__ */ new Set();
  for (const { columna, campo } of candidatos) {
    if (columnas[campo] || usadas.has(columna)) continue;
    columnas[campo] = columna;
    usadas.add(columna);
  }
  return columnas;
}
function puntajeDeFila(celdas2) {
  const detectadas = detectarColumnas(celdas2);
  if (!detectadas.id || !(detectadas.nombre || detectadas.pasos || detectadas.esperado)) return 0;
  return Object.keys(detectadas).length;
}
function valorDe(fila, columna) {
  return columna ? fila.celdas.find(([letra]) => letra === columna)?.[1] ?? "" : "";
}
function numerado(numero, texto) {
  return numero && !/^\d+\s*[.)-]/.test(texto) ? `${numero}. ${texto}` : texto;
}
function casosDesdeHoja(filas, guardadas = {}) {
  let indiceEncabezado = -1;
  let mejorPuntaje = 0;
  filas.forEach((fila, indice) => {
    const valor = puntajeDeFila(fila.celdas);
    if (valor > mejorPuntaje) {
      mejorPuntaje = valor;
      indiceEncabezado = indice;
    }
  });
  const detectadas = indiceEncabezado >= 0 ? detectarColumnas(filas[indiceEncabezado].celdas) : {};
  const columnas = { ...detectadas, ...guardadas };
  const encabezados = indiceEncabezado >= 0 ? filas[indiceEncabezado].celdas : filas[0]?.celdas ?? [];
  if (!columnas.id) return { columnas, encabezados, casos: [] };
  const columnaNumero = encabezados.find(([, texto]) => esNumeroDePaso(normalizar(texto)))?.[0];
  const casos = [];
  for (const fila of filas.slice(indiceEncabezado + 1)) {
    const id = valorDe(fila, columnas.id);
    const esTotal = fila.celdas.some(([, texto]) => /^(sub)?totale?s?\b/.test(normalizar(texto)));
    if (esTotal) break;
    if (/\d/.test(id) && id.length <= 40) {
      casos.push({ id, nombre: valorDe(fila, columnas.nombre), pasos: "", esperado: "", listaPasos: [], listaEsperados: [], listaDatos: [] });
    }
    const actual3 = casos.at(-1);
    if (!actual3) continue;
    const numero = valorDe(fila, columnaNumero);
    const paso = valorDe(fila, columnas.pasos);
    const esperado = valorDe(fila, columnas.esperado);
    if (paso) actual3.listaPasos.push(numerado(numero, paso));
    if (esperado) actual3.listaEsperados.push(numerado(numero, esperado));
    const dato = valorDe(fila, columnas.datos);
    if (dato) actual3.listaDatos.push(numerado(numero, dato));
  }
  return {
    columnas,
    encabezados,
    casos: casos.map(({ listaPasos, listaEsperados, listaDatos, ...caso }) => ({
      ...caso,
      pasos: listaPasos.join("\n"),
      esperado: listaEsperados.join("\n"),
      ...listaDatos.length ? { datos: listaDatos.join("\n") } : {}
    }))
  };
}
function carpetaDelRequerimiento(requerimiento) {
  if (!/^[\w-]+$/.test(requerimiento)) throw new ErrorDeUsuario(`Requerimiento no v\xE1lido: ${requerimiento}`);
  return resolverRutaSegura(`planillas/${requerimiento}`);
}
function excelDelRequerimiento(requerimiento) {
  const carpeta = carpetaDelRequerimiento(requerimiento);
  if (!fs7.existsSync(carpeta)) return null;
  const excel = fs7.readdirSync(carpeta).filter((archivo) => EXTENSIONES_EXCEL.includes(path8.extname(archivo).toLowerCase()) && !archivo.startsWith("~$")).map((archivo) => ({ archivo, fecha: fs7.statSync(path8.join(carpeta, archivo)).mtimeMs })).sort((primero, segundo) => segundo.fecha - primero.fecha)[0]?.archivo;
  return excel ? path8.join(carpeta, excel) : null;
}
function columnasGuardadas(requerimiento) {
  const ruta = path8.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_COLUMNAS);
  return fs7.existsSync(ruta) ? JSON.parse(fs7.readFileSync(ruta, "utf-8")) : {};
}
function guardarColumnas(requerimiento, columnas) {
  fs7.writeFileSync(path8.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_COLUMNAS), JSON.stringify(columnas, null, 2));
}
function leerCasos(requerimiento) {
  const excel = excelDelRequerimiento(requerimiento);
  const documento = path8.join(carpetaDelRequerimiento(requerimiento), ARCHIVO_CASOS);
  if (fs7.existsSync(documento) && (!excel || fs7.statSync(documento).mtimeMs >= fs7.statSync(excel).mtimeMs)) {
    const { origen, casos } = JSON.parse(fs7.readFileSync(documento, "utf-8"));
    return { archivo: origen ?? ARCHIVO_CASOS, hoja: "", columnas: {}, encabezados: [], casos: casos ?? [], urls: [] };
  }
  if (!excel) return { archivo: null, hoja: "", columnas: {}, encabezados: [], casos: [], urls: [] };
  return casosDelExcel(excel, columnasGuardadas(requerimiento));
}
function urlsDeFilas(filas) {
  const conteo = /* @__PURE__ */ new Map();
  for (const fila of filas) {
    for (const [, texto] of fila.celdas) {
      for (const [encontrada] of texto.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
        const url = encontrada.replace(/[.,;)]+$/, "");
        conteo.set(url, (conteo.get(url) ?? 0) + 1);
      }
    }
  }
  return [...conteo.entries()].sort((primera, segunda) => segunda[1] - primera[1]).map(([url]) => url);
}
function casosDelExcel(excel, guardadas = {}) {
  let mejor = { hoja: "", columnas: {}, encabezados: [], casos: [] };
  const filasDeTodas = [];
  for (const hoja of leerHojas(excel)) {
    const filas = hoja.leerFilas();
    filasDeTodas.push(...filas);
    const resultado = casosDesdeHoja(filas, guardadas);
    if (!mejor.hoja || resultado.casos.length > mejor.casos.length) mejor = { hoja: hoja.nombre, ...resultado };
  }
  return { archivo: path8.basename(excel), ...mejor, urls: urlsDeFilas(filasDeTodas) };
}
function claveEscenario(rutaFeature, titulo) {
  return `${rutaFeature} \u203A ${titulo}`;
}
function estadoDelCaso(caso, escenarios, resultados) {
  const tag = `@${caso.id}`.toLowerCase();
  const propios = escenarios.filter((escenario) => escenario.tags.some((etiqueta) => etiqueta.toLowerCase() === tag));
  if (propios.length === 0) return "sin escenario";
  const tieneTag = (nombre) => propios.some((escenario) => escenario.tags.includes(nombre));
  if (tieneTag("@NoAutomatizable")) return "no automatizable";
  if (tieneTag("@DefectoConocido")) return "defecto conocido";
  if (propios.some((escenario) => escenario.pasosSinDefinir > 0)) return "falta automatizar";
  const ultimos = propios.map((escenario) => resultados[claveEscenario(escenario.rutaFeature, escenario.titulo)]?.resultado);
  if (ultimos.some((resultado) => resultado && resultado !== "passed" && resultado !== "skipped")) return "fall\xF3";
  if (ultimos.every((resultado) => resultado === "passed")) return "pas\xF3";
  return "sin ejecutar";
}

// src/ui/servidor/documentos.ts
var LIMITE_ZIP = 500 * 1024 * 1024;
function extraerZip(zip, destino) {
  let entradas;
  try {
    entradas = entradasZip(zip);
  } catch {
    throw new ErrorDeUsuario("El archivo no es un .zip v\xE1lido.");
  }
  const raiz = path9.resolve(destino);
  const extraidos = [];
  for (const [nombre, leer] of entradas) {
    const relativa = nombre.replace(/\\/g, "/");
    if (relativa.endsWith("/") || path9.isAbsolute(relativa) || relativa.split("/").includes("..")) continue;
    const ruta = path9.resolve(raiz, relativa);
    if (!ruta.startsWith(raiz + path9.sep)) continue;
    fs8.mkdirSync(path9.dirname(ruta), { recursive: true });
    fs8.writeFileSync(ruta, leer());
    extraidos.push(relativa);
  }
  return extraidos;
}
function carpetaDeDocumentos(requerimiento) {
  return path9.join(carpetaDelRequerimiento(requerimiento), "documentos");
}
function listarDocumentos(requerimiento) {
  const carpeta = carpetaDeDocumentos(requerimiento);
  if (!fs8.existsSync(carpeta)) return [];
  return fs8.readdirSync(carpeta, { recursive: true, withFileTypes: true }).filter((entrada) => entrada.isFile()).map((entrada) => path9.relative(carpeta, path9.join(entrada.parentPath, entrada.name)).replace(/\\/g, "/")).sort();
}
function registrarDocumentos(enrutador) {
  enrutador.ruta("GET", "/api/requerimientos/:req/documentos", ({ parametros }, res) => {
    responderJson(res, 200, { documentos: listarDocumentos(parametros.req) });
  });
  enrutador.ruta("POST", "/api/requerimientos/:req/documentos", async ({ parametros, req }, res) => {
    const extraidos = extraerZip(await leerCuerpo(req, LIMITE_ZIP), carpetaDeDocumentos(parametros.req));
    if (extraidos.length === 0) throw new ErrorDeUsuario("El .zip no tiene archivos.");
    responderJson(res, 200, { agregados: extraidos.length, documentos: listarDocumentos(parametros.req) });
  });
}

// src/ui/servidor/enVivo.ts
var fs9 = __toESM(require("node:fs"));
var net = __toESM(require("node:net"));
var path10 = __toESM(require("node:path"));
var LIMITE = "cuadro";
var clientes2 = /* @__PURE__ */ new Set();
var ultimo = null;
var fechaDelArchivo = 0;
function enviar(cliente, cuadro) {
  cliente.write(`Content-Type: image/jpeg\r
Content-Length: ${cuadro.length}\r
\r
`);
  cliente.write(cuadro);
  cliente.write(`\r
--${LIMITE}\r
`);
}
function publicarCuadro(cuadro) {
  ultimo = cuadro;
  for (const cliente of clientes2) enviar(cliente, cuadro);
}
function limpiarEnVivo() {
  ultimo = null;
  fs9.rmSync(ARCHIVO_EN_VIVO, { force: true });
}
function leerArchivo() {
  if (clientes2.size === 0) return;
  let fecha;
  try {
    fecha = fs9.statSync(ARCHIVO_EN_VIVO).mtimeMs;
  } catch {
    return;
  }
  if (fecha === fechaDelArchivo) return;
  fechaDelArchivo = fecha;
  try {
    publicarCuadro(fs9.readFileSync(ARCHIVO_EN_VIVO));
  } catch {
    fechaDelArchivo = 0;
  }
}
function puertoLibre() {
  return new Promise((resolver, rechazar) => {
    const servidor = net.createServer();
    servidor.once("error", rechazar);
    servidor.listen(0, "127.0.0.1", () => {
      const { port } = servidor.address();
      servidor.close(() => resolver(port));
    });
  });
}
async function abrirNavegadorDeClaude(modo) {
  const puerto = await puertoLibre();
  const opciones = opcionesDeLanzamiento(false, modo);
  const { chromium } = await import("playwright");
  const contexto = await chromium.launchPersistentContext(path10.join(RAIZ, "target", "ui", "navegador-claude"), {
    ...opciones,
    args: [...opciones.args ?? [], `--remote-debugging-port=${puerto}`],
    viewport: { width: 1920, height: 1080 },
    ignoreHTTPSErrors: true
  });
  let detener2 = null;
  const seguir = async (pagina) => {
    await detener2?.();
    detener2 = await transmitir(pagina, publicarCuadro).catch(() => null);
    pagina.once("close", () => {
      const otra = contexto.pages().at(-1);
      if (otra) void seguir(otra);
    });
  };
  contexto.on("page", (pagina) => void seguir(pagina));
  const primera = contexto.pages()[0] ?? await contexto.newPage();
  await seguir(primera);
  return {
    endpoint: `http://127.0.0.1:${puerto}`,
    revisar: async () => {
      const pagina = contexto.pages().at(-1) ?? await contexto.newPage();
      let problema = null;
      for (let intento = 0; intento < 2; intento++) {
        try {
          const respuesta = await pagina.goto(get("app.url"), { timeout: 2e4, waitUntil: "domcontentloaded" });
          problema = respuesta ? explicarCodigoHttp(respuesta.status()) : null;
          break;
        } catch (error) {
          problema = explicarFalloDeCarga(String(error));
          if (!/ERR_NETWORK_CHANGED/.test(String(error))) break;
        }
      }
      return problema ? { ok: false, mensaje: `SIN CONEXI\xD3N: ${problema}` } : { ok: true, mensaje: "" };
    },
    cerrar: async () => {
      await detener2?.();
      await contexto.close().catch(() => void 0);
    }
  };
}
function registrarEnVivo(enrutador) {
  setInterval(leerArchivo, 120).unref();
  enrutador.ruta("GET", "/api/vivo", ({ req }, res) => {
    res.writeHead(200, { "Content-Type": `multipart/x-mixed-replace; boundary=${LIMITE}`, "Cache-Control": "no-store", Connection: "keep-alive" });
    res.write(`--${LIMITE}\r
`);
    clientes2.add(res);
    if (ultimo) enviar(res, ultimo);
    req.on("close", () => clientes2.delete(res));
  });
}

// src/ui/servidor/mcp.ts
var fs10 = __toESM(require("node:fs"));
var path11 = __toESM(require("node:path"));
var LANZADOR = [path11.join(__dirname, "..", "scripts"), path11.join(__dirname, "..", "..", "..", "scripts")].map((carpeta) => path11.join(carpeta, "playwright-mcp.cjs")).find((ruta) => fs10.existsSync(ruta));
function configuracionMcp(endpoint) {
  const args = [LANZADOR, ...endpoint ? ["--cdp-endpoint", endpoint] : []];
  return JSON.stringify({ mcpServers: { playwright: { command: process.execPath, args } } });
}

// src/ui/servidor/requerimientos.ts
var fs11 = __toESM(require("node:fs"));
var path12 = __toESM(require("node:path"));
var CARPETA_PLANILLAS = path12.join(RAIZ, "planillas");
var EXTENSIONES_EXCEL2 = [".xlsx", ".xlsm"];
function nombresDeRequerimientos() {
  if (!fs11.existsSync(CARPETA_PLANILLAS)) return [];
  return fs11.readdirSync(CARPETA_PLANILLAS, { withFileTypes: true }).filter((entrada) => entrada.isDirectory() && !entrada.name.startsWith(".")).map((entrada) => entrada.name).sort();
}
function modulosDelRequerimiento(requerimiento) {
  const carpeta = path12.join(CARPETA_FEATURES, requerimiento);
  if (!fs11.existsSync(carpeta)) return [];
  return fs11.readdirSync(carpeta, { withFileTypes: true }).filter((entrada) => entrada.isDirectory()).map((entrada) => entrada.name).sort();
}
function casosConEstado(requerimiento) {
  const lectura = leerCasos(requerimiento);
  const escenarios = escenariosEnDisco(cargarCatalogo());
  const estado = leerEstado();
  const casos = lectura.casos.map((caso) => {
    const propios = escenarios.filter((escenario) => escenario.tags.some((tag) => tag.toLowerCase() === `@${caso.id}`.toLowerCase()));
    return {
      ...caso,
      estado: estadoDelCaso(caso, escenarios, estado),
      escenarios: propios.map((escenario) => ({
        ...escenario,
        ...estado[claveEscenario(escenario.rutaFeature, escenario.titulo)]
      }))
    };
  });
  const titulo = lectura.archivo ? nombreLegible(lectura.archivo) : "";
  return { ...lectura, titulo, casos, modulos: modulosDelRequerimiento(requerimiento) };
}
function resumen(requerimiento) {
  try {
    const { archivo, casos } = casosConEstado(requerimiento);
    const estados = {};
    for (const caso of casos) estados[caso.estado] = (estados[caso.estado] ?? 0) + 1;
    return { nombre: requerimiento, titulo: archivo ? nombreLegible(archivo) : "", archivo, total: casos.length, estados };
  } catch (error) {
    return { nombre: requerimiento, titulo: "", archivo: null, total: 0, estados: {}, error: error.message };
  }
}
function nombreDelArchivo(encabezado) {
  const crudo = Array.isArray(encabezado) ? encabezado[0] : encabezado ?? "";
  let nombre;
  try {
    nombre = path12.basename(decodeURIComponent(crudo));
  } catch {
    nombre = path12.basename(crudo);
  }
  if (!nombre || !EXTENSIONES_EXCEL2.includes(path12.extname(nombre).toLowerCase())) {
    throw new ErrorDeUsuario("Solo se aceptan archivos Excel (.xlsx o .xlsm).");
  }
  return nombre;
}
function registrarRequerimientos(enrutador) {
  enrutador.ruta("GET", "/api/requerimientos", (_pedido, res) => {
    responderJson(res, 200, { requerimientos: nombresDeRequerimientos().map(resumen) });
  });
  enrutador.ruta("POST", "/api/requerimientos/subir", async ({ req }, res) => {
    const archivo = nombreDelArchivo(req.headers["x-nombre-archivo"]);
    const indicado = String(req.headers["x-requerimiento"] ?? "").trim().toUpperCase();
    const requerimiento = indicado || requerimientoDelNombre(archivo);
    const cuerpo = await leerCuerpo(req);
    if (!requerimiento) {
      throw new ErrorDeUsuario("No se encontr\xF3 el requerimiento en el nombre del archivo.", 422, { pideRequerimiento: true });
    }
    const carpetaLocal = carpetaDelRequerimiento(requerimiento);
    const carpeta = carpetaLocal;
    fs11.mkdirSync(carpeta, { recursive: true });
    fs11.writeFileSync(path12.join(carpeta, archivo), cuerpo);
    fs11.rmSync(path12.join(carpeta, ARCHIVO_COLUMNAS), { force: true });
    const { hoja, columnas, encabezados, casos, urls } = leerCasos(requerimiento);
    responderJson(res, 200, { requerimiento, archivo, hoja, columnas, encabezados, urls, total: casos.length });
  });
  enrutador.ruta("GET", "/api/requerimientos/:req/casos", ({ parametros }, res) => {
    responderJson(res, 200, casosConEstado(parametros.req));
  });
  enrutador.ruta("PUT", "/api/url-del-sistema", async ({ req }, res) => {
    const { url } = await leerJson(req);
    if (!url || !/^https?:\/\/\S+$/.test(url)) throw new ErrorDeUsuario("La URL del sistema debe empezar con http:// o https://");
    const propiedades = path12.join(RAIZ, "src", "resources", "config.properties");
    const texto = fs11.existsSync(propiedades) ? fs11.readFileSync(propiedades, "utf-8") : "";
    fs11.writeFileSync(propiedades, /^app\.url=.*$/m.test(texto) ? texto.replace(/^app\.url=.*$/m, () => `app.url=${url}`) : `app.url=${url}
${texto}`);
    responderJson(res, 200, { url });
  });
  enrutador.ruta("POST", "/api/requerimientos/:req/escenarios", async ({ parametros, req }, res) => {
    const { modulo } = await leerJson(req);
    const creados = [];
    for (const caso of casosConEstado(parametros.req).casos.filter((item) => item.estado === "sin escenario")) {
      const { ruta, texto } = nuevoEscenarioDesdeCaso(caso, parametros.req, modulo?.trim() || "general");
      const destino = resolverRutaSegura(ruta);
      if (fs11.existsSync(destino)) continue;
      fs11.mkdirSync(path12.dirname(destino), { recursive: true });
      fs11.writeFileSync(destino, texto, "utf-8");
      creados.push(caso.id);
    }
    responderJson(res, 200, { creados });
  });
  enrutador.ruta("PUT", "/api/requerimientos/:req/columnas", async ({ parametros, req }, res) => {
    const columnas = await leerJson(req);
    const limpias = {};
    for (const campo of ["id", "nombre", "pasos", "esperado", "datos"]) {
      const valor = columnas[campo];
      if (valor && /^[A-Z]{1,3}$/.test(valor)) limpias[campo] = valor;
    }
    guardarColumnas(parametros.req, limpias);
    responderJson(res, 200, { columnas: limpias });
  });
  enrutador.ruta("GET", "/api/requerimientos/:req/avance", ({ parametros }, res) => {
    carpetaDelRequerimiento(parametros.req);
    const ruta = path12.join(RAIZ, "avance", `${parametros.req}.md`);
    responderJson(res, 200, { texto: fs11.existsSync(ruta) ? fs11.readFileSync(ruta, "utf-8") : "" });
  });
}

// src/ui/servidor/automatizacion.ts
var ARCHIVO = path13.join(RAIZ, "target", "ui", "automatizacion.json");
var CARPETA_PREGUNTAS = path13.join(RAIZ, "target", "ui", "preguntas");
var INTENTOS = 3;
var MODELOS = ["sonnet", "sonnet", "opus"];
var HERRAMIENTAS = ["Read", "Edit", "Write", "Glob", "Grep", "Bash"];
var SIN_USO = ["drag", "drop", "emulate_media", "evaluate", "file_upload", "network_request", "network_requests", "resize", "run_code_unsafe", "console_messages", "tabs", "handle_dialog"].map((accion) => `mcp__playwright__browser_${accion}`);
var PERMITIDAS = [...HERRAMIENTAS.filter((herramienta) => herramienta !== "Bash"), "Bash(npx bddgen:*)", "Bash(npm run tsc:*)", "mcp__playwright"];
var TERMINADOS = ["listo", "fallo", "detenido"];
var SIN_CONEXION = /net::ERR_|ENOTFOUND|ECONNREFUSED|ECONNRESET|CloudFront/;
var actual2 = null;
var notas = [];
var detenido = false;
var proceso = null;
var respuestas = [];
var pasosDelExcel = /* @__PURE__ */ new Map();
var avisarRespuesta = null;
var mcpEnVivo = null;
var esperandoRed = false;
var ultimaSesion = null;
var alFallar = "pausar";
var modoVivo = "sin-ventana";
var sesiones = /* @__PURE__ */ new Map();
function automatizacionEnCurso() {
  return Boolean(actual2?.enCurso);
}
function estadoDeAutomatizacion() {
  if (actual2) return actual2;
  try {
    const guardada = JSON.parse(fs12.readFileSync(ARCHIVO, "utf8"));
    guardada.pausa = void 0;
    if (guardada.enCurso) {
      guardada.enCurso = false;
      guardada.actividad = "Se interrumpi\xF3";
      for (const caso of guardada.casos) {
        if (!TERMINADOS.includes(caso.estado)) caso.estado = "pendiente";
      }
    }
    return { ...guardada, archivos: guardada.archivos ?? [], costo: guardada.costo ?? 0 };
  } catch {
    return null;
  }
}
function guardar() {
  if (!actual2) return;
  fs12.mkdirSync(path13.dirname(ARCHIVO), { recursive: true });
  fs12.writeFileSync(ARCHIVO, JSON.stringify(actual2, null, 2));
  avisos.emit("evento", { tipo: "automatizacion", automatizacion: actual2 });
}
function contar(texto) {
  if (!actual2) return;
  actual2.actividad = texto;
  guardar();
}
function nombreCorto(ruta) {
  return typeof ruta === "string" ? path13.basename(ruta) : "un archivo";
}
function narrar(evento) {
  if (evento?.type !== "assistant") return null;
  for (const parte of evento.message?.content ?? []) {
    if (parte.type === "tool_use") {
      const entrada = parte.input ?? {};
      if (parte.name === "Write" || parte.name === "Edit") return `Escribiendo ${nombreCorto(entrada.file_path)}`;
      if (parte.name === "Read") return `Leyendo ${nombreCorto(entrada.file_path)}`;
      if (parte.name === "Glob" || parte.name === "Grep") return "Buscando pasos y p\xE1ginas que ya existen";
      if (parte.name === "Bash") return /tsc/.test(entrada.command ?? "") ? "Revisando los tipos" : "Revisando que no falten pasos";
      if (String(parte.name).startsWith("mcp__playwright__")) {
        const accion = String(parte.name).replace("mcp__playwright__browser_", "");
        if (accion === "navigate") return "Abriendo el sistema";
        if (accion === "snapshot") return "Mirando la pantalla del sistema";
        if (accion === "take_screenshot") return "Sacando una captura para preguntarte";
        if (accion === "click" || accion === "type" || accion === "fill_form" || accion === "select_option") return "Probando la pantalla del sistema";
        return "Revisando el sistema";
      }
    }
    if (parte.type === "text" && parte.text?.trim()) {
      const linea = parte.text.trim().split("\n")[0].replace(/[*`#]/g, "");
      if (/^PREGUNTA:/i.test(linea)) return "Tengo una duda para ti";
      return linea.length > 110 ? `${linea.slice(0, 107)}\u2026` : linea;
    }
  }
  return null;
}
function preguntaDelTexto(texto) {
  const linea = texto.split("\n").map((parte) => parte.trim()).reverse().find((parte) => /^PREGUNTA:/i.test(parte.replace(/[*`]/g, "")));
  return linea ? linea.replace(/[*`]/g, "").replace(/^PREGUNTA:\s*/i, "").trim() || null : null;
}
var REGLA_PREGUNTA = 'Pregunta solo si ya lo buscaste en el sistema, en los datos de entrada y en los documentos del requerimiento. Si aun as\xED no puedes seguir sin una persona (un bot\xF3n o texto que no existe con ese nombre, datos de prueba que faltan, una pantalla distinta a la del Excel), no adivines: saca una captura con browser_take_screenshot si est\xE1s mirando el sistema y termina con una sola l\xEDnea `PREGUNTA: \u2026` que se entienda sin haber visto nada m\xE1s: el paso del Excel con su texto, d\xF3nde est\xE1s y qu\xE9 hiciste antes, qu\xE9 ves en pantalla y qu\xE9 propones. Por ejemplo `PREGUNTA: CP003, paso 5 ("Presionar Nuevo"): ya ingres\xE9 y abr\xED Pagos > N\xF3minas; ah\xED no hay bot\xF3n "Nuevo", solo "Crear n\xF3mina" y "Volver". \xBFUso "Crear n\xF3mina"?`';
function instruccion2(caso, rutaFeature, modulo, requerimiento) {
  return [
    `Automatiza el caso ${caso.id} del requerimiento ${requerimiento} siguiendo CLAUDE.md.`,
    `El escenario ya existe en ${rutaFeature}: ajusta sus pasos si hace falta y conserva los tags.`,
    `Caso del Excel. Nombre: ${caso.nombre}`,
    `Pasos:
${caso.pasos || "(sin pasos)"}`,
    `Resultado esperado:
${caso.esperado || "(sin resultado)"}`,
    ...caso.datos ? [
      `Datos de entrada (\xFAsalos, no los preguntes):
${caso.datos}`,
      "Si los datos traen usuario y clave, gu\xE1rdalos en src/resources/config.local.properties (qa.usuario y qa.clave, o claves nuevas con el mismo prefijo) y l\xE9elos con get(); nunca en el c\xF3digo ni en el .feature. Los dem\xE1s datos (RUT, montos, archivos) van en el escenario."
    ] : [],
    `Steps en src/steps/${requerimiento}/${modulo}/ y p\xE1gina en src/pages/${requerimiento}/${modulo}/, registrada en src/support/fixtures.ts. Reutiliza los pasos y p\xE1ginas que ya existen.`,
    "Antes de escribir, recorre el caso en el sistema con el MCP de Playwright (browser_navigate, browser_snapshot, browser_click, browser_type, browser_file_upload) siguiendo los pasos y datos del Excel, y anota el rol y el texto real de cada elemento. Usa browser_snapshot para mirar (no capturas). Despu\xE9s escribe feature, steps y page de una vez con esos localizadores. URL en app.url de src/resources/config.properties; el usuario y la clave en src/resources/config.local.properties, que nunca se copian al c\xF3digo.",
    ...documentosDelRequerimiento(requerimiento),
    "Al terminar corre `npx bddgen` para comprobar que no falte ning\xFAn paso. No ejecutes las pruebas: las ejecuta el Automatizador. Termina con una l\xEDnea corta de lo que hiciste.",
    REGLA_PREGUNTA,
    ...notasPendientes()
  ].join("\n\n");
}
function documentosDelRequerimiento(requerimiento) {
  const documentos = listarDocumentos(requerimiento);
  if (documentos.length === 0) return [];
  const lista = documentos.slice(0, 60).map((nombre) => `- ${nombre}`).join("\n");
  const resto = documentos.length > 60 ? `
\u2026 y ${documentos.length - 60} m\xE1s` : "";
  return [`Documentos del requerimiento en planillas/${requerimiento}/documentos/ (requerimiento, archivos de carga y m\xE1s). Si un paso pide subir o usar un archivo, o falta informaci\xF3n, b\xFAscalo ah\xED antes de preguntar. Esa carpeta no se sube al repositorio: si la prueba usa un archivo de ah\xED, c\xF3pialo a src/resources/archivos/${requerimiento}/ y \xFAsalo desde esa ruta.
${lista}${resto}`];
}
function notasPendientes() {
  const pendientes = notas.map((nota) => `Indicaci\xF3n del usuario: ${nota}`);
  notas = [];
  return pendientes;
}
function registrarArchivo(caso, nombre, entrada) {
  const archivo = entrada?.file_path;
  if (typeof archivo !== "string" || !actual2) return;
  const relativa = path13.relative(RAIZ, path13.resolve(RAIZ, archivo)).replaceAll("\\", "/");
  if (relativa.startsWith("..")) return;
  const texto = String(nombre === "Write" ? entrada.content ?? "" : entrada.new_string ?? "");
  const lineas = texto ? texto.split("\n").length : 0;
  if (!caso.archivos.includes(relativa)) caso.archivos.push(relativa);
  const previo = actual2.archivos.find((tocado) => tocado.ruta === relativa);
  if (previo) {
    previo.lineas += lineas;
    previo.caso = caso.id;
  } else {
    actual2.archivos.push({ ruta: relativa, caso: caso.id, lineas });
  }
  actual2.codigo = [...(actual2.codigo ?? []).filter((anterior) => anterior.ruta !== relativa), { ruta: relativa, texto: texto.slice(0, 4e3) }].slice(-6);
  avisos.emit("evento", { tipo: "automatizacion-codigo", ruta: relativa, nuevo: nombre === "Write" && !previo, texto: texto.slice(0, 4e3), caso: caso.id });
}
function guardarImagen(caso, contenido) {
  const imagen = contenido.find((parte) => parte?.type === "image" && parte.source?.data);
  if (!imagen) return null;
  const extension = String(imagen.source.media_type ?? "").includes("png") ? "png" : "jpg";
  fs12.mkdirSync(CARPETA_PREGUNTAS, { recursive: true });
  const nombre = `${caso.id}-${Date.now()}.${extension}`;
  fs12.writeFileSync(path13.join(CARPETA_PREGUNTAS, nombre), Buffer.from(imagen.source.data, "base64"));
  return `target/ui/preguntas/${nombre}`;
}
function correr(comando, argumentos, entrada, caso) {
  return new Promise((resolver) => {
    const [programa, ...base] = comando;
    proceso = (0, import_node_child_process4.spawn)(programa, [...base, ...argumentos], { cwd: RAIZ, windowsHide: true, env: { ...process.env, FORCE_COLOR: "0", [EN_VIVO]: modoVivo } });
    const respuesta = { sesion: null, error: null, pregunta: null, imagen: null };
    let resto = "";
    proceso.stdout?.on("data", (parte) => {
      const lineas = (resto + parte.toString()).split("\n");
      resto = lineas.pop() ?? "";
      for (const linea of lineas) {
        let evento;
        try {
          evento = JSON.parse(linea);
        } catch {
          continue;
        }
        if (evento.type === "system" && evento.subtype === "init") respuesta.sesion = evento.session_id ?? respuesta.sesion;
        if (evento.type === "assistant") {
          for (const pieza of evento.message?.content ?? []) {
            if (pieza.type === "tool_use" && (pieza.name === "Write" || pieza.name === "Edit")) registrarArchivo(caso, pieza.name, pieza.input);
          }
        }
        if (evento.type === "user") {
          for (const pieza of evento.message?.content ?? []) {
            const imagen = pieza.type === "tool_result" && Array.isArray(pieza.content) ? guardarImagen(caso, pieza.content) : null;
            if (imagen && actual2) {
              respuesta.imagen = imagen;
              actual2.pantalla = { imagen, titulo: caso.id };
            }
          }
        }
        if (evento.type === "result") {
          const uso = evento.usage ?? {};
          if (actual2) {
            actual2.tokens += (uso.input_tokens ?? 0) + (uso.output_tokens ?? 0) + (uso.cache_creation_input_tokens ?? 0) + (uso.cache_read_input_tokens ?? 0);
            actual2.costo += Number(evento.total_cost_usd ?? 0);
          }
          if (evento.is_error) respuesta.error = String(evento.result ?? evento.subtype ?? "El asistente no pudo terminar.");
          else respuesta.pregunta = preguntaDelTexto(String(evento.result ?? ""));
        }
        const texto = narrar(evento);
        if (texto) contar(texto);
      }
    });
    let errores = "";
    proceso.stderr?.on("data", (parte) => {
      errores = (errores + parte.toString()).slice(-2e3);
    });
    proceso.on("error", (fallo) => {
      respuesta.error = fallo.message;
    });
    proceso.on("close", (codigo) => {
      proceso = null;
      if (codigo !== 0 && !respuesta.error) respuesta.error = errores.trim() || `El asistente termin\xF3 con c\xF3digo ${codigo}.`;
      resolver(respuesta);
    });
    proceso.stdin?.end(entrada);
  });
}
function pasosDelEscenario(eventos) {
  const principales = /* @__PURE__ */ new Map();
  const raiz = /* @__PURE__ */ new Map();
  for (const linea of eventos.split("\n")) {
    let evento;
    try {
      evento = JSON.parse(linea);
    } catch {
      continue;
    }
    if (evento.tipo !== "paso") continue;
    if (evento.estado === "inicio") {
      raiz.set(evento.idPaso, evento.padre ? raiz.get(evento.padre) ?? evento.padre : evento.idPaso);
      if (!evento.padre) principales.set(evento.idPaso, { numero: principales.size + 1, titulo: evento.titulo, resultado: "sin terminar" });
      continue;
    }
    const paso = principales.get(raiz.get(evento.idPaso) ?? evento.idPaso);
    if (!paso) continue;
    if (evento.captura) paso.captura = evento.captura;
    if (principales.has(evento.idPaso)) paso.resultado = evento.resultado;
  }
  return [...principales.values()];
}
function probar(id, comandoPruebas) {
  return new Promise((resolver) => {
    let salida = "";
    const escuchar2 = (evento) => {
      if (evento.tipo === "consola" && evento.texto) salida = (salida + evento.texto).slice(-6e3);
    };
    avisos.on("evento", escuchar2);
    avisos.once("fin", (codigo) => {
      avisos.off("evento", escuchar2);
      let pasos = [];
      try {
        pasos = codigo === 0 ? [] : pasosDelEscenario(fs12.readFileSync(ARCHIVO_EVENTOS, "utf8"));
      } catch {
        pasos = [];
      }
      const fallido = pasos.find((paso) => paso.resultado === "failed");
      resolver({ paso: codigo === 0, salida, fallido: fallido ? { numero: fallido.numero, titulo: fallido.titulo, captura: fallido.captura } : null, pasos });
    });
    ejecutar(["--tags", `@${id}`], comandoPruebas, { [EN_VIVO]: modoVivo });
  });
}
function copiarCaptura(caso, captura) {
  if (!captura) return void 0;
  const origen = path13.join(RAIZ, "target", "ui", captura);
  if (!fs12.existsSync(origen)) return void 0;
  fs12.mkdirSync(CARPETA_PREGUNTAS, { recursive: true });
  const nombre = `${caso.id}-${Date.now()}-${path13.basename(origen)}`;
  fs12.copyFileSync(origen, path13.join(CARPETA_PREGUNTAS, nombre));
  return `target/ui/preguntas/${nombre}`;
}
function motivoDeLaFalla(salida) {
  const lineas = salida.split("\n").map((linea) => linea.trim()).filter(Boolean);
  const error = lineas.find((linea) => /error|expect|timeout|no se/i.test(linea)) ?? lineas.at(-1) ?? "La prueba fall\xF3.";
  return error.length > 220 ? `${error.slice(0, 217)}\u2026` : error;
}
function argumentosDeClaude(modelo) {
  const argumentos = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--model",
    modelo,
    "--permission-mode",
    "acceptEdits",
    "--setting-sources",
    "project",
    "--disable-slash-commands",
    "--tools",
    HERRAMIENTAS.join(","),
    "--allowedTools",
    PERMITIDAS.join(","),
    "--disallowedTools",
    [...SIN_USO, "Yield"].join(",")
  ];
  return [...argumentos, "--strict-mcp-config", "--mcp-config", mcpEnVivo ?? configuracionMcp()];
}
function devolverALaCola(caso) {
  caso.intentos = Math.max(0, caso.intentos - 1);
  caso.estado = "pendiente";
}
async function trabajarCaso(caso, entradaInicial, opciones, comando) {
  let entrada = entradaInicial;
  let ultimaCaptura;
  let ultimosPasos;
  while (caso.intentos < INTENTOS && !detenido) {
    caso.intentos += 1;
    caso.modelo = MODELOS[Math.min(caso.intentos, MODELOS.length) - 1];
    caso.estado = caso.intentos === 1 ? "escribiendo" : "corrigiendo";
    contar(caso.intentos === 1 ? `Empezando ${caso.id}` : `Corrigiendo ${caso.id} (intento ${caso.intentos} de ${INTENTOS})`);
    const sesion = sesiones.get(caso.id) ?? ultimaSesion;
    const respuesta = await correr(comando, [...argumentosDeClaude(caso.modelo), ...sesion ? ["--resume", sesion] : []], entrada, caso);
    if (detenido) break;
    if (respuesta.sesion) {
      sesiones.set(caso.id, respuesta.sesion);
      ultimaSesion = respuesta.sesion;
    }
    if (respuesta.error) {
      devolverALaCola(caso);
      return `Claude no pudo seguir: ${respuesta.error.slice(0, 200)}`;
    }
    if (respuesta.pregunta) {
      caso.intentos -= 1;
      caso.estado = "esperando";
      caso.pregunta = { texto: respuesta.pregunta, captura: respuesta.imagen ?? ultimaCaptura, pasos: ultimosPasos, pasosExcel: pasosDelExcel.get(caso.id) };
      contar(`Te dej\xE9 una pregunta sobre ${caso.id}`);
      return;
    }
    caso.estado = "ejecutando";
    contar(`Ejecutando ${caso.id} en el navegador`);
    const resultado = await probar(caso.id, opciones.comandoPruebas);
    if (detenido) break;
    if (!resultado.paso && SIN_CONEXION.test(resultado.salida)) {
      devolverALaCola(caso);
      return explicarFalloDeCarga(resultado.salida);
    }
    if (resultado.paso) {
      caso.estado = "listo";
      caso.motivo = void 0;
      contar(`${caso.id} pas\xF3`);
      return;
    }
    caso.motivo = resultado.fallido ? `Paso ${resultado.fallido.numero} (${resultado.fallido.titulo}): ${motivoDeLaFalla(resultado.salida)}` : motivoDeLaFalla(resultado.salida);
    ultimaCaptura = copiarCaptura(caso, resultado.fallido?.captura) ?? ultimaCaptura;
    if (resultado.pasos.length) ultimosPasos = resultado.pasos.map((paso) => ({ ...paso, captura: copiarCaptura(caso, paso.captura) }));
    entrada = [
      `La prueba del caso ${caso.id} fall\xF3${resultado.fallido ? ` en el paso ${resultado.fallido.numero}: ${resultado.fallido.titulo}` : ""}. Salida:`,
      resultado.salida.slice(-3e3),
      "Corrige la causa y comprueba con `npx bddgen`. No ejecutes las pruebas.",
      REGLA_PREGUNTA,
      ...notasPendientes()
    ].join("\n\n");
  }
  if (!detenido && ultimaCaptura && caso.intentos >= INTENTOS) {
    caso.estado = "esperando";
    caso.intentos = INTENTOS - 1;
    caso.pregunta = { texto: `${caso.id}: no pude arreglarlo solo. ${caso.motivo ?? ""} \xBFQu\xE9 deber\xEDa hacer?`.trim(), captura: ultimaCaptura, pasos: ultimosPasos, pasosExcel: pasosDelExcel.get(caso.id) };
    contar(`Te dej\xE9 una pregunta sobre ${caso.id}`);
    return;
  }
  caso.estado = detenido ? "detenido" : "fallo";
  guardar();
}
function rutaDelEscenario(datos, opciones) {
  const existente = datos.escenarios[0]?.rutaFeature;
  if (existente) return existente;
  const { ruta, texto } = nuevoEscenarioDesdeCaso(datos, opciones.requerimiento, opciones.modulo);
  const destino = resolverRutaSegura(ruta);
  if (!fs12.existsSync(destino)) {
    fs12.mkdirSync(path13.dirname(destino), { recursive: true });
    fs12.writeFileSync(destino, texto, "utf-8");
  }
  return ruta;
}
function esperarRespuesta() {
  return new Promise((resolver) => {
    avisarRespuesta = () => {
      avisarRespuesta = null;
      resolver();
    };
  });
}
async function automatizar(opciones) {
  if (actual2?.enCurso) throw new ErrorDeUsuario("Ya hay una automatizaci\xF3n en curso.", 409);
  if (ejecucionEnCurso()) throw new ErrorDeUsuario("Hay una ejecuci\xF3n de pruebas en curso. Espera que termine.", 409);
  const comando = opciones.comandoAsistente ?? comandoClaude();
  if (!comando) throw new ErrorDeUsuario("Claude no est\xE1 instalado en este equipo.");
  const { casos } = casosConEstado(opciones.requerimiento);
  const elegidos = casos.filter((caso) => opciones.casos ? opciones.casos.includes(caso.id) : !["pas\xF3", "no automatizable", "defecto conocido"].includes(caso.estado));
  if (elegidos.length === 0) throw new ErrorDeUsuario("No hay casos por automatizar: los de este Excel ya est\xE1n automatizados.");
  detenido = false;
  notas = [];
  respuestas = [];
  sesiones.clear();
  ultimaSesion = null;
  alFallar = opciones.alFallar ?? "pausar";
  const anterior = estadoDeAutomatizacion();
  const mismo = anterior?.requerimiento === opciones.requerimiento;
  actual2 = {
    requerimiento: opciones.requerimiento,
    modulo: opciones.modulo,
    casos: elegidos.map((caso) => ({ id: caso.id, nombre: caso.nombre, estado: "pendiente", intentos: 0, archivos: [] })),
    archivos: mismo ? anterior.archivos : [],
    enCurso: true,
    actividad: "Preparando",
    inicio: (/* @__PURE__ */ new Date()).toISOString(),
    tokens: mismo ? anterior.tokens : 0,
    costo: mismo ? anterior.costo : 0
  };
  guardar();
  limpiarEnVivo();
  modoVivo = "sin-ventana";
  const vivo = { navegador: opciones.comandoAsistente ? null : await prepararNavegador() };
  try {
    return await recorrer(opciones, elegidos, comando, vivo);
  } finally {
    mcpEnVivo = null;
    await vivo.navegador?.cerrar();
  }
}
async function prepararNavegador() {
  try {
    const navegador = await abrirNavegadorDeClaude(modoVivo);
    mcpEnVivo = configuracionMcp(navegador.endpoint);
    return navegador;
  } catch {
    return null;
  }
}
function sinConexion(mensaje) {
  const linea = mensaje.split("\n").find((parte) => /SIN CONEXIÓN/.test(parte))?.replace(/^SIN CONEXIÓN:\s*/, "");
  return linea || "No se pudo abrir el sistema. Con\xE9ctate a la VPN y aprieta Seguir.";
}
async function recorrer(opciones, elegidos, comando, vivo) {
  if (!actual2) throw new Error("Sin automatizaci\xF3n");
  const comprobar = opciones.comprobarConexion ?? (async () => {
    if (!vivo.navegador) return revisarConexion();
    const conexion = await vivo.navegador.revisar();
    if (conexion.ok || modoVivo !== "sin-ventana" || !/\(403\)/.test(conexion.mensaje)) return conexion;
    await vivo.navegador.cerrar();
    modoVivo = "escondida";
    vivo.navegador = await prepararNavegador();
    return vivo.navegador ? vivo.navegador.revisar() : revisarConexion();
  });
  let revisar = true;
  esperandoRed = false;
  const porId = new Map(elegidos.map((datos) => [datos.id, datos]));
  pasosDelExcel = new Map(elegidos.map((datos) => [datos.id, datos.pasos]));
  const cola = [...actual2.casos];
  const probarPrimero = new Set(elegidos.filter((datos) => datos.estado === "sin ejecutar").map((datos) => datos.id));
  while (!detenido) {
    if (actual2.pausa) {
      contar(esperandoRed ? "Esperando la VPN: reintento solo" : "En pausa");
      if (esperandoRed) {
        await Promise.race([esperarRespuesta(), new Promise((resolver) => setTimeout(resolver, opciones.reintentoConexion ?? 1e4))]);
        avisarRespuesta = null;
      } else {
        await esperarRespuesta();
      }
      if (detenido) break;
      if (esperandoRed && actual2.pausa) {
        const conexion = await comprobar();
        if (detenido) break;
        if (conexion.ok) {
          actual2.pausa = void 0;
          esperandoRed = false;
          contar("Conexi\xF3n de vuelta");
        } else {
          actual2.pausa = sinConexion(conexion.mensaje);
        }
        continue;
      }
      revisar = true;
      continue;
    }
    if (revisar) {
      revisar = false;
      contar("Revisando que el sistema abra");
      const conexion = await comprobar();
      if (detenido) break;
      if (!conexion.ok) {
        actual2.pausa = sinConexion(conexion.mensaje);
        esperandoRed = true;
        continue;
      }
    }
    const respondida = respuestas.shift();
    if (respondida) {
      const caso2 = actual2.casos.find((item) => item.id === respondida.id);
      if (!caso2) continue;
      const pregunta = respondida.pregunta;
      if (respondida.texto === null) {
        caso2.estado = "fallo";
        caso2.motivo = `Sin respuesta: ${pregunta}`;
        guardar();
        continue;
      }
      const motivo = await trabajarCaso(caso2, `Respuesta del usuario a tu pregunta "${pregunta}": ${respondida.texto}

Sigue con el caso ${caso2.id}.`, opciones, comando);
      if (motivo) pausarPor(motivo, caso2, cola, probarPrimero);
      continue;
    }
    const esperando = actual2.casos.find((item) => item.estado === "esperando");
    if (esperando) {
      contar(`Esperando tu respuesta sobre ${esperando.id}`);
      await esperarRespuesta();
      continue;
    }
    const caso = cola.shift();
    if (caso) {
      const datos = porId.get(caso.id);
      if (probarPrimero.delete(caso.id)) {
        caso.estado = "ejecutando";
        contar(`Probando ${caso.id}, que ya estaba escrito`);
        const previo = await probar(caso.id, opciones.comandoPruebas);
        if (detenido) break;
        if (previo.paso) {
          caso.estado = "listo";
          contar(`${caso.id} ya funcionaba`);
          continue;
        }
        if (SIN_CONEXION.test(previo.salida)) {
          caso.estado = "pendiente";
          pausarPor(explicarFalloDeCarga(previo.salida), caso, cola, probarPrimero);
          continue;
        }
      }
      const motivo = await trabajarCaso(caso, instruccion2(datos, rutaDelEscenario(datos, opciones), opciones.modulo, opciones.requerimiento), opciones, comando);
      if (motivo) {
        pausarPor(motivo, caso, cola, probarPrimero);
        continue;
      }
      if (caso.estado === "fallo" && alFallar === "pausar" && cola.length > 0) {
        actual2.pausa = `${caso.id} fall\xF3: ${caso.motivo ?? "revisa el motivo"}. \xBFSigo con los dem\xE1s?`;
        contar("En pausa");
      }
      continue;
    }
    break;
  }
  for (const caso of actual2.casos) {
    if (!TERMINADOS.includes(caso.estado) && caso.estado !== "esperando") caso.estado = "detenido";
  }
  actual2.enCurso = false;
  actual2.pausa = void 0;
  actual2.fin = (/* @__PURE__ */ new Date()).toISOString();
  actual2.actividad = detenido ? "Detenido" : "Terminado";
  guardar();
  const terminado = actual2;
  actual2 = null;
  return terminado;
}
function pausarPor(motivo, caso, cola, probarPrimero) {
  if (!actual2) return;
  cola.unshift(caso);
  if (sesiones.has(caso.id) || caso.archivos.length > 0) probarPrimero.add(caso.id);
  actual2.pausa = motivo;
  contar("En pausa");
}
function pausar(pausa, nuevoAlFallar) {
  if (!actual2?.enCurso) throw new ErrorDeUsuario("No hay una automatizaci\xF3n en curso.");
  actual2.pausa = pausa ? "Pausado por ti. Termino lo que estoy haciendo y espero." : void 0;
  esperandoRed = false;
  if (nuevoAlFallar) alFallar = nuevoAlFallar;
  contar(pausa ? "Pauso despu\xE9s de este paso" : "Sigo");
  if (!pausa) avisarRespuesta?.();
}
function responder(id, texto) {
  if (!actual2?.enCurso) throw new ErrorDeUsuario("No hay una automatizaci\xF3n en curso.");
  const caso = actual2.casos.find((item) => item.id === id);
  if (caso?.estado !== "esperando") throw new ErrorDeUsuario("Ese caso no tiene una pregunta pendiente.");
  respuestas.push({ id, texto, pregunta: caso.pregunta?.texto ?? "" });
  caso.estado = texto === null ? "fallo" : "escribiendo";
  caso.pregunta = void 0;
  contar(texto === null ? `Omitiste ${id}` : `Recib\xED tu respuesta sobre ${id}`);
  avisarRespuesta?.();
}
function detenerAutomatizacion() {
  if (!actual2?.enCurso) return;
  detenido = true;
  avisarRespuesta?.();
  const pid = proceso?.pid ?? ejecucionEnCurso()?.proceso.pid;
  if (!pid) return;
  if (process.platform === "win32") (0, import_node_child_process4.spawnSync)("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true });
  else process.kill(pid, "SIGTERM");
}
function registrarAutomatizacion(enrutador) {
  enrutador.ruta("GET", "/api/automatizacion", (_pedido, res) => {
    responderJson(res, 200, { automatizacion: estadoDeAutomatizacion() });
  });
  enrutador.ruta("POST", "/api/automatizacion", async ({ req }, res) => {
    const { requerimiento, modulo, casos } = await leerJson(req);
    if (!requerimiento || !/^[\w-]+$/.test(requerimiento)) throw new ErrorDeUsuario("Falta el requerimiento.");
    const moduloLimpio = (modulo ?? "").trim() || "general";
    if (!/^[\wáéíóúñÁÉÍÓÚÑ -]+$/.test(moduloLimpio)) throw new ErrorDeUsuario("El m\xF3dulo solo puede tener letras, n\xFAmeros y espacios.");
    let fallo = null;
    const trabajo = automatizar({ requerimiento, modulo: moduloLimpio, casos }).catch((error) => {
      fallo = error;
    });
    await Promise.race([trabajo, new Promise((resolver) => setTimeout(resolver, 50))]);
    if (fallo) throw fallo;
    responderJson(res, 200, { automatizacion: estadoDeAutomatizacion() });
  });
  enrutador.ruta("POST", "/api/automatizacion/nota", async ({ req }, res) => {
    const { texto } = await leerJson(req);
    if (!actual2?.enCurso) throw new ErrorDeUsuario("No hay una automatizaci\xF3n en curso.");
    if (!texto?.trim()) throw new ErrorDeUsuario("Escribe la indicaci\xF3n.");
    notas.push(texto.trim().slice(0, 1e3));
    contar("Indicaci\xF3n recibida: la uso en el siguiente paso");
    responderJson(res, 200, { ok: true });
  });
  enrutador.ruta("POST", "/api/automatizacion/respuesta", async ({ req }, res) => {
    const { caso, texto, omitir } = await leerJson(req);
    if (!caso) throw new ErrorDeUsuario("Falta el caso.");
    if (!omitir && !texto?.trim()) throw new ErrorDeUsuario("Escribe tu respuesta.");
    responder(caso, omitir ? null : texto.trim().slice(0, 1e3));
    responderJson(res, 200, { ok: true });
  });
  enrutador.ruta("POST", "/api/automatizacion/pausa", async ({ req }, res) => {
    const { pausar: pausa, alFallar: nuevo } = await leerJson(req);
    pausar(Boolean(pausa), nuevo === "seguir" || nuevo === "pausar" ? nuevo : void 0);
    responderJson(res, 200, { ok: true });
  });
  enrutador.ruta("POST", "/api/automatizacion/detener", (_pedido, res) => {
    detenerAutomatizacion();
    responderJson(res, 200, { ok: true });
  });
}

// src/ui/servidor/formatos.ts
var import_node_child_process5 = require("node:child_process");
var fs13 = __toESM(require("node:fs"));
var path14 = __toESM(require("node:path"));
var EXTENSIONES_DOCUMENTO = [".pdf", ".docx", ".csv", ".md", ".txt", ".json", ".html", ".png", ".jpg", ".jpeg"];
var DIR_BASE = fs13.existsSync(path14.join(__dirname, "formatos")) ? path14.join(__dirname, "formatos") : path14.join(__dirname, "..", "formatos");
var DIR_LOCAL = path14.join(RAIZ, ".runly", "formatos");
var ESPERA_MAXIMA = 5 * 6e4;
function leerFormatos(carpeta, origen) {
  if (!fs13.existsSync(carpeta)) return [];
  return fs13.readdirSync(carpeta).filter((archivo) => archivo.endsWith(".md")).sort().map((archivo) => {
    const texto = fs13.readFileSync(path14.join(carpeta, archivo), "utf-8");
    const campo = (nombre) => new RegExp(`^${nombre}:\\s*(.+)$`, "m").exec(texto)?.[1].trim() ?? "";
    const id = path14.basename(archivo, ".md");
    return { id, nombre: campo("nombre") || id, descripcion: campo("descripcion"), origen, ruta: path14.join(carpeta, archivo) };
  });
}
function listarFormatos() {
  const locales = leerFormatos(DIR_LOCAL, "local");
  return [...leerFormatos(DIR_BASE, "base").filter((base) => !locales.some((local) => local.id === base.id)), ...locales];
}
function textoDeDocx(docx) {
  const xml = entradasZip(docx).get("word/document.xml")?.().toString("utf-8");
  if (!xml) throw new ErrorDeUsuario("El archivo no parece un Word (.docx) v\xE1lido.");
  return xml.replace(/<\/w:p>/g, "\n").replace(/<\/w:tc>/g, " | ").replace(/<\/w:tr>/g, "\n").replace(/<w:tab\/>/g, "	").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function textoLimpio(valor) {
  return typeof valor === "string" ? valor.trim() : Array.isArray(valor) ? valor.map(String).join("\n") : "";
}
function casosValidados(crudo) {
  const lista = crudo?.casos;
  if (!Array.isArray(lista)) return [];
  return lista.map((caso) => ({
    id: textoLimpio(caso?.id),
    nombre: textoLimpio(caso?.nombre),
    pasos: textoLimpio(caso?.pasos),
    esperado: textoLimpio(caso?.esperado),
    ...textoLimpio(caso?.datos) ? { datos: textoLimpio(caso.datos) } : {}
  })).filter((caso) => /\d/.test(caso.id) && caso.id.length <= 40);
}
function pedirAClaude(comando, entrada) {
  return new Promise((resolver, rechazar) => {
    const [programa, ...base] = comando;
    const herramientas = "Read,Write,Glob";
    const proceso2 = (0, import_node_child_process5.spawn)(programa, [
      ...base,
      "-p",
      "--model",
      "sonnet",
      "--permission-mode",
      "acceptEdits",
      "--setting-sources",
      "project",
      "--disable-slash-commands",
      "--tools",
      herramientas,
      "--allowedTools",
      herramientas,
      "--strict-mcp-config"
    ], { cwd: RAIZ, windowsHide: true, env: { ...process.env, FORCE_COLOR: "0" } });
    let errores = "";
    const limite = setTimeout(() => proceso2.kill(), ESPERA_MAXIMA);
    proceso2.stderr?.on("data", (parte) => {
      errores = (errores + parte.toString()).slice(-1500);
    });
    proceso2.on("error", (fallo) => {
      clearTimeout(limite);
      rechazar(new ErrorDeUsuario(fallo.message, 500));
    });
    proceso2.on("close", (codigo) => {
      clearTimeout(limite);
      if (codigo === 0) resolver();
      else rechazar(new ErrorDeUsuario(errores.trim() || "Claude no pudo leer el documento. Revisa que tengas la sesi\xF3n iniciada.", 502));
    });
    proceso2.stdin?.end(entrada);
  });
}
function instrucciones(relativa, requerimiento, formatos) {
  const lista = formatos.map((formato) => `- ${formato.id}: ${formato.descripcion} (receta: ${path14.relative(RAIZ, formato.ruta).replace(/\\/g, "/")})`).join("\n");
  return `Eres el lector de documentos de Runly. Convierte el documento "${relativa}" en casos de prueba.

Formatos que ya se conocen:
${lista}

1. Si alguno encaja con el documento, lee su receta y s\xEDguela.
2. Si ninguno encaja, extrae igual y crea una receta nueva en .runly/formatos/<id-corto-en-minusculas>.md con el mismo formato de las dem\xE1s (encabezado con nombre y descripcion, y las secciones "C\xF3mo reconocerlo" y "C\xF3mo extraer"). La receta describe solo la estructura del formato: nada de datos reales, nombres de personas, URLs ni contenido del documento.
3. Escribe planillas/${requerimiento}/${ARCHIVO_CASOS} con este JSON: {"formato":"<id de la receta usada o creada>","casos":[{"id":"","nombre":"","pasos":"","esperado":"","datos":""}]}. En pasos y esperado, una l\xEDnea por paso, numerada ("1. ..."). Si el documento no trae c\xF3digos de caso, usa CP001, CP002...
4. No modifiques nada m\xE1s. Responde solo "listo".`;
}
function registrarFormatos(enrutador) {
  enrutador.ruta("GET", "/api/formatos", (_pedido, res) => {
    responderJson(res, 200, { formatos: listarFormatos().map(({ ruta: _ruta, ...formato }) => formato) });
  });
  enrutador.ruta("POST", "/api/requerimientos/subir-documento", async ({ req }, res) => {
    const crudo = req.headers["x-nombre-archivo"];
    const nombre = path14.basename(decodeURIComponent(Array.isArray(crudo) ? crudo[0] : crudo ?? ""));
    const extension = path14.extname(nombre).toLowerCase();
    if (!nombre || !EXTENSIONES_DOCUMENTO.includes(extension)) {
      throw new ErrorDeUsuario(`No s\xE9 leer ese formato. Prueba con ${EXTENSIONES_DOCUMENTO.join(", ")} o un Excel.`, 415);
    }
    const requerimiento = String(req.headers["x-requerimiento"] ?? "").trim().toUpperCase() || requerimientoDelNombre(nombre);
    const cuerpo = await leerCuerpo(req);
    if (!requerimiento) throw new ErrorDeUsuario("No se encontr\xF3 el requerimiento en el nombre del archivo.", 422, { pideRequerimiento: true });
    const comando = comandoClaude();
    if (!comando) throw new ErrorDeUsuario("Este formato necesita a Claude y no est\xE1 instalado en este equipo.", 409, { necesitaClaude: true });
    const carpeta = carpetaDelRequerimiento(requerimiento);
    fs13.mkdirSync(carpeta, { recursive: true });
    fs13.writeFileSync(path14.join(carpeta, nombre), cuerpo);
    let leer = path14.join(carpeta, nombre);
    if (extension === ".docx") {
      leer = path14.join(carpeta, `${path14.parse(nombre).name}.texto.txt`);
      fs13.writeFileSync(leer, textoDeDocx(cuerpo), "utf-8");
    }
    const destino = path14.join(carpeta, ARCHIVO_CASOS);
    fs13.rmSync(destino, { force: true });
    const antes = listarFormatos();
    await pedirAClaude(comando, instrucciones(path14.relative(RAIZ, leer).replace(/\\/g, "/"), requerimiento, antes));
    if (!fs13.existsSync(destino)) throw new ErrorDeUsuario("Claude no encontr\xF3 casos en el documento. Revisa que sean casos de prueba, o s\xFAbelo como Excel.", 422);
    const datos = JSON.parse(fs13.readFileSync(destino, "utf-8"));
    const casos = casosValidados(datos);
    if (casos.length === 0) {
      fs13.rmSync(destino, { force: true });
      throw new ErrorDeUsuario("No se encontraron casos de prueba en el documento.", 422);
    }
    fs13.writeFileSync(destino, JSON.stringify({ origen: nombre, formato: datos.formato ?? "", casos }, null, 2));
    const usado = listarFormatos().find((formato) => formato.id === datos.formato);
    responderJson(res, 200, {
      requerimiento,
      archivo: nombre,
      origen: "documento",
      total: casos.length,
      casos,
      formato: usado ? { id: usado.id, nombre: usado.nombre, nuevo: !antes.some((formato) => formato.id === usado.id) } : null
    });
  });
}

// src/ui/servidor/evidencias.ts
var fs14 = __toESM(require("node:fs"));
var path15 = __toESM(require("node:path"));
var CARPETA_PDF = path15.join(RAIZ, "target", "evidencias-pdf");
var CARPETA_TRAZAS = path15.join(RAIZ, "target", "trazas");
function archivosCon(carpeta, condicion) {
  if (!fs14.existsSync(carpeta)) return [];
  return fs14.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path15.join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosCon(ruta, condicion);
    return condicion(entrada.name) ? [ruta] : [];
  });
}
function describir(ruta) {
  return {
    ruta: rutaRelativa(ruta),
    nombre: path15.basename(ruta),
    carpeta: path15.relative(CARPETA_PDF, path15.dirname(ruta)).split(path15.sep).join("/"),
    fecha: fs14.statSync(ruta).mtime.toISOString()
  };
}
function registrarEvidencias(enrutador) {
  enrutador.ruta("GET", "/api/evidencias", (_pedido, res) => {
    const pdfs = archivosCon(CARPETA_PDF, (nombre) => nombre.endsWith(".pdf")).map(describir).sort((primero, segundo) => segundo.fecha.localeCompare(primero.fecha));
    const trazas = archivosCon(CARPETA_TRAZAS, (nombre) => nombre === "trace.zip").map((ruta) => ({
      ruta: rutaRelativa(ruta),
      escenario: path15.basename(path15.dirname(ruta)),
      fecha: fs14.statSync(ruta).mtime.toISOString()
    }));
    responderJson(res, 200, {
      pdfs,
      trazas,
      allure: fs14.existsSync(path15.join(RAIZ, "target", "Reporte-Allure.html")),
      playwright: fs14.existsSync(path15.join(RAIZ, "target", "otros", "playwright-report", "index.html"))
    });
  });
}

// src/ui/servidor/features.ts
var import_node_child_process6 = require("node:child_process");
var fs15 = __toESM(require("node:fs"));
var path16 = __toESM(require("node:path"));
function rutaDeFeature(relativa) {
  const absoluta = resolverRutaSegura(relativa ?? "");
  const relativaAFeatures = path16.relative(CARPETA_FEATURES, absoluta);
  if (relativaAFeatures.startsWith("..") || path16.isAbsolute(relativaAFeatures) || !absoluta.endsWith(".feature")) {
    throw new ErrorDeUsuario("Solo se pueden editar archivos .feature dentro de src/features.");
  }
  return absoluta;
}
function analizar(texto) {
  const resultado = leerFeature(texto);
  if ("soloTexto" in resultado) return { feature: null, motivo: resultado.motivo, pasosSinDefinir: [] };
  return { feature: resultado, motivo: null, pasosSinDefinir: pasosSinDefinir(resultado, cargarCatalogo()) };
}
function revisarConBddgen() {
  return new Promise((resolver) => {
    const proceso2 = (0, import_node_child_process6.spawn)(process.execPath, [path16.join(RAIZ, "node_modules", "playwright-bdd", "dist", "cli", "index.js"), "test"], {
      cwd: RAIZ,
      windowsHide: true,
      env: { ...process.env, FORCE_COLOR: "0", PASOS_FALTANTES: "fail-on-gen" }
    });
    let salida = "";
    proceso2.stdout.on("data", (parte) => {
      salida += parte.toString();
    });
    proceso2.stderr.on("data", (parte) => {
      salida += parte.toString();
    });
    proceso2.on("close", (codigo) => resolver({ ok: codigo === 0, salida: salida.trim() }));
    proceso2.on("error", (error) => resolver({ ok: false, salida: error.message }));
  });
}
function registrarFeatures(enrutador) {
  enrutador.ruta("GET", "/api/features", ({ url }, res) => {
    const ruta = rutaDeFeature(url.searchParams.get("ruta"));
    if (!fs15.existsSync(ruta)) throw new ErrorDeUsuario("No existe el archivo.", 404);
    const texto = fs15.readFileSync(ruta, "utf-8");
    responderJson(res, 200, { ruta: rutaRelativa(ruta), texto, ...analizar(texto) });
  });
  enrutador.ruta("PUT", "/api/features", async ({ url, req }, res) => {
    const ruta = rutaDeFeature(url.searchParams.get("ruta"));
    const cuerpo = await leerJson(req);
    if (cuerpo.crear && fs15.existsSync(ruta)) {
      throw new ErrorDeUsuario('Ya existe un escenario con ese nombre en ese m\xF3dulo. Cambia el m\xF3dulo o marca "reemplazarlo".', 409);
    }
    const texto = cuerpo.feature ? escribirFeature(cuerpo.feature) : cuerpo.texto;
    if (typeof texto !== "string" || !texto.trim()) throw new ErrorDeUsuario("El escenario est\xE1 vac\xEDo.");
    fs15.mkdirSync(path16.dirname(ruta), { recursive: true });
    fs15.writeFileSync(ruta, texto.replace(/\r\n/g, "\n"), "utf-8");
    responderJson(res, 200, { ruta: rutaRelativa(ruta), texto, ...analizar(texto) });
  });
  enrutador.ruta("POST", "/api/features/analizar", async ({ req }, res) => {
    const { texto, feature } = await leerJson(req);
    const textoFinal = feature ? escribirFeature(feature) : texto ?? "";
    responderJson(res, 200, { texto: textoFinal, ...analizar(textoFinal) });
  });
  enrutador.ruta("POST", "/api/features/borrador", async ({ req }, res) => {
    const { requerimiento, modulo, caso: idCaso } = await leerJson(req);
    if (!requerimiento || !modulo || !idCaso) throw new ErrorDeUsuario("Faltan el requerimiento, el m\xF3dulo o el caso.");
    const caso = leerCasos(requerimiento).casos.find((item) => item.id === idCaso);
    if (!caso) throw new ErrorDeUsuario(`No est\xE1 el caso ${idCaso} en el Excel.`, 404);
    const { ruta, texto } = nuevoEscenarioDesdeCaso(caso, requerimiento, modulo);
    responderJson(res, 200, { ruta, texto, existe: fs15.existsSync(rutaDeFeature(ruta)), ...analizar(texto) });
  });
  enrutador.ruta("POST", "/api/features/revisar", async (_pedido, res) => {
    responderJson(res, 200, await revisarConBddgen());
  });
  enrutador.ruta("GET", "/api/catalogo", (_pedido, res) => {
    responderJson(res, 200, { pasos: cargarCatalogo() });
  });
}

// src/ui/servidor/plantilla.ts
var fs16 = __toESM(require("node:fs"));
var path17 = __toESM(require("node:path"));
var DIR_PLANTILLA = fs16.existsSync(path17.join(__dirname, "plantilla")) ? path17.join(__dirname, "plantilla") : path17.join(__dirname, "..", "..", "..", "plantilla");
var NO_COPIAR = ["src/pruebas", "package.json", "gitignore"];
function archivos(carpeta, relativa = "") {
  return fs16.readdirSync(path17.join(carpeta, relativa), { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path17.posix.join(relativa.split(path17.sep).join("/"), entrada.name);
    if (NO_COPIAR.includes(ruta)) return [];
    return entrada.isDirectory() ? archivos(carpeta, ruta) : [ruta];
  });
}
function unirPackage(origen, destino) {
  const plantilla = JSON.parse(fs16.readFileSync(origen, "utf-8"));
  if (!fs16.existsSync(destino)) {
    fs16.writeFileSync(destino, `${JSON.stringify(plantilla, null, 2)}
`);
    return true;
  }
  const actual3 = JSON.parse(fs16.readFileSync(destino, "utf-8"));
  let cambio = false;
  for (const seccion of ["scripts", "devDependencies"]) {
    actual3[seccion] ??= {};
    for (const [nombre, valor] of Object.entries(plantilla[seccion] ?? {})) {
      if (actual3[seccion][nombre] === void 0) {
        actual3[seccion][nombre] = valor;
        cambio = true;
      }
    }
  }
  if (cambio) fs16.writeFileSync(destino, `${JSON.stringify(actual3, null, 2)}
`);
  return cambio;
}
function unirGitignore(origen, destino) {
  const nuevas = fs16.readFileSync(origen, "utf-8").split(/\r?\n/).filter(Boolean);
  const actual3 = fs16.existsSync(destino) ? fs16.readFileSync(destino, "utf-8") : "";
  const existentes = new Set(actual3.split(/\r?\n/));
  const faltan = nuevas.filter((linea) => !existentes.has(linea));
  if (faltan.length) fs16.writeFileSync(destino, `${actual3}${actual3 && !actual3.endsWith("\n") ? "\n" : ""}${faltan.join("\n")}
`);
}
function copiarPlantilla(origen, destino) {
  const copiados = [];
  const omitidos = [];
  for (const relativa of archivos(origen)) {
    const salida = path17.join(destino, relativa);
    if (fs16.existsSync(salida)) {
      omitidos.push(relativa);
      continue;
    }
    fs16.mkdirSync(path17.dirname(salida), { recursive: true });
    fs16.copyFileSync(path17.join(origen, relativa), salida);
    copiados.push(relativa);
  }
  const instalar = unirPackage(path17.join(origen, "package.json"), path17.join(destino, "package.json"));
  unirGitignore(path17.join(origen, "gitignore"), path17.join(destino, ".gitignore"));
  return { copiados, omitidos, instalar };
}

// src/ui/servidor/servidor.ts
var PUERTO_PREDETERMINADO = 4321;
var ESPERA_SIN_PESTANAS = 6e4;
var ESPERA_INICIAL = 12e4;
var ARCHIVO_SERVIDOR = path18.join(RAIZ, "target", "ui", "servidor.json");
function debeApagarse(estado) {
  return estado.pestanas === 0 && !estado.ejecutando && estado.ahora - estado.sinPestanasDesde > ESPERA_SIN_PESTANAS;
}
function apagarSinPestanas(cerrar) {
  let sinPestanasDesde = Date.now() + ESPERA_INICIAL - ESPERA_SIN_PESTANAS;
  setInterval(() => {
    const ahora = Date.now();
    const pestanas = pestanasAbiertas();
    if (pestanas > 0) sinPestanasDesde = ahora;
    if (!debeApagarse({ pestanas, ejecutando: Boolean(ejecucionEnCurso()) || automatizacionEnCurso(), sinPestanasDesde, ahora })) return;
    fs17.rmSync(ARCHIVO_SERVIDOR, { force: true });
    void cerrar().finally(() => process.exit(0));
  }, 5e3);
}
var TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".md": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};
var DIR_WEB = fs17.existsSync(path18.join(__dirname, "web", "index.html")) ? path18.join(__dirname, "web") : path18.join(__dirname, "..", "web");
var ESTATICOS = [
  ["/iconos/", path18.join(RAIZ, "node_modules", "lucide-static", "icons")],
  ["/fuentes/geist/", path18.join(RAIZ, "node_modules", "@fontsource", "geist", "files")],
  ["/fuentes/geist-mono/", path18.join(RAIZ, "node_modules", "@fontsource", "geist-mono", "files")],
  ["/target/", path18.join(RAIZ, "target")],
  ["/", DIR_WEB]
];
function enviarArchivo(res, ruta) {
  if (!fs17.existsSync(ruta) || !fs17.statSync(ruta).isFile()) return false;
  res.writeHead(200, {
    "Content-Type": TIPOS[path18.extname(ruta).toLowerCase()] ?? "application/octet-stream",
    "Cache-Control": "no-cache"
  });
  fs17.createReadStream(ruta).pipe(res);
  return true;
}
function servirEstatico(res, pathname) {
  let decodificado;
  try {
    decodificado = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  for (const [prefijo, carpeta] of ESTATICOS) {
    if (!decodificado.startsWith(prefijo)) continue;
    const relativa = decodificado.slice(prefijo.length) || "index.html";
    const ruta = path18.resolve(carpeta, relativa);
    if (estaDentro(carpeta, ruta) && enviarArchivo(res, ruta)) return true;
  }
  return false;
}
function pedidoPropio(host, origen, puerto) {
  const propios = [`127.0.0.1:${puerto}`, `localhost:${puerto}`];
  if (!host || !propios.includes(host)) return false;
  return !origen || propios.some((propio) => origen === `http://${propio}`);
}
function crearEnrutador() {
  const enrutador = new Enrutador();
  enrutador.ruta("GET", "/api/salud", (_pedido, res) => responderJson(res, 200, { ok: true }));
  registrarRequerimientos(enrutador);
  registrarFeatures(enrutador);
  registrarEjecucion(enrutador);
  registrarEvidencias(enrutador);
  registrarAsistente(enrutador);
  registrarAutomatizacion(enrutador);
  registrarEnVivo(enrutador);
  registrarDocumentos(enrutador);
  registrarFormatos(enrutador);
  registrarAprender(enrutador);
  return enrutador;
}
function escuchar(servidor, puerto) {
  return new Promise((resolver, rechazar) => {
    const alFallar2 = (error) => {
      servidor.off("listening", alEscuchar);
      rechazar(error);
    };
    const alEscuchar = () => {
      servidor.off("error", alFallar2);
      const direccion = servidor.address();
      resolver(typeof direccion === "object" && direccion ? direccion.port : puerto);
    };
    servidor.once("error", alFallar2);
    servidor.once("listening", alEscuchar);
    servidor.listen(puerto, "127.0.0.1");
  });
}
async function iniciarServidor(puerto = PUERTO_PREDETERMINADO) {
  const enrutador = crearEnrutador();
  let puertoFinal = puerto;
  const servidor = (0, import_node_http.createServer)((req, res) => {
    if (!pedidoPropio(req.headers.host, req.headers.origin, puertoFinal)) {
      return responderJson(res, 403, { error: "Solo se aceptan pedidos del propio automatizador." });
    }
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    void enrutador.manejar(req, res, url).then((atendido) => {
      if (atendido) return;
      if (url.pathname.startsWith("/api/")) return responderJson(res, 404, { error: "No existe la ruta." });
      if (req.method === "GET" && servirEstatico(res, url.pathname)) return;
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("No encontrado");
    }).catch((error) => responderError(res, error));
  });
  for (let intento = 0; ; intento++) {
    try {
      puertoFinal = await escuchar(servidor, puerto === 0 ? 0 : puerto + intento);
      break;
    } catch (error) {
      if (error.code !== "EADDRINUSE" || intento >= 20) throw error;
    }
  }
  return {
    puerto: puertoFinal,
    cerrar: () => new Promise((resolver) => {
      servidor.closeAllConnections();
      servidor.close(() => resolver());
    })
  };
}
function abrirEnNavegador(url) {
  const comando = process.platform === "win32" ? "cmd" : process.platform === "darwin" ? "open" : "xdg-open";
  const argumentos = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  (0, import_node_child_process7.spawn)(comando, argumentos, { detached: true, stdio: "ignore", windowsHide: true }).unref();
}
if (require.main === module && process.argv.includes("--plantilla")) {
  const { copiados, omitidos, instalar } = copiarPlantilla(DIR_PLANTILLA, RAIZ);
  console.log(`Plantilla lista: ${copiados.length} archivos nuevos, ${omitidos.length} ya exist\xEDan (no se tocaron).`);
  console.log(instalar ? "Falta instalar: npm install" : "Las dependencias ya estaban en package.json.");
} else if (require.main === module) {
  const indicePuerto = process.argv.indexOf("--puerto");
  iniciarServidor(indicePuerto > 0 ? Number(process.argv[indicePuerto + 1]) : PUERTO_PREDETERMINADO).then(({ puerto, cerrar }) => {
    const url = `http://127.0.0.1:${puerto}/`;
    if (process.argv.includes("--oculto")) {
      avisos.once("reiniciar", () => void cerrar().then(() => {
        const registro = fs17.openSync(path18.join(path18.dirname(ARCHIVO_SERVIDOR), "servidor.log"), "a");
        const guion = process.argv[1];
        (0, import_node_child_process7.spawn)(process.execPath, [...guion.endsWith(".ts") ? ["--import", "tsx"] : [], guion, "--oculto", "--sin-abrir", "--puerto", String(puerto)], {
          cwd: RAIZ,
          detached: true,
          windowsHide: true,
          stdio: ["ignore", registro, registro]
        }).unref();
        process.exit(0);
      }));
      fs17.mkdirSync(path18.dirname(ARCHIVO_SERVIDOR), { recursive: true });
      fs17.writeFileSync(ARCHIVO_SERVIDOR, JSON.stringify({ puerto, pid: process.pid }));
      apagarSinPestanas(cerrar);
    }
    console.log(`Runly abierto en ${url}`);
    console.log(process.argv.includes("--oculto") ? "Se apaga solo un minuto despu\xE9s de cerrar sus pesta\xF1as." : "Cierra esta ventana (o Ctrl+C) para apagarlo.");
    const ruta = process.argv[process.argv.indexOf("--ruta") + 1] ?? "";
    if (!process.argv.includes("--sin-abrir")) abrirEnNavegador(process.argv.includes("--ruta") && /^#\/[\w/?=-]*$/.test(ruta) ? url + ruta : url);
  }).catch((error) => {
    console.error("No se pudo iniciar el automatizador:", error);
    process.exitCode = 1;
  });
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ARCHIVO_SERVIDOR,
  debeApagarse,
  iniciarServidor,
  pedidoPropio
});
