import { api } from './api.js';
import { cafe } from './escenarios/cafe.js';
import { oficinaModerna } from './escenarios/oficinaModerna.js';
import { ACCIONES, FRASES, adornos, juguete, lugarAlAzar, tele } from './juegos.js';
import { abrirArcade } from './arcade.js';
let c = null;
let ahora = 0;
let lamparaEncendida = true;
let gatoDespierto = 0;
let deDia = true;
const efectos = { corazones: 0, turbo: 0, papeles: 0, fiesta: 0, moneda: 0 };
const PREMIOS = [[3, 'un gorro'], [7, 'unos lentes de sol'], [15, 'una corona'], [50, 'el pelaje de oro'], [100, 'el pelaje multicolor']];
const ORO = { k: '#5a4100', c: '#ffd34d', C: '#e0a800', e: '#b8860b', m: '#fff3b0' };
let monedas = 0;
let paseo = null;
let penumbra = null;
let plantaMovida = null;
const agente = { x: 160, y: 168, destino: 'leyendo', llegada: 0, mira: 1 };
const r = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
const azar = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
function sprite(filas, paleta, x, y, espejo = false) {
  filas.forEach((fila, j) => [...fila].forEach((ch, i) => {
    const color = paleta[ch];
    if (color) r(espejo ? x + fila.length - 1 - i : x + i, y + j, 1, 1, color);
  }));
}

const GATO = ['..k.k.......', '.kokok......', '.koeoe......', 'kooooookkk..', 'koooOoooook.', 'kooooOoooookk', '.kkkkkkkkkk.'];
const GATO_PAL = { k: '#3a2418', o: '#f0a24a', O: '#d98a34', e: '#3a2418' };

function fondo(t) {
  for (let y = 0; y < 72; y += 4) {
    const desfase = (y / 4) % 2 ? 4 : 0;
    for (let x = -8; x < 118; x += 8) {
      const tono = ['#a6533d', '#9a4a36', '#b25d44', '#8f4431'][Math.floor(azar(x * 3 + y) * 4)];
      r(x + desfase, y, 7, 3, tono);
    }
    r(0, y + 3, 118, 1, '#6e3427');
  }
  r(118, 0, 202, 72, '#e9dcc0');
  for (let x = 118; x < 320; x += 6) r(x, 0, 1, 56, '#e2d3b3');
  r(118, 56, 202, 16, '#8a5a3a'); r(118, 56, 202, 2, '#a26c47'); for (let x = 122; x < 320; x += 20) r(x, 60, 16, 9, '#7a4d31');
  r(116, 0, 3, 72, '#6e4a33');
  for (let y = 72; y < 180; y += 6) {
    for (let x = 0, n = 0; x < 320; n++) {
      const largo = 26 + Math.floor(azar(y * 9 + n) * 30);
      r(x, y, largo, 5, ['#b9814f', '#ad7746', '#c48a56'][Math.floor(azar(y + n * 7) * 3)]);
      r(x + largo - 1, y, 1, 5, '#8c5a33');
      x += largo;
    }
    r(0, y + 5, 320, 1, '#8c5a33');
  }
  r(0, 72, 320, 2, '#5c3a24');
  for (let i = 0; i < 8; i++) r(0, 74 + i, 320, 1, `rgba(40,20,8,${0.3 - i * 0.035})`);
  for (let i = 0; i < 4; i++) r(0, 68 + i, 320, 1, `rgba(40,20,8,${0.05 + i * 0.05})`);
  const sombraPared = (x, y, w, h) => r(x + 2, y + 2, w, h, 'rgba(40,18,8,.38)');
  sombraPared(8, 14, 38, 58); sombraPared(52, 10, 22, 18); sombraPared(80, 22, 24, 16); sombraPared(142, 8, 56, 40); sombraPared(214, 16, 16, 16); sombraPared(240, 40, 22, 12); sombraPared(268, 30, 34, 84); sombraPared(306, 60, 12, 54);
  r(146, 11, 3, 34, 'rgba(0,0,0,.25)'); r(146, 11, 48, 2, 'rgba(0,0,0,.25)');
  r(146, 52, 4, 4, 'rgba(40,18,8,.25)'); r(204, 8, 3, 46, 'rgba(40,18,8,.22)');

  r(8, 14, 38, 58, '#5c3a24'); r(10, 16, 34, 54, '#3d2618');
  for (let fila = 0; fila < 3; fila++) {
    const base = 32 + fila * 18;
    for (let x = 11, n = 0; x < 42; n++) {
      const ancho = 2 + Math.floor(azar(n + fila * 11) * 3), alto = 9 + Math.floor(azar(n * 3 + fila) * 6);
      const inclinado = azar(n * 5 + fila) > .9;
      r(x, base - alto + (inclinado ? 2 : 0), ancho, alto - (inclinado ? 2 : 0), ['#c0392b', '#2e86ab', '#f4d35e', '#5a9367', '#8e5572', '#e07a5f', '#f2efe9'][Math.floor(azar(n * 13 + fila * 7) * 7)]);
      x += ancho + (azar(n + 99) > .8 ? 2 : 0);
    }
    r(10, base, 34, 2, '#5c3a24');
  }
  r(52, 10, 22, 18, '#3d2618'); r(54, 12, 18, 14, '#2a3b55'); r(56, 15, 6, 8, '#ffd34d'); r(63, 18, 6, 5, '#3f8f7a'); r(55, 23, 16, 2, '#f2efe9');
  r(80, 22, 24, 16, '#f2efe9'); r(81, 23, 22, 14, '#fffdf5'); r(83, 26, 10, 2, '#3f8f7a'); r(83, 30, 16, 1, '#b9b2a0'); r(83, 33, 12, 1, '#b9b2a0'); r(91, 19, 2, 3, '#c0392b');

  r(142, 8, 56, 40, '#6e4a33'); r(145, 11, 50, 34, deDia ? '#8ecae6' : '#1b2a4a'); r(145, 36, 50, 9, deDia ? '#a8dadc' : '#27395f');
  if (deDia) { r(150, 14, 8, 8, '#ffd34d'); r(160, 30, 14, 3, '#ffffff'); r(176, 20, 12, 3, '#ffffff'); } else for (let n = 0; n < 9; n++) if ((Math.floor(t / 700) + n) % 4) r(147 + azar(n) * 46, 13 + azar(n * 2) * 18, 1, 1, '#fffbe0');
  if (!deDia) { r(181, 15, 6, 6, '#fff2b0'); r(183, 15, 4, 4, '#1b2a4a'); }
  r(169, 11, 2, 34, '#6e4a33'); r(145, 27, 50, 2, '#6e4a33');
  r(136, 6, 10, 46, '#c0563f'); r(194, 6, 10, 46, '#c0563f'); r(136, 6, 68, 3, '#8f3b2b');
  for (let y = 10; y < 52; y += 4) { r(138, y, 1, 3, '#a94834'); r(198, y, 1, 3, '#a94834'); }

  r(214, 16, 16, 16, '#6e4a33'); r(215, 17, 14, 14, '#fffdf5');
  const angulo = t / 2000;
  r(222, 24, 1, 1, '#2b1d2e');
  for (let i = 1; i < 6; i++) r(222 + Math.cos(angulo) * i, 24 + Math.sin(angulo) * i, 1, 1, '#c0392b');
  r(222, 19, 1, 5, '#2b1d2e');
}

