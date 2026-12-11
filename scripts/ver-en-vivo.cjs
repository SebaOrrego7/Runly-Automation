const Module = require('node:module');
const fs = require('node:fs');
const path = require('node:path');

const destino = process.env.RUNLY_VIVO;
const enganchados = new WeakSet();

function guardar(cuadro) {
  const temporal = `${destino}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(temporal, cuadro);
    fs.renameSync(temporal, destino);
  } catch {
    fs.rmSync(temporal, { force: true });
  }
}

async function mirar(contexto, pagina) {
  const sesion = await contexto.newCDPSession(pagina);
  sesion.on('Page.screencastFrame', ({ data, sessionId }) => {
    guardar(Buffer.from(data, 'base64'));
    sesion.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
  });
  await sesion.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1440 });
}

function seguir(contexto) {
  if (!contexto?.on || enganchados.has(contexto)) return contexto;
  enganchados.add(contexto);
  contexto.on('page', (pagina) => mirar(contexto, pagina).catch(() => undefined));
  for (const pagina of contexto.pages()) mirar(contexto, pagina).catch(() => undefined);
  return contexto;
}

function envolver(objeto, metodo, despues) {
  const original = objeto[metodo];
  if (typeof original !== 'function') return;
  objeto[metodo] = async function (...argumentos) {
    return despues(await original.apply(this, argumentos));
  };
}

function enNavegador(navegador) {
  if (!navegador || enganchados.has(navegador)) return navegador;
  enganchados.add(navegador);
  envolver(navegador, 'newContext', seguir);
  envolver(navegador, '_newContextForReuse', seguir);
  for (const contexto of navegador.contexts()) seguir(contexto);
  return navegador;
}

function enganchar(tipo) {
  const prototipo = Object.getPrototypeOf(tipo);
  if (enganchados.has(prototipo)) return;
  enganchados.add(prototipo);
  for (const metodo of ['launch', 'connect', 'connectOverCDP']) envolver(prototipo, metodo, enNavegador);
  envolver(prototipo, 'launchPersistentContext', seguir);
}

if (destino) {
  const cargar = Module._load;
  Module._load = function (...argumentos) {
    const exportado = cargar.apply(this, argumentos);
    if (/playwright/i.test(String(argumentos[0])) || /playwright/i.test(String(argumentos[1]?.filename))) {
      try {
        if (typeof exportado?.chromium?.launch === 'function') enganchar(exportado.chromium);
      } catch {
        return exportado;
      }
    }
    return exportado;
  };
}
