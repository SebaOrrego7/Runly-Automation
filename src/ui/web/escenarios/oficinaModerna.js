function fondo({ r, azar }, t, { deDia }) {
  r(0, 0, 320, 74, '#cfd8e3');
  r(0, 56, 320, 18, '#aab6c6');
  r(0, 56, 320, 2, '#e4ebf3');
  r(96, 4, 128, 52, '#4b5566');
  r(99, 7, 122, 46, deDia ? '#9fd3f0' : '#141d3a');
  for (let x = 99, n = 0; x < 215; n++) {
    const ancho = 8 + Math.floor(azar(n + 3) * 8);
    const alto = 12 + Math.floor(azar(n * 7) * 26);
    const largo = Math.min(ancho, 221 - x);
    r(x, 53 - alto, largo, alto, deDia ? ['#7d93ad', '#6b819c', '#8ea4bd'][n % 3] : '#263352');
    for (let fila = 53 - alto + 3; fila < 50; fila += 5) {
      for (let columna = x + 2; columna < x + largo - 2; columna += 4) {
        if (!deDia && azar(columna * fila + Math.floor(t / 4000)) > .55) r(columna, fila, 2, 2, '#ffe08a');
        else if (deDia) r(columna, fila, 2, 2, '#c9def0');
      }
    }
    x += ancho + 1;
  }
  if (deDia) { r(204, 11, 8, 8, '#ffd34d'); r(110 + (t / 400) % 80, 13, 14, 3, '#ffffff'); }
  r(139, 7, 2, 46, '#4b5566'); r(180, 7, 2, 46, '#4b5566');
  for (let y = 74; y < 180; y += 12) {
    for (let x = 0; x < 320; x += 24) r(x, y, 24, 12, (x / 24 + y / 12) % 2 ? '#5d6b7e' : '#65748a');
    r(0, y, 320, 1, '#53606f');
  }
  r(0, 74, 320, 3, '#3d4756');
}

function pizarra({ r, azar }, t, activo) {
  r(10, 12, 62, 44, '#8a94a6'); r(12, 14, 58, 40, '#fbfdff');
  const columnas = ['#ff7a59', '#ffc43d', '#3ddc84'];
  columnas.forEach((color, i) => {
    r(15 + i * 19, 17, 15, 2, color);
    const notas = 2 + Math.floor(azar(i + 2) * 2);
    for (let n = 0; n < notas; n++) r(16 + i * 19, 22 + n * 9 + (activo === i && n === 0 ? Math.round(Math.sin(t / 150) * 2) : 0), 12, 7, ['#ffe58a', '#bfe3ff', '#ffd0dc', '#d5f5c8'][(i + n) % 4]);
  });
  r(30, 56, 22, 2, '#6b7484');
}

function reloj({ r }, t) {
  r(238, 10, 18, 18, '#4b5566'); r(240, 12, 14, 14, '#fbfdff');
  for (let i = 1; i < 6; i++) r(246.5 + Math.cos(t / 2000) * i, 18.5 + Math.sin(t / 2000) * i, 1, 1, '#e5484d');
  r(246, 14, 1, 5, '#222a36');
}

function logo({ r }) {
  r(76, 16, 16, 16, '#222a36');
  r(80, 19, 3, 10, '#ffc43d'); r(83, 21, 2, 6, '#ffc43d');
  r(84, 19, 3, 10, '#ff5b2e'); r(87, 21, 2, 6, '#ff5b2e'); r(89, 23, 1, 2, '#ff5b2e');
}

