const fs = require('fs');
const path = require('path');
const readline = require('readline');

const argumento = (nombre) => {
  const donde = process.argv.indexOf(nombre);
  return donde > 0 ? process.argv[donde + 1] : undefined;
};
const MAXIMO = 3500;
const ACCIONES = ['ir', 'escribir', 'clic', 'doble', 'pasar', 'elegir', 'marcar', 'desmarcar', 'tecla', 'subir', 'esperar', 'ver', 'captura', 'volver', 'cerrar', 'copiar'];
const PROHIBIDOS = /(^|\/)(\.|node_modules(\/|$)|package(-lock)?\.json$|npm-shrinkwrap\.json$|runly\.json$|[^/]*\.local\.properties$)/i;

const real = (ruta) => (fs.existsSync(ruta) ? fs.realpathSync.native(ruta) : path.join(real(path.dirname(ruta)), path.basename(ruta)));

const dentroDelProyecto = (ruta) => {
  const pedida = path.relative(process.cwd(), path.resolve(String(ruta ?? '')));
  if (pedida.split(path.sep).some((parte) => parte !== '..' && /[. ]$|[~:]/.test(parte))) throw new Error('Nombre de archivo no permitido.');
  const relativa = path.relative(real(process.cwd()), real(path.resolve(String(ruta ?? ''))));
  if (!relativa || relativa.startsWith('..') || path.isAbsolute(relativa)) throw new Error('Solo archivos del proyecto.');
  return relativa.split(path.sep).join('/');
};

function copiar({ valor, en }) {
  const origen = dentroDelProyecto(valor);
  const destino = dentroDelProyecto(en);
  if (PROHIBIDOS.test(origen) || !/^planillas\/[^/]+\/documentos\//.test(origen)) throw new Error('Solo se copian archivos de planillas/<requerimiento>/documentos/.');
  if (PROHIBIDOS.test(destino)) throw new Error('No se puede escribir en esa ruta.');
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.copyFileSync(origen, destino, fs.constants.COPYFILE_EXCL);
  return `copiado a ${destino}`;
}

const secretos = new Map();
const archivo = argumento('--secrets');
if (archivo && fs.existsSync(archivo)) {
  for (const linea of fs.readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const par = /^([^=]+)=(['"]?)(.*)\2$/.exec(linea);
    if (par && par[3]) secretos.set(par[1], par[3]);
  }
}
const oculto = (texto) => [...secretos].reduce((limpio, [nombre, valor]) => limpio.split(valor).join(`<secret>${nombre}</secret>`), texto);

let pagina = null;
async function paginaActual() {
  if (!pagina) {
    const buscarModulo = (nombre) => {
      try {
        return require.resolve(nombre, { paths: [process.cwd(), __dirname] });
      } catch {
        return null;
      }
    };
    const { chromium } = require(buscarModulo('playwright') ?? buscarModulo('@playwright/test') ?? 'playwright');
    const punto = argumento('--cdp-endpoint');
    const navegador = punto ? await chromium.connectOverCDP(punto) : await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' })).catch(() => chromium.launch());
    const contexto = navegador.contexts()[0] ?? await navegador.newContext();
    pagina = contexto.pages().at(-1) ?? await contexto.newPage();
  }
  return pagina.context().pages().at(-1) ?? pagina;
}

const comillas = (texto) => `'${String(texto).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

async function prefijoDeMarco(marco) {
  let prefijo = '';
  for (let actual = marco; actual.parentFrame(); actual = actual.parentFrame()) {
    const selector = await (await actual.frameElement()).evaluate((elemento) => {
      if (elemento.id) return `#${elemento.id}`;
      for (const atributo of ['name', 'title', 'data-testid', 'src']) {
        const valor = elemento.getAttribute(atributo);
        if (valor) return `iframe[${atributo}="${valor}"]`;
      }
      return 'iframe';
    });
    prefijo = `frameLocator(${comillas(selector)}).${prefijo}`;
  }
  return prefijo;
}

