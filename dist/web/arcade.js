import { crearTablero, destapar, ganado } from './tablero.js';

const BUG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4l2 3M16 4l-2 3M4 9l4 2M20 9l-4 2M3 15h5M21 15h-5M5 21l4-3M19 21l-4-3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="12" cy="14" rx="5" ry="7" fill="currentColor"/><circle cx="12" cy="8" r="3" fill="currentColor"/></svg>';
const SANO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7 12l3.5 3.5L17 9" stroke="#0d1b12" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const leerRecord = (clave) => Number(localStorage.getItem(clave)) || 0;

function cazaBugs(zona) {
  zona.innerHTML = `<div class="marcador-juego"><span>Puntos <b data-puntos>0</b></span><span>Racha <b data-racha>x1</b></span><span>Vidas <b data-vidas>♥♥♥</b></span><span>Tiempo <b data-tiempo>30</b></span><span>Récord <b data-record>${leerRecord('runly-record-caza')}</b></span></div>
    <div class="campo-caza"><div class="portada-juego"><p>Aplasta los bugs antes de que escapen. No toques los ✔ verdes y no falles el tiro.</p><button type="button" class="boton boton-primario" data-empezar>Empezar</button></div></div>`;
  const campo = zona.querySelector('.campo-caza');
  const portada = zona.querySelector('.portada-juego');
  const poner = (dato, valor) => { zona.querySelector(`[data-${dato}]`).textContent = valor; };
  let cosas = [];
  let cuadro = 0;
  let puntos = 0;
  let racha = 0;
  let vidas = 3;
  let inicio = 0;
  let antes = 0;
  let proximo = 0;
  let jugando = false;

  const multiplicador = () => 1 + Math.min(4, Math.floor(racha / 4));
  const pintar = () => {
    poner('puntos', puntos);
    poner('racha', `x${multiplicador()}`);
    poner('vidas', '♥'.repeat(Math.max(0, vidas)) || '—');
  };

  function soltar(t) {
    const avance = (t - inicio) / 30000;
    const azar = Math.random();
    const clase = azar < 0.22 ? 'sano' : azar > 0.93 ? 'oro' : 'bug';
    const tamano = clase === 'oro' ? 24 : 40 - avance * 16;
    const velocidad = (90 + avance * 190) * (clase === 'oro' ? 1.7 : 1);
    const angulo = Math.random() * Math.PI * 2;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = `cosa-caza cosa-${clase}`;
    boton.setAttribute('aria-label', clase === 'sano' ? 'Caso sano, no tocar' : 'Bug');
    boton.innerHTML = clase === 'sano' ? SANO : BUG;
    boton.style.inlineSize = boton.style.blockSize = `${tamano}px`;
    campo.append(boton);
    cosas.push({ boton, clase, tamano, x: Math.random() * (campo.clientWidth - tamano), y: Math.random() * (campo.clientHeight - tamano), vx: Math.cos(angulo) * velocidad, vy: Math.sin(angulo) * velocidad, muere: t + 2600 - avance * 1200 });
  }

  function quitar(cosa) {
    cosa.boton.remove();
    cosas = cosas.filter((otra) => otra !== cosa);
  }

  function terminar() {
    jugando = false;
    cancelAnimationFrame(cuadro);
    cosas.forEach((cosa) => cosa.boton.remove());
    cosas = [];
    const nuevo = puntos > leerRecord('runly-record-caza');
    if (nuevo) localStorage.setItem('runly-record-caza', String(puntos));
    poner('record', leerRecord('runly-record-caza'));
    portada.querySelector('p').textContent = `${vidas > 0 ? '¡Tiempo!' : 'Se escaparon.'} Hiciste ${puntos} puntos.${nuevo ? ' ¡Nuevo récord!' : ''}`;
    portada.querySelector('button').textContent = 'Otra vez';
    portada.hidden = false;
  }

  function mover(t) {
    const paso = Math.min(0.05, (t - antes) / 1000);
    antes = t;
    const queda = Math.max(0, 30 - Math.floor((t - inicio) / 1000));
    poner('tiempo', queda);
    if (t > proximo) {
      soltar(t);
      proximo = t + 780 - ((t - inicio) / 30000) * 440;
    }
    for (const cosa of [...cosas]) {
      cosa.x += cosa.vx * paso;
      cosa.y += cosa.vy * paso;
      if (cosa.x < 0 || cosa.x > campo.clientWidth - cosa.tamano) cosa.vx = -cosa.vx;
      if (cosa.y < 0 || cosa.y > campo.clientHeight - cosa.tamano) cosa.vy = -cosa.vy;
      cosa.boton.style.translate = `${cosa.x}px ${cosa.y}px`;
      if (t < cosa.muere) continue;
      if (cosa.clase === 'bug') {
        vidas -= 1;
        racha = 0;
        pintar();
      }
      quitar(cosa);
    }
    if (!queda || vidas <= 0) return terminar();
    cuadro = requestAnimationFrame(mover);
  }

  zona.querySelector('[data-empezar]').addEventListener('click', () => {
    puntos = 0;
    racha = 0;
    vidas = 3;
    portada.hidden = true;
    jugando = true;
    inicio = antes = performance.now();
    proximo = 0;
    pintar();
    cuadro = requestAnimationFrame(mover);
  });
  campo.addEventListener('pointerdown', (evento) => {
    if (!jugando) return;
    const cosa = cosas.find((item) => item.boton === evento.target.closest('.cosa-caza'));
    if (!cosa) {
      puntos = Math.max(0, puntos - 1);
      racha = 0;
    } else {
      if (cosa.clase === 'sano') {
        puntos = Math.max(0, puntos - 5);
        racha = 0;
      } else {
        racha += 1;
        puntos += (cosa.clase === 'oro' ? 5 : 1) * multiplicador();
      }
      quitar(cosa);
    }
    pintar();
  });
  return () => cancelAnimationFrame(cuadro);
}