function escritorio({ r, sombra, azar }, t, activo) {
  sombra(66, 142, 42, 4, .3);
  r(26, 112, 80, 4, '#f2f4f8'); r(26, 116, 80, 2, '#c2cad6');
  r(32, 118, 3, 24, '#3d4756'); r(97, 118, 3, 24, '#3d4756'); r(28, 140, 11, 2, '#3d4756'); r(93, 140, 11, 2, '#3d4756');
  [[34, 88], [68, 90]].forEach(([x, y], pantalla) => {
    r(x, y, 30, 20, '#222a36'); r(x + 2, y + 2, 26, 15, '#0f1726');
    r(x + 13, y + 20, 4, 3, '#222a36'); r(x + 9, y + 23, 12, 1, '#222a36');
    for (let i = 0; i < 4; i++) {
      const largo = activo ? 4 + Math.floor(azar(i * 3 + pantalla + Math.floor(t / 350)) * 16) : 6 + i * 2;
      r(x + 4 + (i % 2) * 2, y + 4 + i * 3, largo, 1, activo ? ['#7cf29c', '#7cc7f2', '#ffc43d', '#c7a6f2'][i] : '#33415c');
    }
  });
  r(46, 109, 26, 3, '#4b5566'); r(78, 108, 8, 4, '#ff5b2e');
}

function servidor({ r, sombra }, t, activo) {
  sombra(288, 128, 22, 4, .34);
  r(270, 34, 36, 92, '#222a36'); r(273, 37, 30, 86, '#0f1726');
  for (let fila = 0; fila < 9; fila++) {
    r(275, 40 + fila * 9, 26, 7, '#1d2840');
    for (let led = 0; led < 4; led++) {
      const encendido = activo ? (Math.floor(t / 130) + fila * 2 + led) % 3 === 0 : (fila + led) % 5 === 0;
      r(287 + led * 3, 43 + fila * 9, 2, 2, encendido ? (activo ? '#ffc43d' : '#3ddc84') : '#27344f');
    }
  }
  if (activo) r(275, 40 + (Math.floor(t / 90) % 9) * 9, 26, 1, '#7cc7f2');
}

function puff({ r, sombra, disco }) {
  sombra(218, 134, 26, 4, .3);
  disco(218, 122, 24, 12, '#ff5b2e'); disco(218, 118, 18, 8, '#ff7a4f'); disco(212, 114, 8, 3, '#ff9b78');
  r(196, 128, 44, 2, '#c93f18');
}

function dispensador({ r, sombra }, t, activo) {
  sombra(150, 128, 14, 3, .3);
  r(141, 96, 18, 30, '#e6ebf2'); r(141, 96, 18, 2, '#ffffff'); r(143, 122, 14, 2, '#b8c2d1');
  r(143, 74, 14, 22, '#bfe6ff'); r(145, 78, 10, 16, '#6fc3f7'); r(146, 72, 8, 2, '#8a94a6'); r(146, 80, 2, 10, '#e8f6ff');
  r(145, 102, 4, 3, '#2e86ff'); r(152, 102, 4, 3, '#e5484d');
  if (activo) for (let i = 0; i < 4; i++) r(147 + i * 2, 92 - ((t / 60 + i * 7) % 14), 2, 2, '#ffffff');
}

function impresora({ r, sombra }, t, imprimiendo) {
  sombra(126, 146, 16, 3, .3);
  r(112, 130, 28, 16, '#4b5566'); r(114, 122, 24, 9, '#8a94a6'); r(117, 119, 18, 4, '#fbfdff'); r(130, 125, 5, 2, imprimiendo ? '#3ddc84' : '#33415c');
  if (!imprimiendo) return;
  const salida = (t / 40) % 14;
  r(118, 133, 16, salida, '#fbfdff'); r(120, 136, 10, 1, salida > 4 ? '#8a94a6' : '#fbfdff');
}

function pingPong({ r, sombra }, t, jugando) {
  sombra(216, 170, 38, 4, .3);
  r(180, 150, 72, 14, '#1f7a5c'); r(180, 150, 72, 1, '#e6fff4'); r(180, 163, 72, 1, '#e6fff4'); r(215, 150, 2, 14, '#e6fff4'); r(215, 144, 2, 6, '#fbfdff');
  r(184, 164, 3, 8, '#222a36'); r(245, 164, 3, 8, '#222a36');
  const x = jugando ? 184 + Math.abs(((t / 7) % 128) - 64) : 192;
  const y = jugando ? 150 - Math.abs(Math.sin(t / 140)) * 14 : 154;
  r(x, y, 3, 3, '#ffffff');
  r(176, 150, 4, 8, '#e5484d'); r(252, 150, 4, 8, '#222a36');
}