function sombra(x, y, rx, ry, fuerza = .3) {
  c.fillStyle = `rgba(35,16,6,${fuerza})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
}

function sombrasDelPiso() {
  sombra(30, 74, 22, 3, .35);
  sombra(66, 136, 40, 5, .32); r(32, 131, 64, 4, 'rgba(35,16,6,.28)');
  sombra(226, 131, 34, 4, .32);
  sombra(150, 128, 24, 3, .32);
  sombra(287, 116, 22, 4, .38); sombra(313, 116, 9, 3, .3);
  sombra(301, 168, 10, 3, .3); sombra(113, 74, 8, 2, .3); sombra(261, 76, 7, 2, .3); sombra(183, 74, 7, 2, .3);
  sombra(69, 113, 9, 2, .3);
}

function oscuridad(t) {
  if (!penumbra) {
    penumbra = document.createElement('canvas');
    penumbra.width = 320;
    penumbra.height = 180;
  }
  const p = penumbra.getContext('2d');
  p.globalCompositeOperation = 'source-over';
  p.clearRect(0, 0, 320, 180);
  p.fillStyle = 'rgba(6,4,22,.9)';
  p.fillRect(0, 0, 320, 180);
  p.globalCompositeOperation = 'destination-out';
  const luz = (x, y, radio, fuerza) => {
    const halo = p.createRadialGradient(x, y, 2, x, y, radio);
    halo.addColorStop(0, `rgba(0,0,0,${fuerza})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    p.fillStyle = halo;
    p.beginPath(); p.arc(x, y, radio, 0, Math.PI * 2); p.fill();
  };
  const vela = { x: agente.x + 11 * agente.mira, y: agente.y - 14 };
  const titila = Math.sin(t / 90) * 1.5 + Math.sin(t / 37);
  luz(vela.x, vela.y - 3, 42 + titila, 1);
  if (escena.luces) escena.luces.forEach((foco) => luz(...foco));
  else {
    luz(170, 30, 32, .65);
    if (lamparaEncendida) luz(69, 80, 78, .95);
    luz(285, 60, 20, .5);
  }
  c.drawImage(penumbra, 0, 0);
  const calor = c.createRadialGradient(vela.x, vela.y - 4, 1, vela.x, vela.y - 4, 34);
  calor.addColorStop(0, 'rgba(255,170,60,.38)');
  calor.addColorStop(1, 'rgba(255,170,60,0)');
  c.fillStyle = calor; c.fillRect(vela.x - 34, vela.y - 38, 68, 68);
  r(vela.x - 2, vela.y, 4, 7, '#f2efe9'); r(vela.x - 3, vela.y + 7, 6, 2, '#c99d4f');
  const alto = 4 + Math.round(Math.abs(Math.sin(t / 110)) * 2);
  r(vela.x - 1, vela.y - alto, 3, alto, '#ff8a2e'); r(vela.x, vela.y - alto + 1, 1, alto - 2, '#fff2b0');
  const { x: gx, y: gy } = escena.gato;
  if (Math.floor(t / 1700) % 6) { r(gx - 11, gy - 10, 2, 1, '#b6ff6a'); r(gx - 7, gy - 10, 2, 1, '#b6ff6a'); }
}

function travesuras(t) {
  if (monedas >= 50) for (let i = 0; i < 3; i++) if ((Math.floor(t / 260) + i) % 3 === 0) r(agente.x - 12 + i * 11, agente.y - 26 + ((i * 13) % 20), 2, 2, '#fff6ee');
  if (ahora < efectos.moneda) {
    const sube = Math.min(18, (3200 - (efectos.moneda - ahora)) / 40);
    const ancho = Math.max(2, Math.round(Math.abs(Math.cos(t / 120)) * 10));
    const x = agente.x - ancho / 2, y = agente.y - 36 - sube;
    r(x, y + 1, ancho, 8, '#c99d4f'); r(x + 1, y, Math.max(1, ancho - 2), 10, '#ffc43d');
    if (ancho > 6) r(agente.x - 1, y + 2, 2, 6, '#fff2b0');
    for (let i = 0; i < 6; i++) if ((Math.floor(t / 120) + i) % 3 === 0) r(x - 6 + ((i * 7) % 22), y - 4 + ((i * 11) % 18), 2, 2, '#fff6ee');
  }
  if (ahora < efectos.corazones) {
    for (let i = 0; i < 4; i++) {
      const subida = ((t / 18 + i * 11) % 30);
      const x = agente.x - 12 + i * 7 + Math.sin(t / 200 + i) * 2, y = agente.y - 24 - subida;
      r(x, y, 2, 2, '#ff5b7e'); r(x + 3, y, 2, 2, '#ff5b7e'); r(x, y + 2, 5, 1, '#ff5b7e'); r(x + 1, y + 3, 3, 1, '#ff5b7e'); r(x + 2, y + 4, 1, 1, '#ff5b7e');
    }
  }
  if (ahora < efectos.turbo) for (let i = 0; i < 4; i++) r(agente.x - agente.mira * (14 + ((t / 8 + i * 9) % 14)), agente.y - 18 + i * 4, 6, 1, '#fff6ee');
  if (ahora < efectos.papeles) {
    for (let i = 0; i < 14; i++) {
      const avance = ((t / 14 + i * 23) % 120);
      const x = escena.papeles.x + avance * (0.4 + azar(i) * 1.6), y = escena.papeles.y - Math.sin(avance / 38) * (18 + azar(i + 5) * 20) + avance * 0.7;
      r(x, y, 5, 6, '#f2efe9'); r(x + 1, y + 2, 3, 1, '#9aa');
    }
  }
  if (ahora < efectos.fiesta) {
    const colores = ['255,91,46', '255,196,61', '46,107,255', '255,91,126'];
    for (let i = 0; i < 4; i++) {
      const x = 160 + Math.sin(t / 260 + i * 1.7) * 130, y = 110 + Math.cos(t / 340 + i * 2.1) * 50;
      c.fillStyle = `rgba(${colores[(i + Math.floor(t / 250)) % 4]},.32)`;
      c.beginPath(); c.ellipse(x, y, 34, 18, 0, 0, Math.PI * 2); c.fill();
    }
    for (let i = 0; i < 30; i++) r((i * 37) % 320, (t / 10 + i * 41) % 180, 2, 3, `rgb(${colores[i % 4]})`);
  }
}