async function buscar(actual, { en, fila }, roles) {
  const css = en.startsWith('css=') ? en.slice(4) : /^[#.[]/.test(en) ? en : null;
  for (const marco of actual.frames()) {
    const base = fila ? marco.locator('tr, li, [role=row], [role=listitem], article').filter({ hasText: fila }).last() : marco;
    const antes = fila ? `locator('tr, li, [role=row], [role=listitem], article').filter({ hasText: ${comillas(fila)} }).` : '';
    const opciones = [
      ...(css ? [[base.locator(css), `locator(${comillas(css)})`]] : []),
      ...roles.map((rol) => [base.getByRole(rol, { name: en, exact: true }), `getByRole('${rol}', { name: ${comillas(en)}, exact: true })`]),
      [base.getByLabel(en, { exact: true }), `getByLabel(${comillas(en)}, { exact: true })`],
      [base.getByPlaceholder(en), `getByPlaceholder(${comillas(en)})`],
      ...roles.map((rol) => [base.getByRole(rol, { name: en }), `getByRole('${rol}', { name: ${comillas(en)} })`]),
      [base.getByLabel(en), `getByLabel(${comillas(en)})`],
      [base.getByText(en), `getByText(${comillas(en)})`],
    ];
    for (const [localizador, codigo] of opciones) {
      const cuantos = await localizador.count().catch(() => 0);
      if (cuantos) return { elemento: localizador.first(), codigo: `${await prefijoDeMarco(marco)}${antes}${codigo}${cuantos > 1 ? '.first()' : ''}` };
    }
  }
  return null;
}

async function esperarElemento(actual, paso, roles) {
  const limite = Date.now() + 8000;
  for (;;) {
    const hallado = await buscar(actual, paso, roles);
    if (hallado) return hallado;
    if (Date.now() > limite) throw new Error(`No encontré "${paso.en}"${paso.fila ? ` en la fila "${paso.fila}"` : ''}.`);
    await actual.waitForTimeout(250);
  }
}

function sinNombre() {
  const vacio = (elemento) => !(elemento.innerText || '').trim() && !elemento.getAttribute('aria-label') && !elemento.getAttribute('title')
    && !elemento.getAttribute('placeholder') && !(elemento.labels && elemento.labels.length) && !['submit', 'button', 'hidden'].includes(elemento.getAttribute('type'))
    && !elemento.querySelector('img[alt]:not([alt=""])');
  return [...document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [onclick]')].filter(vacio).slice(0, 8).map((elemento) => {
    if (elemento.id) return `#${elemento.id}`;
    for (const atributo of ['data-testid', 'name', 'class']) {
      const valor = elemento.getAttribute(atributo);
      if (valor) return `${elemento.tagName.toLowerCase()}[${atributo}="${valor}"]`;
    }
    return elemento.tagName.toLowerCase();
  });
}

const vista = async (actual) => {
  const partes = [];
  const ocultos = [];
  for (const marco of actual.frames()) {
    const arbol = await marco.locator('body').ariaSnapshot({ timeout: 5000 }).catch(() => '');
    if (arbol) partes.push(marco.parentFrame() ? `En ${(await prefijoDeMarco(marco)).slice(0, -1)}:\n${arbol}` : arbol);
    ocultos.push(...await marco.evaluate(sinNombre).catch(() => []));
  }
  const texto = partes.join('\n');
  return `Pantalla ${actual.url()}\n${texto.length > MAXIMO ? `${texto.slice(0, MAXIMO)}\n…` : texto}${ocultos.length ? `\nSin nombre: ${ocultos.join(', ')}` : ''}`;
};

async function terminarDeCargar(actual) {
  const cargando = () => actual.locator('body').innerText({ timeout: 2000 }).then((texto) => /\b(cargando|procesando|guardando|enviando|generando)\b/i.test(texto)).catch(() => false);
  if (!await cargando()) return false;
  const limite = Date.now() + 10000;
  while (Date.now() < limite && await cargando()) await actual.waitForTimeout(300);
  return !await cargando();
}

