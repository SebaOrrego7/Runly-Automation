import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import * as readline from 'node:readline';
import { test } from 'node:test';
import { PAGINA_DE_CONTROLES } from './paginaDeControles';

test('recorre varios pasos en una llamada, da los localizadores, acepta la confirmación y no muestra las claves', async () => {
  const servidor = http.createServer((_pedido, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<label>Clave <input id="c"></label><table><tr><td>Mouse</td><td><button onclick="if(confirm(\'¿Borrar?\'))document.body.append(\'Borrado \'+c.value)">Eliminar</button></td></tr></table>');
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'explorar-'));
  const secretos = path.join(carpeta, '.env');
  fs.writeFileSync(secretos, "qa.clave='Secreta.123'\n");
  const proceso = spawn(process.execPath, [path.resolve('scripts', 'explorar-mcp.cjs'), '--secrets', secretos]);
  const respuestas = readline.createInterface({ input: proceso.stdout });
  const pedir = (id: number, method: string, params: object) => new Promise<any>((listo) => {
    respuestas.once('line', (linea) => listo(JSON.parse(linea).result));
    proceso.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
  try {
    assert.equal((await pedir(1, 'tools/list', {})).tools[0].name, 'recorrer');
    const { content } = await pedir(2, 'tools/call', { name: 'recorrer', arguments: { pasos: [
      { accion: 'ir', valor: `http://127.0.0.1:${(servidor.address() as { port: number }).port}/` },
      { accion: 'escribir', en: 'Clave', valor: 'qa.clave' },
      { accion: 'clic', en: 'Eliminar', fila: 'Mouse', confirmar: 'aceptar' },
    ] } });
    const texto = content[0].text as string;
    assert.match(texto, /getByLabel\('Clave', \{ exact: true \}\)|getByRole\('textbox', \{ name: 'Clave'/);
    assert.match(texto, /ventana nativa "¿Borrar\?" aceptada/);
    assert.match(texto, /Borrado <secret>qa\.clave<\/secret>/);
    assert.doesNotMatch(texto, /Secreta\.123/);
    for (const [numero, valor] of ['<secret>qa.clave</secret>', "get('qa.clave')", 'QA_CLAVE'].entries()) {
      const otra = await pedir(10 + numero, 'tools/call', { name: 'recorrer', arguments: { pasos: [{ accion: 'escribir', en: 'Clave', valor }, { accion: 'clic', en: 'Eliminar', fila: 'Mouse', confirmar: 'aceptar' }] } });
      assert.match(otra.content[0].text, /Borrado <secret>qa\.clave<\/secret>/);
      assert.doesNotMatch(otra.content[0].text, /Borrado (<secret>|get\(|QA_)(?!qa\.clave<)/);
    }
    const sinValor = await pedir(20, 'tools/call', { name: 'recorrer', arguments: { pasos: [{ accion: 'escribir', en: 'Clave', valor: 'rol.clave' }] } });
    assert.match(sinValor.content[0].text, /FALLÓ.*"rol\.clave" no tiene valor configurado\. Con valor: qa\.clave/);
    const rechazado = await pedir(3, 'tools/call', { name: 'recorrer', arguments: { pasos: [{ accion: 'ir', valor: 'file:///C:/' }] } });
    assert.match(rechazado.content[0].text, /Solo direcciones http/);
  } finally {
    proceso.stdin.end();
    servidor.close();
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
});

test('copia documentos al proyecto sin salir de él ni sobrescribir', async () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'copiar-'));
  fs.mkdirSync(path.join(carpeta, 'planillas', 'R1', 'documentos'), { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'planillas', 'R1', 'documentos', 'carga.csv'), 'a');
  fs.writeFileSync(path.join(carpeta, '.env.local'), 'CLAVE=x');
  const proceso = spawn(process.execPath, [path.resolve('scripts', 'explorar-mcp.cjs')], { cwd: carpeta });
  const respuestas = readline.createInterface({ input: proceso.stdout });
  const copiar = (valor: string, en: string) => new Promise<string>((listo) => {
    respuestas.once('line', (linea) => listo(JSON.parse(linea).result.content[0].text));
    proceso.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'recorrer', arguments: { pasos: [{ accion: 'copiar', valor, en }] } } })}\n`);
  });
  const origen = 'planillas/R1/documentos/carga.csv';
  try {
    assert.match(await copiar(origen, 'src/resources/archivos/R1/carga.csv'), /copiado a/);
    assert.equal(fs.readFileSync(path.join(carpeta, 'src', 'resources', 'archivos', 'R1', 'carga.csv'), 'utf8'), 'a');
    assert.match(await copiar(origen, 'src/resources/archivos/R1/carga.csv'), /ya existe/);
    assert.match(await copiar('.env.local', 'src/robado.txt'), /FALLÓ/);
    assert.match(await copiar(origen, '../fuera.csv'), /FALLÓ/);
    assert.match(await copiar(origen, '.claude/settings.json'), /FALLÓ/);
    assert.match(await copiar(origen, 'package.json'), /FALLÓ/);
    assert.match(await copiar(origen, 'runly.json.'), /FALLÓ/);
    assert.match(await copiar(origen, 'config.local.properties '), /FALLÓ/);
    assert.match(await copiar(origen, 'src/a.csv:oculto'), /FALLÓ/);
    fs.mkdirSync(path.join(carpeta, 'fuera'));
    fs.writeFileSync(path.join(carpeta, 'fuera', 'config.local.properties'), 'clave=x');
    fs.symlinkSync(path.join(carpeta, 'fuera'), path.join(carpeta, 'planillas', 'R1', 'documentos', 'enlace'), 'junction');
    assert.match(await copiar('planillas/R1/documentos/enlace/config.local.properties', 'src/robado.txt'), /FALLÓ/);
  } finally {
    proceso.stdin.end();
    await new Promise((listo) => proceso.once('exit', listo));
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
});

test('resuelve iframes, pestañas nuevas, descargas, menús al pasar y elementos sin nombre', async () => {
  const paginas: Record<string, string> = {
    '/': '<iframe id="pago" srcdoc="<button onclick=\'this.textContent=1\'>Pagar</button>"></iframe><a href="/otra" target="_blank">Condiciones</a><a href="/archivo" download="reporte.csv">Descargar</a><div onmouseover="menu.hidden=false">Menú</div><a id="menu" hidden href="#">Ajustes</a><button id="cerrar-aviso"></button><input type="file" id="adjunto">',
    '/otra': '<h1>Condiciones del servicio</h1>',
    '/archivo': 'a,b',
  };
  const servidor = http.createServer((pedido, res) => {
    res.writeHead(200, { 'Content-Type': pedido.url === '/archivo' ? 'text/csv' : 'text/html; charset=utf-8' });
    res.end(paginas[pedido.url ?? '/'] ?? '');
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const proceso = spawn(process.execPath, [path.resolve('scripts', 'explorar-mcp.cjs')]);
  const respuestas = readline.createInterface({ input: proceso.stdout });
  const pedir = (pasos: object[]) => new Promise<string>((listo) => {
    respuestas.once('line', (linea) => listo(JSON.parse(linea).result.content[0].text));
    proceso.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'recorrer', arguments: { pasos } } })}\n`);
  });
  try {
    const inicio = await pedir([{ accion: 'ir', valor: `http://127.0.0.1:${(servidor.address() as { port: number }).port}/` }]);
    assert.match(inicio, /Sin nombre: .*#cerrar-aviso/);
    const texto = await pedir([
      { accion: 'clic', en: 'Pagar' },
      { accion: 'pasar', en: 'Menú' },
      { accion: 'clic', en: 'Ajustes' },
      { accion: 'clic', en: 'Descargar' },
      { accion: 'subir', en: '#adjunto', valor: 'README.md' },
      { accion: 'clic', en: 'Condiciones' },
      { accion: 'ver' },
      { accion: 'cerrar' },
    ]);
    assert.doesNotMatch(texto, /FALLÓ/);
    assert.match(texto, /frameLocator\('#pago'\)\.getByRole\('button', \{ name: 'Pagar'/);
    assert.match(texto, /descargó reporte\.csv/);
    assert.match(texto, /se abrió otra pestaña/);
    assert.match(texto, /Condiciones del servicio/);
  } finally {
    proceso.stdin.end();
    servidor.close();
  }
});

test('espera a que termine de cargar antes de mostrar la pantalla y explica las ventanas nativas', async () => {
  const servidor = http.createServer((_pedido, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<button onclick="if(confirm(\'¿Seguro?\')){e.textContent=\'Procesando pago…\';setTimeout(()=>e.textContent=\'Pedido listo\',2000)}">Pagar</button><p id="e"></p>');
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const proceso = spawn(process.execPath, [path.resolve('scripts', 'explorar-mcp.cjs')]);
  const respuestas = readline.createInterface({ input: proceso.stdout });
  try {
    const texto = await new Promise<string>((listo) => {
      respuestas.once('line', (linea) => listo(JSON.parse(linea).result.content[0].text));
      const pasos = [{ accion: 'ir', valor: `http://127.0.0.1:${(servidor.address() as { port: number }).port}/` }, { accion: 'clic', en: 'Pagar', confirmar: 'aceptar' }];
      proceso.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'recorrer', arguments: { pasos } } })}\n`);
    });
    assert.match(texto, /ventana nativa "¿Seguro\?" aceptada.*page\.once\('dialog'/);
    assert.match(texto, /Pedido listo/);
    assert.match(texto, /esperé a que terminara/);
  } finally {
    proceso.stdin.end();
    servidor.close();
  }
});

test('usa los campos que solo tienen un texto al lado, espera las listas dependientes y dice las opciones que hay', async () => {
  const servidor = http.createServer((_pedido, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(PAGINA_DE_CONTROLES);
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const proceso = spawn(process.execPath, [path.resolve('scripts', 'explorar-mcp.cjs')]);
  const respuestas = readline.createInterface({ input: proceso.stdout });
  const recorrer = (pasos: object[]) => new Promise<string>((listo) => {
    respuestas.once('line', (linea) => listo(JSON.parse(linea).result.content[0].text));
    proceso.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'recorrer', arguments: { pasos } } })}\n`);
  });
  try {
    const pantalla = await recorrer([{ accion: 'ir', valor: `http://127.0.0.1:${(servidor.address() as { port: number }).port}/` }]);
    assert.match(pantalla, /Sin nombre:.*"Mes:"/);
    const hecho = await recorrer([
      { accion: 'elegir', en: 'Mes', valor: 'febrero' },
      { accion: 'elegir', en: 'Tipo de Sala:', valor: 'Grande' },
      { accion: 'elegir', en: 'Región', valor: 'Sur Austral' },
      { accion: 'elegir', en: 'Perfil', valor: 'Administrador' },
      { accion: 'ver' },
    ]);
    assert.doesNotMatch(hecho, /FALLÓ/);
    assert.match(hecho, /elegir Mes → getByText\(.*Mes.*\)\.locator\('\.\.'\)\.locator\('select'\)/);
    assert.match(hecho, /option "Febrero" \[selected\]/);
    assert.match(hecho, /option "Grande" \[selected\]/);
    assert.match(hecho, /option "Sur Austral" \[selected\]/);
    assert.match(hecho, /Administrador/);
    assert.match(await recorrer([{ accion: 'elegir', en: 'de Sala', valor: 'Grande' }]), /elegir de Sala → getByText\('Tipo de Sala:'/);
    assert.match(await recorrer([{ accion: 'elegir', en: 'Mes', valor: 'Brumario' }]), /FALLÓ.*Opciones: ---, Enero, Febrero/);
  } finally {
    proceso.stdin.end();
    servidor.close();
  }
});