function buscaBugs(zona) {
  const ANCHO = 9;
  const BUGS = 12;
  zona.innerHTML = `<div class="marcador-juego"><span>Bugs <b data-bugs></b></span><span>Tiempo <b data-tiempo></b></span><span>Mejor <b data-record></b></span>
      <button type="button" class="boton" data-marcar aria-pressed="false">⚑ Marcar</button><button type="button" class="boton" data-nuevo>Nuevo</button></div>
    <div class="campo-busca" role="grid" aria-label="Tablero"></div>
    <p class="texto-suave" data-aviso></p>`;
  const campo = zona.querySelector('.campo-busca');
  const poner = (dato, valor) => { zona.querySelector(`[data-${dato}]`).textContent = valor; };
  let tablero = null;
  let marcas = new Set();
  let segundos = 0;
  let reloj = 0;
  let fin = false;
  let marcando = false;

  const record = () => (leerRecord('runly-record-busca') ? `${leerRecord('runly-record-busca')} s` : '—');

  function pintar() {
    campo.innerHTML = Array.from({ length: ANCHO * ANCHO }, (_, indice) => {
      const celda = tablero?.celdas[indice];
      const bug = fin && celda?.bug;
      const contenido = bug ? BUG : celda?.abierta ? celda.cerca || '' : marcas.has(indice) ? '⚑' : '';
      return `<button type="button" data-celda="${indice}" class="${bug ? 'con-bug' : celda?.abierta ? `abierta cerca-${celda.cerca}` : ''}" aria-label="Casilla ${indice + 1}">${contenido}</button>`;
    }).join('');
    poner('bugs', BUGS - marcas.size);
    poner('tiempo', `${segundos} s`);
    poner('record', record());
  }

  function reiniciar() {
    clearInterval(reloj);
    tablero = null;
    marcas = new Set();
    segundos = 0;
    fin = false;
    poner('aviso', 'Los números dicen cuántos bugs hay alrededor. Clic derecho o "Marcar" para señalar uno.');
    pintar();
  }

  function alternar(indice) {
    if (fin || tablero?.celdas[indice].abierta) return;
    if (!marcas.delete(indice)) marcas.add(indice);
    pintar();
  }

  function abrir(indice) {
    if (fin || marcas.has(indice)) return;
    if (!tablero) {
      tablero = crearTablero(ANCHO, ANCHO, BUGS, indice);
      reloj = setInterval(() => poner('tiempo', `${++segundos} s`), 1000);
    }
    const resultado = destapar(tablero, indice);
    tablero.celdas.forEach((celda, otra) => celda.abierta && marcas.delete(otra));
    if (resultado === 'bug' || ganado(tablero)) {
      fin = true;
      clearInterval(reloj);
      if (resultado !== 'bug' && (!leerRecord('runly-record-busca') || segundos < leerRecord('runly-record-busca'))) localStorage.setItem('runly-record-busca', String(Math.max(1, segundos)));
      poner('aviso', resultado === 'bug' ? 'Pisaste un bug. Prueba otra vez.' : `¡Plan limpio en ${segundos} s!`);
    }
    pintar();
  }

  campo.addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-celda]');
    if (!boton) return;
    const indice = Number(boton.dataset.celda);
    if (marcando) alternar(indice);
    else abrir(indice);
  });
  campo.addEventListener('contextmenu', (evento) => {
    evento.preventDefault();
    const boton = evento.target.closest('[data-celda]');
    if (boton) alternar(Number(boton.dataset.celda));
  });
  zona.querySelector('[data-nuevo]').addEventListener('click', reiniciar);
  zona.querySelector('[data-marcar]').addEventListener('click', (evento) => {
    marcando = !marcando;
    evento.currentTarget.setAttribute('aria-pressed', String(marcando));
  });
  reiniciar();
  return () => clearInterval(reloj);
}

const JUEGOS = [['caza', 'Caza bugs', cazaBugs], ['busca', 'Buscabugs', buscaBugs]];

export function abrirArcade(raiz) {
  const dialogo = document.createElement('dialog');
  dialogo.className = 'arcade';
  dialogo.setAttribute('aria-label', 'Juegos');
  dialogo.innerHTML = `<header><div class="elegir-juego" role="tablist">${JUEGOS.map(([id, nombre]) => `<button type="button" role="tab" data-elegir-juego="${id}">${nombre}</button>`).join('')}</div><button type="button" class="boton-icono" data-salir aria-label="Cerrar">×</button></header>
    <p class="llamado-juego" role="status" hidden></p>
    <div class="zona-juego"></div>`;
  raiz.append(dialogo);
  let parar = () => {};
  const jugar = (id) => {
    parar();
    for (const boton of dialogo.querySelectorAll('[data-elegir-juego]')) boton.setAttribute('aria-selected', String(boton.dataset.elegirJuego === id));
    const zona = document.createElement('div');
    dialogo.querySelector('.zona-juego').replaceChildren(zona);
    parar = JUEGOS.find(([otro]) => otro === id)[2](zona);
  };
  dialogo.addEventListener('click', (evento) => {
    evento.stopPropagation();
    const juego = evento.target.closest('[data-elegir-juego]');
    if (juego) jugar(juego.dataset.elegirJuego);
    if (evento.target.closest('[data-salir]')) dialogo.close();
  });
  dialogo.addEventListener('close', () => {
    parar();
    dialogo.remove();
  });
  dialogo.showModal();
  jugar('caza');
  return {
    avisar(texto) {
      const llamado = dialogo.querySelector('.llamado-juego');
      llamado.textContent = texto;
      llamado.hidden = !texto;
    },
  };
}