async function recorrer(pasos) {
  const lineas = [];
  const imagenes = [];
  let fallo = false;
  for (const [indice, paso] of pasos.entries()) {
    if (paso.accion === 'copiar') {
      try {
        lineas.push(`${indice + 1}. ${copiar(paso)}`);
      } catch (error) {
        lineas.push(`${indice + 1}. FALLÓ copiar: ${error.code === 'EEXIST' ? 'el destino ya existe' : error.message.split('\n')[0]}`);
      }
      continue;
    }
    const actual = await paginaActual();
    const valor = secretos.get(paso.valor) ?? paso.valor ?? '';
    let mensaje = '';
    const alDialogo = (dialogo) => {
      const aceptar = paso.confirmar === 'aceptar';
      mensaje += ` · ventana nativa "${dialogo.message()}" ${aceptar ? 'aceptada' : 'cancelada'} (no tiene botones en la página; en la prueba: page.once('dialog', (d) => d.${aceptar ? 'accept' : 'dismiss'}()) antes del clic)`;
      void (paso.confirmar === 'aceptar' ? dialogo.accept() : dialogo.dismiss()).catch(() => undefined);
    };
    const alDescargar = (descarga) => {
      mensaje += ` · descargó ${descarga.suggestedFilename()}`;
    };
    const pestanas = actual.context().pages().length;
    actual.on('dialog', alDialogo);
    actual.on('download', alDescargar);
    try {
      let codigo = '';
      if (paso.accion === 'ir') {
        if (!/^https?:\/\//i.test(valor)) throw new Error('Solo direcciones http o https.');
        await actual.goto(valor, { waitUntil: 'domcontentloaded', timeout: 20000 });
      } else if (paso.accion === 'ver') {
        lineas.push(await vista(actual));
        continue;
      } else if (paso.accion === 'captura') {
        imagenes.push({ type: 'image', mimeType: 'image/jpeg', data: (await actual.screenshot({ type: 'jpeg', quality: 50 })).toString('base64') });
        continue;
      } else if (paso.accion === 'esperar') {
        await actual.getByText(valor).first().waitFor({ timeout: 15000 });
        codigo = `getByText(${comillas(valor)})`;
      } else if (paso.accion === 'tecla') {
        await actual.keyboard.press(valor);
      } else if (paso.accion === 'volver') {
        await actual.goBack({ timeout: 15000 });
      } else if (paso.accion === 'cerrar') {
        if (pestanas < 2) throw new Error('Solo queda una pestaña.');
        await actual.close();
      } else {
        const pulsables = ['button', 'link', 'menuitem', 'tab', 'option', 'checkbox', 'radio'];
        const marcables = ['checkbox', 'radio', 'switch'];
        const roles = { escribir: ['textbox', 'spinbutton', 'searchbox', 'combobox'], elegir: ['combobox', 'listbox'], marcar: marcables, desmarcar: marcables, subir: ['button'], clic: pulsables, doble: pulsables, pasar: pulsables }[paso.accion];
        if (!roles) throw new Error(`Acción desconocida: ${paso.accion}`);
        const hallado = await esperarElemento(actual, paso, roles);
        codigo = hallado.codigo;
        if (paso.accion === 'escribir') await hallado.elemento.fill(valor, { timeout: 8000 });
        else if (paso.accion === 'elegir') await hallado.elemento.selectOption({ label: valor }, { timeout: 8000 });
        else if (paso.accion === 'marcar') await hallado.elemento.check({ timeout: 8000 });
        else if (paso.accion === 'desmarcar') await hallado.elemento.uncheck({ timeout: 8000 });
        else if (paso.accion === 'doble') await hallado.elemento.dblclick({ timeout: 8000 });
        else if (paso.accion === 'pasar') await hallado.elemento.hover({ timeout: 8000 });
        else if (paso.accion === 'subir') {
          const ruta = dentroDelProyecto(valor);
          if (PROHIBIDOS.test(ruta)) throw new Error('Ese archivo no se puede subir.');
          if (await hallado.elemento.evaluate((elemento) => elemento.type === 'file')) await hallado.elemento.setInputFiles(ruta);
          else {
            const [selector] = await Promise.all([actual.waitForEvent('filechooser', { timeout: 8000 }), hallado.elemento.click()]);
            await selector.setFiles(ruta);
          }
        } else await hallado.elemento.click({ timeout: 8000 });
      }
      await actual.waitForLoadState('domcontentloaded').catch(() => undefined);
      await (await paginaActual()).waitForTimeout(250);
      const nueva = await paginaActual();
      if (paso.accion !== 'cerrar' && nueva.context().pages().length > pestanas) {
        await nueva.waitForLoadState('domcontentloaded').catch(() => undefined);
        mensaje += ` · se abrió otra pestaña ${nueva.url()}`;
      }
      lineas.push(`${indice + 1}. ${paso.accion} ${paso.en ?? paso.valor ?? ''}${codigo ? ` → ${codigo}` : ''}${mensaje}`);
    } catch (error) {
      lineas.push(`${indice + 1}. FALLÓ ${paso.accion} ${paso.en ?? paso.valor ?? ''}: ${String(error.message).split('\n')[0]}. Los pasos siguientes no se hicieron.`);
      fallo = true;
      break;
    } finally {
      actual.off('dialog', alDialogo);
      actual.off('download', alDescargar);
    }
  }
  if (fallo || !['ver', 'copiar'].includes(pasos.at(-1)?.accion)) {
    const final = await paginaActual();
    if (await terminarDeCargar(final)) lineas.push('La pantalla estaba cargando y esperé a que terminara: en la prueba espera el resultado.');
    lineas.push(await vista(final).catch(() => 'No pude leer la pantalla.'));
  }
  return [{ type: 'text', text: oculto(lineas.join('\n')) }, ...imagenes];
}

const HERRAMIENTA = {
  name: 'recorrer',
  description: 'Hace en el sistema varios pasos seguidos y devuelve el localizador Playwright de cada elemento y la pantalla final. Manda en una sola llamada todos los pasos que puedas, de uno o varios casos; agrega {accion:"ver"} donde necesites mirar. en = nombre visible, etiqueta o selector CSS. Para una clave configurada, pon su NOMBRE como valor.',
  inputSchema: {
    type: 'object',
    properties: {
      pasos: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            accion: { type: 'string', enum: ACCIONES },
            en: { type: 'string' },
            valor: { type: 'string', description: 'ir: dirección · escribir/elegir: texto · tecla: Enter · esperar: texto a esperar · subir: archivo del proyecto · copiar: valor = archivo de documentos, en = destino · pasar = mouse encima · volver = atrás · cerrar = cierra la pestaña' },
            fila: { type: 'string', description: 'texto de la fila donde está el elemento' },
            confirmar: { type: 'string', enum: ['aceptar', 'cancelar'], description: 'si el paso abre una ventana de confirmación' },
          },
          required: ['accion'],
        },
      },
    },
    required: ['pasos'],
  },
};

let cola = Promise.resolve();
const responder = (id, cuerpo) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...cuerpo })}\n`);
readline.createInterface({ input: process.stdin }).on('line', (linea) => {
  let pedido;
  try {
    pedido = JSON.parse(linea);
  } catch {
    return;
  }
  const { id, method, params } = pedido;
  if (id === undefined) return;
  if (method === 'initialize') responder(id, { result: { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'runly', version: '1' } } });
  else if (method === 'tools/list') responder(id, { result: { tools: [HERRAMIENTA] } });
  else if (method === 'tools/call') {
    cola = cola.then(() => recorrer(params.arguments?.pasos ?? []))
      .then((content) => responder(id, { result: { content } }))
      .catch((error) => responder(id, { result: { content: [{ type: 'text', text: oculto(String(error.message)) }], isError: true } }));
  } else if (method === 'ping') responder(id, { result: {} });
  else responder(id, { error: { code: -32601, message: 'No disponible' } });
}).on('close', () => process.exit(0));