function archivador({ r }) {
  r(306, 66, 12, 52, '#8a94a6');
  for (let i = 0; i < 3; i++) { r(307, 68 + i * 17, 10, 15, '#b8c2d1'); r(310, 74 + i * 17, 4, 1, '#4b5566'); }
}

export const oficinaModerna = {
  id: 'oficina',
  nombre: 'Oficina',
  titulo: 'Oficina de Runly',
  zonas: { entrada: { x: 160, y: 172 }, leyendo: { x: 52, y: 92 }, escribiendo: { x: 66, y: 152 }, ejecutando: { x: 262, y: 138 }, esperando: { x: 218, y: 120 }, listo: { x: 166, y: 134 } },
  gato: { x: 36, y: 168 },
  papeles: { x: 40, y: 34 },
  luces: [[160, 30, 60, .6], [66, 96, 56, .9], [288, 70, 34, .6]],
  frases: { cafetera: '¡Hidratado! Voy volando', librero: '¡Se volaron las tarjetas!', cuadro: '¡Lo entregamos a producción!', impresora: 'Imprimiendo evidencias…', pelota: '¡Una partida rápida!' },
  duran: { impresora: 4000, pelota: 6000, librero: 2800 },
  tele: { x: 262, y: 6 },
  objetos: [
    { id: 'cuadro', nombre: 'Logo de la oficina', caja: [76, 16, 16, 16] },
    { id: 'librero', nombre: 'Pizarra de casos', caja: [10, 12, 62, 46] },
    { id: 'ventana', nombre: 'Ventanal', caja: [96, 4, 128, 52] },
    { id: 'reloj', nombre: 'Reloj', caja: [238, 10, 18, 18] },
    { id: 'escritorio', nombre: 'Puesto con dos pantallas', caja: [26, 86, 80, 56] },
    { id: 'cafetera', nombre: 'Dispensador de agua', caja: [141, 72, 18, 54] },
    { id: 'impresora', nombre: 'Impresora', caja: [112, 119, 28, 27] },
    { id: 'sofa', nombre: 'Puff de espera', caja: [194, 108, 48, 24] },
    { id: 'pelota', nombre: 'Mesa de ping-pong', caja: [176, 140, 80, 32] },
    { id: 'servidor', nombre: 'Servidor de pruebas', caja: [270, 34, 34, 92] },
    { id: 'archivador', nombre: 'Archivador de evidencias', caja: [306, 66, 12, 52] },
  ],
  textos: {
    impresora: '<p>Cada ejecución deja su evidencia.</p>',
    pelota: '<p>Descanso reglamentario del equipo QA.</p>',
    cuadro: '<p>El logo en la pared. ¡Fiesta!</p>',
    ventana: (deDia) => `<p>${deDia ? 'Amanece en la ciudad.' : 'Se encienden las luces de la ciudad.'}</p>`,
  },
  fondo(g, t, estado) {
    fondo(g, t, estado);
    pizarra(g, t, estado.activo('librero') ? 1 : -1);
    logo(g);
    reloj(g, t);
    g.planta(240, 66, false);
  },
  piezas(g, t, zona, estado) {
    return [
      { y: 74, dibujar: () => servidor(g, t, zona === 'ejecutando') },
      { y: 76, dibujar: () => archivador(g) },
      { y: 126, dibujar: () => dispensador(g, t, zona === 'listo' || estado.activo('cafetera')) },
      { y: 116, dibujar: () => puff(g) },
      { y: 142, dibujar: () => escritorio(g, t, zona === 'escribiendo') },
      { y: 146, dibujar: () => impresora(g, t, estado.activo('impresora')) },
      { y: 170, dibujar: () => pingPong(g, t, estado.activo('pelota')) },
    ];
  },
};