function vineta() {
  const degradado = c.createRadialGradient(160, 96, 70, 160, 96, 200);
  degradado.addColorStop(0, 'rgba(20,10,30,0)');
  degradado.addColorStop(1, 'rgba(20,10,30,.42)');
  c.fillStyle = degradado; c.fillRect(0, 0, 320, 180);
}

function luzLampara(t) {
  const intensidad = .16 + Math.sin(t / 900) * .02;
  c.fillStyle = `rgba(255, 214, 120, ${intensidad})`;
  if (lamparaEncendida) { c.beginPath(); c.moveTo(56, 40); c.lineTo(84, 40); c.lineTo(104, 150); c.lineTo(36, 150); c.closePath(); c.fill(); }
  r(68, 40, 2, 72, '#3d2618'); r(62, 108, 14, 3, '#3d2618'); r(58, 30, 22, 10, lamparaEncendida ? '#f7d488' : '#b59a68'); r(60, 30, 18, 2, lamparaEncendida ? '#fff0b8' : '#c9ae7a'); r(58, 39, 22, 1, '#c99d4f');
}

function alfombras() {
  r(14, 120, 112, 44, '#2e6d8a'); r(16, 122, 108, 40, '#3a86a8');
  for (let x = 20; x < 122; x += 8) { r(x, 124, 4, 2, '#f4d35e'); r(x + 4, 158, 4, 2, '#f4d35e'); }
  r(20, 130, 100, 1, '#2e6d8a'); r(20, 152, 100, 1, '#2e6d8a');
  c.fillStyle = '#8e5572'; c.beginPath(); c.ellipse(222, 140, 46, 16, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#a8668a'; c.beginPath(); c.ellipse(222, 140, 40, 13, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#c487a6'; c.beginPath(); c.ellipse(222, 140, 22, 7, 0, 0, Math.PI * 2); c.fill();
}

function planta(x, y, grande) {
  const regada = plantaMovida && plantaMovida.x === x && ahora - plantaMovida.t < 1600;
  const vaiven = regada ? Math.round(Math.sin(ahora / 70) * 1.5) : 0;
  if (regada) for (let i = 0; i < 4; i++) r(x + 1 + i * 3, y - 20 + ((ahora / 40 + i * 5) % 14), 1, 2, '#7cc7f2');
  r(x, y, 10, 9, '#b5603a'); r(x - 1, y, 12, 2, '#cf7448'); r(x + 1, y + 8, 8, 1, '#8a4a2b');
  const hojas = grande ? 9 : 6;
  for (let n = 0; n < hojas; n++) {
    const dx = Math.round(Math.cos(n / hojas * Math.PI) * (grande ? 9 : 6)), alto = (grande ? 14 : 9) - Math.abs(dx) / 2;
    r(x + 4 + dx + vaiven, y - alto, 2, alto, n % 2 ? '#4f9a5a' : '#3d7f49');
    r(x + 3 + dx + vaiven, y - alto - 1, 4, 2, '#5fb36b');
  }
}

function escritorio(t, activo) {
  r(28, 112, 72, 5, '#8c5a33'); r(28, 112, 72, 1, '#b07a4f'); r(30, 117, 68, 14, '#6e4527'); r(30, 117, 68, 2, '#4a2e1a');
  r(34, 119, 20, 4, '#5c3a20'); r(34, 125, 20, 4, '#5c3a20'); r(42, 120, 4, 1, '#d9b26a'); r(42, 126, 4, 1, '#d9b26a');
  r(30, 131, 4, 8, '#4a2e1a'); r(94, 131, 4, 8, '#4a2e1a');
  r(50, 88, 30, 24, '#d9cfb5'); r(48, 90, 34, 20, '#cfc4a8'); r(52, 92, 26, 15, '#10241a');
  if (activo) for (let i = 0; i < 4; i++) { const largo = 4 + Math.floor(azar(i + Math.floor(t / 400)) * 16); r(54 + (i % 2) * 2, 94 + i * 3, largo, 1, ['#7cf29c', '#7cc7f2', '#f2d27c', '#c7a6f2'][i]); }
  else { r(54, 96, 10, 1, '#2e5c40'); r(54, 99, 16, 1, '#2e5c40'); }
  r(60, 107, 10, 3, '#b8ad90'); r(56, 110, 18, 2, '#a89c7e');
  r(84, 104, 7, 8, '#f2efe9'); r(91, 106, 2, 4, '#f2efe9'); r(85, 105, 5, 1, '#6e3f22');
  if (activo && Math.floor(t / 500) % 2) { r(86, 101, 1, 2, '#ffffff80'); r(88, 99, 1, 2, '#ffffff80'); }
  r(36, 102, 3, 10, '#3f6b3a'); r(33, 96, 9, 7, '#f4c430'); r(36, 98, 3, 3, '#7a4a1a'); r(34, 109, 7, 3, '#b5603a');
}

function servidor(t, activo) {
  r(268, 30, 34, 84, '#2a2d36'); r(270, 32, 30, 80, '#1b1e26');
  for (let fila = 0; fila < 8; fila++) {
    r(272, 35 + fila * 9, 26, 7, '#2f3440'); r(274, 37 + fila * 9, 12, 1, '#454b5a');
    for (let led = 0; led < 3; led++) {
      const encendido = activo ? (Math.floor(t / 150) + fila + led * 2) % 3 === 0 : (fila + led) % 4 === 0;
      r(289 + led * 3, 37 + fila * 9, 2, 2, encendido ? (activo ? '#ffb020' : '#3ddc84') : '#1f3a2a');
    }
  }
  r(280, 24, 10, 6, '#3a3d46');
  const baliza = activo && Math.floor(t / 250) % 2;
  r(282, 19, 6, 5, baliza ? '#ff4d4d' : '#7a2a2a');
  if (baliza) { c.fillStyle = 'rgba(255,77,77,.16)'; c.fillRect(262, 10, 46, 30); }
  r(306, 60, 12, 54, '#8a8f9c'); r(307, 62, 10, 16, '#a3a8b5'); r(307, 80, 10, 16, '#a3a8b5'); r(307, 98, 10, 14, '#a3a8b5');
  r(310, 69, 4, 1, '#5d6270'); r(310, 87, 4, 1, '#5d6270'); r(310, 104, 4, 1, '#5d6270');
  r(240, 40, 22, 12, '#2b1d2e'); r(241, 41, 20, 10, '#f4d35e'); r(243, 43, 16, 2, '#2b1d2e'); r(243, 47, 10, 2, '#2b1d2e');
}

function sofa() {
  r(197, 102, 56, 4, 'rgba(40,18,8,.25)');
  r(196, 108, 56, 14, '#3f8f7a'); r(196, 106, 56, 4, '#4fa88f');
  r(192, 112, 8, 16, '#357a68'); r(248, 112, 8, 16, '#357a68');
  r(198, 120, 52, 8, '#357a68'); r(198, 126, 52, 2, '#2a6253'); r(196, 118, 56, 2, '#2f6e5d'); r(200, 122, 23, 3, '#4fa88f'); r(225, 122, 23, 3, '#4fa88f');
  r(196, 128, 3, 4, '#3d2618'); r(249, 128, 3, 4, '#3d2618');
  r(232, 112, 10, 8, '#f4d35e'); r(233, 113, 8, 6, '#ffe58a');
}

function cafetera(t, activo) {
  r(128, 104, 40, 22, '#6e4527'); r(128, 106, 40, 2, '#4a2e1a'); r(165, 106, 3, 20, '#4a2e1a'); r(128, 104, 40, 2, '#8c5a33'); r(130, 108, 17, 15, '#5c3a20'); r(149, 108, 17, 15, '#5c3a20');
  r(136, 84, 18, 20, '#b8bec9'); r(138, 86, 14, 8, '#2b2f38'); r(139, 87, 4, 2, activo ? '#3ddc84' : '#466050');
  r(142, 96, 6, 2, '#3a3d46'); r(141, 100, 8, 4, '#f2efe9'); r(142, 101, 6, 1, '#6e3f22');
  if (activo) for (let i = 0; i < 3; i++) { const y = 78 - ((t / 90 + i * 6) % 14); r(142 + i * 2 + Math.sin(t / 300 + i) * 1.5, y, 1, 2, 'rgba(255,255,255,.7)'); }
  r(158, 98, 6, 6, '#c0392b'); r(159, 96, 4, 2, '#e05a4a');
}

function gato(t) {
  c.fillStyle = '#c0563f'; c.beginPath(); c.ellipse(30, 166, 15, 6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#d9714f'; c.beginPath(); c.ellipse(30, 165, 12, 4, 0, 0, Math.PI * 2); c.fill();
  sprite(GATO, GATO_PAL, 22, 157);
  if (Math.floor(t / 900) % 2) r(33, 162, 3, 1, '#3a2418'); else r(33, 161, 3, 1, '#3a2418');
  if (t < gatoDespierto) { r(26, 152, 2, 1, '#3a2418'); r(24, 147, 2, 4, '#ffd34d'); r(24, 152, 2, 1, '#ffd34d'); r(28, 152, 2, 1, '#f2efe9'); r(25, 153, 1, 1, '#3a2418'); return; }
  const z = Math.floor(t / 600) % 3;
  for (let i = 0; i <= z; i++) { r(24 - i * 3, 152 - i * 4, 3, 1, '#fffdf5'); r(25 - i * 3, 153 - i * 4, 1, 1, '#fffdf5'); r(24 - i * 3, 154 - i * 4, 3, 1, '#fffdf5'); }
}


const PERRO = { k: '#3a2414', c: '#dcae74', C: '#c08f55', e: '#9a6436', m: '#f6e3c0', n: '#2b1a10', t: '#e56b6f', r: '#3f8f7a', g: '#ffd34d' };

function pelaje(t) {
  if (monedas >= 100) {
    const tono = (t / 12) % 360;
    return { ...PERRO, c: `hsl(${tono} 85% 65%)`, C: `hsl(${tono} 70% 50%)`, e: `hsl(${(tono + 60) % 360} 75% 52%)`, m: `hsl(${(tono + 180) % 360} 90% 86%)` };
  }
  return monedas >= 50 ? { ...PERRO, ...ORO } : PERRO;
}

function dibujarAgente(t) {
  const paleta = pelaje(t);
  const caminando = !agente.llegada;
  const zona = paseo ? 'paseo' : agente.destino;
  const sentado = !caminando && zona === 'esperando';
  const salto = ahora < efectos.turbo ? Math.abs(Math.sin(t / 90)) * 5 : !caminando && zona === 'listo' ? Math.abs(Math.sin(t / 220)) * 3 : 0;
  const x0 = Math.round(agente.x - 8), y0 = Math.round(agente.y - 21 - salto);
  const espejo = agente.mira < 0;
  const p = (rx, ry, w, h, color) => r(espejo ? x0 + 16 - rx - w : x0 + rx, y0 + ry, w, h, paleta[color] ?? color);
  const bloque = (rx, ry, w, h, color) => { p(rx - 1, ry - 1, w + 2, h + 2, 'k'); p(rx, ry, w, h, color); };
  sombra(agente.x, agente.y, 7, 2, .3);
  const pasoA = caminando && Math.floor(t / 130) % 2 ? 1 : 0;
  const cola = Math.floor(t / (zona === 'listo' && !caminando ? 90 : 220)) % 2;
  bloque(12, 11 - cola, 2, 4, 'c'); p(13, 10 - cola, 1, 1, 'C');
  if (!sentado) { bloque(4, 16, 3, 4 - pasoA, 'c'); bloque(9, 16, 3, 3 + pasoA, 'c'); p(4, 19 - pasoA, 3, 1, 'm'); p(9, 18 + pasoA, 3, 1, 'm'); }
  else { bloque(3, 17, 4, 2, 'c'); bloque(9, 17, 4, 2, 'c'); }
  bloque(3, 10, 10, 7, 'c'); p(3, 15, 10, 2, 'C'); p(6, 11, 4, 5, 'm');
  p(3, 10, 10, 1, 'r'); p(8, 11, 1, 1, 'g');
  const brazo = !caminando && zona === 'escribiendo' ? Math.floor(t / 150) % 2 : 0;
  const brazoArriba = !caminando && zona === 'listo';
  bloque(1, 11 + brazo - (brazoArriba ? 3 : 0), 2, 4, 'c'); bloque(13, 11 - brazo, 2, 4, 'c');
  bloque(3, 1, 10, 9, 'c'); p(3, 8, 10, 1, 'C');
  p(4, 1, 8, 1, '#e8bf8a');
  bloque(1, 2, 2, 6, 'e'); bloque(13, 2, 2, 6, 'e');
  p(5, 6, 6, 3, 'm');
  const parpadea = Math.floor(t / 2600) % 8 === 0;
  p(5, 4, 1, parpadea ? 1 : 2, 'k'); p(10, 4, 1, parpadea ? 1 : 2, 'k');
  p(7, 6, 2, 1, 'n'); p(8, 7, 1, 1, 'k');
  if (!caminando && (zona === 'listo' || zona === 'leyendo')) p(8, 8, 1, 2, 't');
  if (!caminando && zona === 'listo') { bloque(-1, 5, 3, 4, '#f2efe9'); p(-1, 5, 3, 1, '#6e3f22'); }
  if (!caminando && zona === 'leyendo') { bloque(4, 11, 8, 5, '#f2efe9'); p(5, 12, 6, 1, '#3f8f7a'); p(5, 14, 4, 1, '#b9b2a0'); }
  if (monedas >= 15) { bloque(4, -1, 8, 2, '#ffc43d'); bloque(4, -3, 1, 2, '#ffc43d'); bloque(7, -3, 2, 2, '#ffc43d'); bloque(11, -3, 1, 2, '#ffc43d'); }
  else if (monedas >= 3) { bloque(4, -1, 8, 2, '#ff5b2e'); p(11, 1, 4, 1, '#ff5b2e'); }
  if (monedas >= 7) { p(4, 4, 3, 2, 'k'); p(9, 4, 3, 2, 'k'); p(7, 4, 2, 1, 'k'); p(4, 4, 1, 1, '#8ecae6'); p(9, 4, 1, 1, '#8ecae6'); }
}

const ZONAS = {
  entrada: { x: 160, y: 168 },
  leyendo: { x: 27, y: 100 },
  escribiendo: { x: 66, y: 148 },
  ejecutando: { x: 286, y: 132 },
  esperando: { x: 216, y: 128 },
  listo: { x: 152, y: 138 },
};

const PERRO_OBJETO = { id: 'perro', nombre: 'Runly, el agente', caja: () => [agente.x - 9, agente.y - 23, 18, 24] };
const gataEn = ({ x, y }) => ({ id: 'gato', nombre: 'Michi, la gata', caja: [x - 16, y - 16, 32, 20] });

const OBJETOS_CASA = [
  { id: 'cafetera', nombre: 'Cafetera', caja: [128, 78, 40, 48] },
  { id: 'sofa', nombre: 'Sofá de espera', caja: [192, 102, 64, 30] },
  { id: 'lampara', nombre: 'Lámpara', caja: [56, 28, 26, 58] },
  { id: 'escritorio', nombre: 'Escritorio', caja: [28, 86, 72, 53] },
  { id: 'librero', nombre: 'Librero del Excel', caja: [8, 14, 38, 58] },
  { id: 'cuadro', nombre: 'Cuadro', caja: [52, 10, 22, 18] },
  { id: 'nota', nombre: 'Nota en la pared', caja: [80, 19, 24, 19] },
  { id: 'ventana', nombre: 'Ventana', caja: [136, 6, 68, 46] },
  { id: 'reloj', nombre: 'Reloj', caja: [214, 16, 16, 16] },
  { id: 'cartel', nombre: 'Reglas de la base', caja: [240, 40, 22, 12] },
  { id: 'servidor', nombre: 'Servidor de pruebas', caja: [268, 18, 34, 96] },
  { id: 'archivador', nombre: 'Archivador de evidencias', caja: [306, 60, 12, 54] },
  { id: 'planta', nombre: 'Planta grande', planta: 108, caja: [98, 46, 30, 28] },
  { id: 'planta', nombre: 'Planta del zócalo', planta: 178, caja: [170, 50, 26, 24] },
  { id: 'planta', nombre: 'Planta junto al servidor', planta: 256, caja: [248, 52, 26, 24] },
  { id: 'planta', nombre: 'Planta de la esquina', planta: 296, caja: [284, 140, 34, 28] },
];

const PROPIOS = {
  gato: () => ({ titulo: 'Michi, la gata', html: '<p>Duerme mientras todo va bien. Cuando un caso falla, se despierta para avisarte.</p>' }),
  lampara: () => ({ titulo: 'Lámpara', html: `<p>La ${lamparaEncendida ? 'encendiste' : 'apagaste'}.</p>` }),
  ventana: () => ({ titulo: 'Ventana', html: `<p>${deDia ? 'Salió el sol.' : 'Es de noche: Runly sigue trabajando a la luz de una vela. Prueba la lámpara.'}</p>` }),
  librero: () => null,
  cuadro: () => ({ titulo: 'Cuadro', html: '<p>El equipo QA el día que estrenó Runly. ¡Fiesta!</p>' }),
  nota: () => ({ titulo: 'Nota en la pared', html: '<p>El usuario y la clave van en <code>src/resources/config.local.properties</code> y se leen con <code>get()</code>. Nunca en el código ni en el .feature.</p>' }),
  cartel: () => ({ titulo: 'Reglas de la base', html: '<ol><li>Interactuar con <code>click</code>, <code>sendKeys</code> y <code>selectText</code> de BasePage: dejan evidencia.</li><li>Verificar con <code>validarVisible</code>.</li><li>Preferir <code>getByRole</code> y texto visible.</li><li>Los steps solo delegan en su página.</li></ol>' }),
  planta: (objeto) => ({ titulo: objeto.nombre, html: '<p>Regada.</p>' }),
};

const casa = {
  id: 'casa',
  nombre: 'Casa',
  titulo: 'Casa de Runly',
  zonas: ZONAS,
  gato: { x: 30, y: 166 },
  papeles: { x: 28, y: 36 },
  tele: { x: 235, y: 7 },
  objetos: OBJETOS_CASA,
  frases: { cafetera: '¡Café! Ahora voy volando', librero: '¡Ups! Se volaron los casos', cuadro: '¡Fiesta en la casa!' },
  duran: {},
  textos: {},
  fondo(g, t) {
    fondo(t);
    alfombras();
    sombrasDelPiso();
    luzLampara(t);
    planta(108, 64, true); planta(256, 66, false); planta(178, 64, false);
  },
  piezas(g, t, zona) {
    return [
      { y: 74, dibujar: () => servidor(t, zona === 'ejecutando') },
      { y: 131, dibujar: () => escritorio(t, zona === 'escribiendo') },
      { y: 128, dibujar: sofa },
      { y: 126, dibujar: () => cafetera(t, zona === 'listo') },
      { y: 170, dibujar: () => planta(296, 158, true) },
    ];
  },
};

const ESCENARIOS = [casa, oficinaModerna, cafe];
const CLAVE_ESCENARIO = 'runly-escenario';
let escena = casa;
const activos = new Map();

const disco = (x, y, rx, ry, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
const LAPIZ = { r, azar, sombra, disco, planta };

function gataEnSuSitio(t) {
  c.save();
  c.translate(escena.gato.x - 30, escena.gato.y - 166);
  gato(t);
  c.restore();
}

const objetosDe = (lugar) => [PERRO_OBJETO, gataEn(lugar.gato), { id: 'tele', nombre: 'Tele de juegos', caja: [lugar.tele.x, lugar.tele.y, 32, 22] }, ...lugar.objetos];

function marcar(objeto) {
  const [x, y, w, h] = cajaDe(objeto).map(Math.round);
  r(x - 1, y - 1, w + 2, 1, '#ffd34d'); r(x - 1, y + h, w + 2, 1, '#ffd34d'); r(x - 1, y, 1, h, '#ffd34d'); r(x + w, y, 1, h, '#ffd34d');
}

let detenerAnterior = null;

const cajaDe = (objeto) => (typeof objeto.caja === 'function' ? objeto.caja() : objeto.caja);

function monedasDelNavegador(clave) {
  try {
    return Number(JSON.parse(localStorage.getItem(clave) ?? '{}').monedas) || 0;
  } catch {
    return 0;
  }
}

function proximoPremio() {
  const siguiente = PREMIOS.find(([meta]) => meta > monedas);
  return siguiente ? `Con ${siguiente[0]} desbloquea ${siguiente[1]}.` : 'Ya tiene todos los accesorios.';
}

export function crearOficina(raiz, { alTocar, clave = 'runly-monedas' }) {
  escena = ESCENARIOS.find((lugar) => lugar.id === localStorage.getItem(CLAVE_ESCENARIO)) ?? casa;
  let objetos = objetosDe(escena);
  activos.clear();
  raiz.innerHTML = `<div class="oficina">
      <canvas width="320" height="180" role="img" aria-label="El agente camina a la zona de lo que está haciendo"></canvas>
      <p class="globo-oficina" aria-hidden="true"></p>
      <span class="estado-oficina" role="status" aria-live="polite"></span>
      <button type="button" class="agrandar-oficina" aria-label="Agrandar" title="Agrandar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg></button>
      <span class="letrero-oficina"><span aria-hidden="true">★</span><span class="nombre-escenario"></span><b class="monedas-oficina"></b><span aria-hidden="true">★</span></span>
    </div>
    <div class="juegos-oficina" role="group" aria-label="Juega con Runly">${ACCIONES.map((accion) => `<button type="button" data-juego="${accion.id}">${accion.nombre}</button>`).join('')}<button type="button" data-arcade>Jugar en la tele</button><small>o haz clic en el piso para que vaya</small></div>
    <section class="detalle-oficina" aria-live="polite" hidden></section>
    <div class="escenarios" role="group" aria-label="Escenario">${ESCENARIOS.map((lugar) => `<button type="button" data-escenario="${lugar.id}">${lugar.nombre}</button>`).join('')}</div>
    <details class="objetos-oficina"><summary>Qué puedes tocar</summary><div role="group" aria-label="Elementos del escenario"></div></details>`;
  const lienzo = raiz.querySelector('canvas');
  const globo = raiz.querySelector('.globo-oficina');
  const estado = raiz.querySelector('.estado-oficina');
  const detalle = raiz.querySelector('.detalle-oficina');
  const quieta = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const marcador = raiz.querySelector('.monedas-oficina');
  const pintarMonedas = () => {
    marcador.textContent = monedas ? `${monedas} ${monedas === 1 ? 'moneda' : 'monedas'}` : '';
  };
  pintarMonedas();
  async function pedirMonedas(ganancia) {
    try {
      const respuesta = await api('POST', '/api/monedas', { previas: monedasDelNavegador(clave), ...ganancia });
      monedas = respuesta.monedas;
      pintarMonedas();
      return respuesta.ganadas;
    } catch {
      return 0;
    }
  }
  function festejar(ganadas) {
    const premio = PREMIOS.find(([meta]) => meta <= monedas && meta > monedas - ganadas);
    efectos.moneda = ahora + 3200;
    frase = { texto: premio ? `¡Gané ${premio[1]}!` : ganadas === 1 ? '¡Me gané una moneda!' : `¡Me gané ${ganadas} monedas!`, hasta: ahora + 3200 };
  }
  pedirMonedas({});
  detenerAnterior?.();
  const contexto = lienzo.getContext('2d');
  c = contexto;
  let hover = null;
  function pintarEscenario() {
    raiz.querySelector('.nombre-escenario').textContent = escena.titulo;
    for (const boton of raiz.querySelectorAll('[data-escenario]')) boton.setAttribute('aria-pressed', String(boton.dataset.escenario === escena.id));
    raiz.querySelector('.objetos-oficina > div').innerHTML = objetos.map((objeto, indice) => `<button type="button" class="chip-oficina" data-objeto="${indice}">${objeto.nombre}</button>`).join('');
  }
  pintarEscenario();
  let cuadroPedido = 0;
  let texto = '';
  let frase = { texto: '', hasta: 0 };
  let previo = 0;
  let grande = false;
  let proximaFrase = 0;
  paseo = null;
  agente.x = escena.zonas.entrada.x;
  agente.y = escena.zonas.entrada.y;
  agente.destino = 'leyendo';
  agente.llegada = 0;

  function loQueDice() {
    if (ahora < frase.hasta) return frase.texto;
    if (paseo) return '';
    return agente.llegada ? texto : 'Caminando…';
  }

  function pintarGlobo() {
    globo.textContent = loQueDice();
    globo.classList.toggle('duda', Boolean(agente.llegada) && agente.destino === 'esperando');
    globo.hidden = !globo.textContent;
  }

  function avanzar(t) {
    const paso = Math.min(60, previo ? ((t - previo) / 1000) * (ahora < efectos.turbo ? 170 : 55) : 0.9);
    previo = t;
    if (agente.llegada) return;
    const objetivo = paseo ?? escena.zonas[agente.destino];
    const dx = objetivo.x - agente.x;
    const dy = objetivo.y - agente.y;
    const distancia = Math.hypot(dx, dy);
    if (quieta || distancia <= Math.max(1, paso)) {
      agente.x = objetivo.x;
      agente.y = objetivo.y;
      agente.llegada = t || 1;
      if (paseo && !paseo.llegado) celebrar(t);
      pintarGlobo();
      return;
    }
    agente.x += (dx / distancia) * paso;
    agente.y += (dy / distancia) * paso;
    if (Math.abs(dx) > 0.5) agente.mira = Math.sign(dx);
  }

  function celebrar(t) {
    paseo.llegado = t || 1;
    if (paseo.frase) frase = { texto: paseo.frase, hasta: t + 2200 };
    if (paseo.corazones) efectos.corazones = t + 2200;
    if (paseo.fiesta) efectos.fiesta = t + 3500;
  }

  function ir(destino) {
    paseo = { ...destino };
    agente.llegada = 0;
    if (destino.turbo) efectos.turbo = ahora + 3000;
    pintarGlobo();
  }

  function cuadro(t) {
    c = contexto;
    ahora = t;
    if (paseo?.llegado && t - paseo.llegado > 2200) {
      paseo = null;
      agente.llegada = 0;
    }
    avanzar(t);
    const zona = agente.llegada && !paseo ? agente.destino : '';
    if (grande && zona && t > proximaFrase) {
      const opciones = FRASES[zona] ?? FRASES.leyendo;
      if (proximaFrase) frase = { texto: opciones[Math.floor(Math.random() * opciones.length)], hasta: t + 3000 };
      proximaFrase = t + (proximaFrase ? 7000 : 2500);
    }
    const estado = { deDia, activo: (id) => ahora < (activos.get(id) ?? 0) };
    escena.fondo(LAPIZ, t, estado);
    tele(LAPIZ, t, escena.tele);
    const piezas = [
      ...escena.piezas(LAPIZ, t, zona, estado),
      { y: escena.gato.y, dibujar: () => gataEnSuSitio(t) },
      { y: agente.y + (zona === 'esperando' ? 4 : 0), dibujar: () => dibujarAgente(t) },
    ];
    piezas.sort((a, b) => a.y - b.y).forEach((pieza) => pieza.dibujar());
    vineta();
    if (!deDia) oscuridad(t);
    juguete(LAPIZ, t, paseo);
    if (!quieta) travesuras(t);
    if (grande && !quieta) adornos(LAPIZ, t, deDia);
    if (hover) marcar(hover);
    if (globo.textContent !== loQueDice()) pintarGlobo();
    globo.style.left = `${(Math.min(250, Math.max(70, agente.x)) / 320) * 100}%`;
    globo.style.top = `${((agente.y - (ahora < Math.max(efectos.moneda, efectos.corazones) ? 58 : 22)) / 180) * 100}%`;
    cuadroPedido = requestAnimationFrame(cuadro);
  }

  function objetoEn(evento) {
    const borde = lienzo.getBoundingClientRect();
    const x = ((evento.clientX - borde.left) / borde.width) * 320;
    const y = ((evento.clientY - borde.top) / borde.height) * 180;
    return objetos.find((objeto) => {
      const [ox, oy, w, h] = cajaDe(objeto);
      return x >= ox && x <= ox + w && y >= oy && y <= oy + h;
    }) ?? null;
  }

  let arcade = null;
  function jugar() {
    arcade = abrirArcade(raiz);
    arcade.avisar(agente.destino === 'esperando' ? '¡Runly tiene una duda! Cierra el juego para responder.' : '');
  }

  function tocar(objeto) {
    if (objeto.id === 'tele') return jugar();
    const decir = (texto, tiempo = 2400) => { frase = { texto, hasta: ahora + tiempo }; };
    if (objeto.id === 'perro') {
      efectos.corazones = ahora + 2200;
      decir('¡Guau! ♥', 2000);
      pedirMonedas({ saludo: true }).then((ganadas) => ganadas && festejar(ganadas));
    }
    activos.set(objeto.id, ahora + (escena.duran[objeto.id] ?? 3000));
    if (escena.frases[objeto.id]) decir(escena.frases[objeto.id]);
    if (objeto.id === 'cafetera') efectos.turbo = ahora + 5000;
    if (objeto.id === 'librero') efectos.papeles = ahora + 2800;
    if (objeto.id === 'cuadro') efectos.fiesta = ahora + 4500;
    if (objeto.id === 'vitrina') efectos.corazones = ahora + 2200;
    if (objeto.id === 'gato') gatoDespierto = ahora + 2500;
    if (objeto.id === 'lampara') lamparaEncendida = !lamparaEncendida;
    if (objeto.id === 'ventana') {
      deDia = !deDia;
      lamparaEncendida = deDia;
      decir(deDia ? '¡Buenos días!' : '¡Se hizo de noche! Prendo una vela', 3000);
    }
    if (objeto.id === 'planta') plantaMovida = { x: objeto.planta, t: ahora };
    const propio = escena.textos[objeto.id];
    const contenido = propio ? { titulo: objeto.nombre, html: typeof propio === 'function' ? propio(deDia) : propio } : alTocar(objeto.id) ?? PROPIOS[objeto.id]?.(objeto);
    if (!contenido) return;
    if (objeto.id === 'perro') contenido.html += `<p>Monedas: <strong>${monedas}</strong>. Gana una al saludarlo (cada día, en cada proyecto) y otra por cada caso que quede listo. ${proximoPremio()}</p>`;
    detalle.hidden = false;
    detalle.innerHTML = `<header><h2>${contenido.titulo}</h2><button type="button" class="boton-icono cerrar-detalle" aria-label="Cerrar">×</button></header>${contenido.html}`;
  }

  const alMover = (evento) => {
    hover = objetoEn(evento);
    lienzo.style.cursor = hover ? 'pointer' : 'default';
    lienzo.title = hover?.nombre ?? '';
  };
  const alSalir = () => { hover = null; };
  const alClic = (evento) => {
    const objeto = objetoEn(evento);
    if (objeto) return tocar(objeto);
    const borde = lienzo.getBoundingClientRect();
    const x = ((evento.clientX - borde.left) / borde.width) * 320;
    const y = ((evento.clientY - borde.top) / borde.height) * 180;
    if (grande && y > 90) ir({ id: 'caminar', x, y: Math.max(100, Math.min(174, y)) });
  };
  lienzo.addEventListener('mousemove', alMover);
  lienzo.addEventListener('mouseleave', alSalir);
  lienzo.addEventListener('click', alClic);
  const botonGrande = raiz.querySelector('.agrandar-oficina');
  botonGrande.addEventListener('click', () => {
    if (grande) return raiz.hidePopover();
    raiz.setAttribute('popover', 'auto');
    raiz.showPopover();
    grande = true;
    proximaFrase = 0;
    raiz.classList.add('grande');
    botonGrande.setAttribute('aria-label', 'Achicar');
    botonGrande.title = 'Achicar';
  });
  raiz.ontoggle = (evento) => {
    if (evento.newState !== 'closed') return;
    grande = false;
    raiz.classList.remove('grande');
    raiz.removeAttribute('popover');
    botonGrande.setAttribute('aria-label', 'Agrandar');
    botonGrande.title = 'Agrandar';
  };
  raiz.addEventListener('click', (evento) => {
    const juego = ACCIONES.find((accion) => accion.id === evento.target.closest('[data-juego]')?.dataset.juego);
    if (juego) ir({ ...lugarAlAzar(), ...juego.sitio, ...juego });
    if (evento.target.closest('[data-arcade]')) jugar();
    const boton = evento.target.closest('[data-objeto]');
    if (boton) tocar(objetos[Number(boton.dataset.objeto)]);
    const lugar = ESCENARIOS.find((item) => item.id === evento.target.closest('[data-escenario]')?.dataset.escenario);
    if (lugar && lugar !== escena) {
      escena = lugar;
      objetos = objetosDe(escena);
      localStorage.setItem(CLAVE_ESCENARIO, escena.id);
      activos.clear();
      paseo = null;
      Object.keys(efectos).forEach((efecto) => { efectos[efecto] = 0; });
      hover = null;
      detalle.hidden = true;
      Object.assign(agente, escena.zonas.entrada, { llegada: 0 });
      pintarEscenario();
      pintarGlobo();
    }
    if (evento.target.closest('.cerrar-detalle')) detalle.hidden = true;
  });
  cuadroPedido = requestAnimationFrame(cuadro);
  detenerAnterior = () => cancelAnimationFrame(cuadroPedido);

  return {
    premiar(casos) {
      pedirMonedas({ casos }).then((ganadas) => ganadas && festejar(ganadas));
    },
    mover(zona, nuevoTexto, etiqueta) {
      texto = nuevoTexto;
      if (agente.destino !== zona) arcade?.avisar(zona === 'esperando' ? '¡Runly tiene una duda! Cierra el juego para responder.' : zona === 'listo' ? 'Claude ya terminó. Puedes seguir jugando.' : '');
      estado.textContent = etiqueta;
      if (agente.destino !== zona) {
        agente.destino = zona;
        agente.llegada = 0;
      }
      pintarGlobo();
    },
    despertarGata() {
      gatoDespierto = ahora + 4000;
    },
    destruir() {
      cancelAnimationFrame(cuadroPedido);
    },
  };
}
