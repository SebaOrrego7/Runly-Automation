function fondo({ r, azar }, t, { deDia, activo }) {
  r(0, 0, 320, 74, '#2f4a3f');
  for (let x = 0; x < 320; x += 12) r(x, 0, 1, 52, '#294238');
  r(0, 52, 320, 22, '#7a4a2c'); r(0, 52, 320, 2, '#a2693f');
  for (let x = 6; x < 320; x += 24) r(x, 57, 18, 13, '#6a3f25');
  r(168, 6, 78, 46, '#5c3a24'); r(171, 9, 72, 40, deDia ? '#bfe3ff' : '#18213f');
  r(171, 38, 72, 11, deDia ? '#9bbf8a' : '#1f2d33');
  if (deDia) r(228, 13, 8, 8, '#ffd34d');
  else { r(228, 13, 6, 6, '#fff2b0'); r(230, 13, 4, 4, '#18213f'); }
  if (activo('lluvia')) for (let i = 0; i < 26; i++) r(172 + azar(i) * 68, 10 + ((t / 6 + i * 17) % 36), 1, 3, '#8fc7ee');
  r(206, 9, 2, 40, '#5c3a24');
  for (let x = 168; x < 246; x += 10) { r(x, 4, 10, 8, (x - 168) % 20 ? '#f2efe9' : '#c0563f'); r(x + 2, 12, 6, 2, (x - 168) % 20 ? '#f2efe9' : '#c0563f'); }
  for (let y = 74; y < 180; y += 10) {
    for (let x = 0; x < 320; x += 20) r(x, y, 20, 10, (x / 20 + Math.floor(y / 10)) % 2 ? '#d9b98a' : '#8c5f3d');
  }
  r(0, 74, 320, 2, '#4a2e1a');
  [60, 150, 262].forEach((x) => {
    r(x, 0, 1, 10, '#1b1e26'); r(x - 5, 10, 11, 5, '#c99d4f'); r(x - 2, 15, 5, 2, '#fff2b0');
  });
}

function carta({ r }) {
  r(10, 10, 58, 42, '#8c5a33'); r(13, 13, 52, 36, '#1d2523');
  r(17, 16, 28, 3, '#f2efe9');
  for (let i = 0; i < 5; i++) { r(17, 23 + i * 5, 22 + ((i * 7) % 12), 1, '#cfd8d3'); r(54, 23 + i * 5, 6, 1, '#ffc43d'); }
}

function reloj({ r }, t) {
  r(268, 16, 18, 18, '#c99d4f'); r(270, 18, 14, 14, '#fffdf5');
  for (let i = 1; i < 6; i++) r(276.5 + Math.cos(t / 2000) * i, 24.5 + Math.sin(t / 2000) * i, 1, 1, '#c0392b');
  r(276, 20, 1, 5, '#2b1d2e');
}

function radio({ r }, t, sonando) {
  r(78, 38, 26, 14, '#a8442f'); r(80, 40, 12, 10, '#3d2618'); r(95, 41, 6, 3, '#ffd34d'); r(95, 46, 6, 2, '#f2efe9'); r(98, 30, 1, 8, '#b8bec9');
  if (!sonando) return;
  for (let i = 0; i < 4; i++) {
    const sube = (t / 40 + i * 13) % 30;
    const x = 80 + i * 8 + Math.sin(t / 180 + i) * 3;
    r(x, 36 - sube, 1, 5, '#ffe58a'); r(x - 2, 40 - sube, 3, 2, '#ffe58a'); r(x + 1, 36 - sube, 2, 1, '#ffe58a');
  }
}

function barra({ r, sombra }, t, haciendoCafe, sonando) {
  sombra(60, 136, 50, 4, .34);
  r(14, 112, 94, 24, '#7a4a2c'); r(12, 108, 98, 5, '#e8d8bd'); r(12, 112, 98, 1, '#b9a47f');
  for (let x = 18; x < 104; x += 14) r(x, 117, 10, 15, '#6a3f25');
  r(24, 84, 30, 24, '#c0392b'); r(24, 84, 30, 3, '#e05a4a'); r(28, 89, 22, 7, '#e6ebf2'); r(31, 99, 4, 3, '#4b5566'); r(43, 99, 4, 3, '#4b5566');
  r(30, 103, 6, 5, '#f2efe9'); r(42, 103, 6, 5, '#f2efe9');
  if (haciendoCafe) for (let i = 0; i < 4; i++) r(30 + i * 5 + Math.sin(t / 250 + i) * 1.5, 82 - ((t / 80 + i * 5) % 14), 1, 2, 'rgba(255,255,255,.75)');
  const suena = sonando ? Math.round(Math.sin(t / 45) * 2) : 0;
  r(66 + suena, 101, 12, 6, '#ffc43d'); r(69 + suena, 99, 6, 2, '#ffc43d'); r(71 + suena, 96, 2, 3, '#c99d4f'); r(64, 107, 16, 1, '#8a6d2a');
  if (sonando) { r(60, 96, 3, 1, '#fffbe0'); r(82, 96, 3, 1, '#fffbe0'); r(71, 90, 2, 3, '#fffbe0'); }
}

function vitrina({ r, sombra }, mordida) {
  sombra(136, 128, 24, 3, .3);
  r(116, 100, 40, 26, '#6a3f25'); r(118, 82, 36, 18, '#cfe8f2'); r(118, 82, 36, 1, '#ffffff'); r(118, 91, 36, 1, '#8aa5b3');
  const dulce = (x, y, color) => { r(x, y + 2, 8, 4, color); r(x + 1, y + 1, 6, 1, color); r(x + 2, y + 2, 1, 1, '#fff6ee'); };
  dulce(121, 84, '#e0a24a'); dulce(132, 84, '#c0563f'); if (!mordida) dulce(143, 84, '#8e5572');
  dulce(121, 93, '#d9714f'); dulce(132, 93, '#e0a24a'); dulce(143, 93, '#6e3f22');
}

function mesa({ r, sombra, disco }, t, activo, azar) {
  sombra(120, 168, 28, 4, .3);
  r(118, 152, 4, 16, '#3d2618'); r(108, 167, 24, 2, '#3d2618');
  disco(120, 150, 30, 7, '#a2693f'); disco(120, 148, 30, 7, '#c48a56');
  r(106, 128, 26, 17, '#4b5566'); r(108, 130, 22, 13, '#10241a'); r(103, 145, 32, 3, '#b8bec9');
  for (let i = 0; i < 3; i++) r(110, 132 + i * 4, activo ? 4 + Math.floor(azar(i + Math.floor(t / 350)) * 14) : 6 + i * 3, 1, activo ? ['#7cf29c', '#7cc7f2', '#ffc43d'][i] : '#2e5c40');
  r(138, 141, 7, 7, '#f2efe9'); r(145, 143, 2, 3, '#f2efe9'); r(139, 142, 5, 1, '#6e3f22');
}

function horno({ r, sombra }, t, activo) {
  sombra(286, 130, 24, 4, .34);
  r(266, 66, 40, 62, '#8a8f9c'); r(268, 68, 36, 12, '#4b5566');
  for (let i = 0; i < 3; i++) r(272 + i * 10, 72, 4, 4, activo && (Math.floor(t / 200) + i) % 3 === 0 ? '#ffb020' : '#c2c8d4');
  r(271, 85, 30, 26, '#222a36'); r(274, 88, 24, 20, activo ? '#ff8a2e' : '#3a2a22');
  if (activo) { r(278, 100, 16, 5, '#ffd34d'); r(280, 96 + Math.round(Math.sin(t / 120)), 12, 4, '#fff2b0'); }
  r(276, 98, 20, 2, '#6e4a33'); r(271, 114, 30, 2, '#c2c8d4'); r(272, 120, 28, 6, '#6b7484');
}

function sillon({ r, sombra }) {
  sombra(220, 134, 32, 4, .3);
  r(194, 100, 52, 22, '#8e5572'); r(194, 100, 52, 3, '#a8668a');
  r(190, 110, 8, 18, '#6f4159'); r(242, 110, 8, 18, '#6f4159');
  r(196, 118, 48, 10, '#a8668a'); r(196, 126, 48, 2, '#6f4159'); r(219, 119, 2, 8, '#8e5572');
  r(194, 128, 3, 4, '#3d2618'); r(243, 128, 3, 4, '#3d2618');
}

function revistero({ r }) {
  r(306, 88, 12, 36, '#6a3f25');
  for (let i = 0; i < 3; i++) { r(308, 91 + i * 11, 3, 8, '#c0563f'); r(311, 93 + i * 11, 3, 6, '#2e86ab'); r(314, 92 + i * 11, 3, 7, '#f4d35e'); }
}

export const cafe = {
  id: 'cafe',
  nombre: 'Work Café',
  titulo: 'Work Café',
  zonas: { entrada: { x: 168, y: 172 }, leyendo: { x: 42, y: 90 }, escribiendo: { x: 86, y: 164 }, ejecutando: { x: 258, y: 138 }, esperando: { x: 220, y: 122 }, listo: { x: 170, y: 144 } },
  gato: { x: 200, y: 164 },
  papeles: { x: 38, y: 30 },
  luces: [[60, 30, 52, .85], [150, 30, 52, .85], [262, 30, 52, .85], [286, 96, 30, .6]],
  frases: { cafetera: '¡Un espresso doble! Voy volando', librero: '¡Volaron los pedidos!', radio: '¡Esa canción me encanta!', campana: '¡Pedido listo!', vitrina: 'Ñam… un pastelito', lluvia: 'Escampa o llueve, yo sigo' },
  duran: { radio: 7000, campana: 1500, vitrina: 5000, lluvia: 12000 },
  tele: { x: 115, y: 14 },
  objetos: [
    { id: 'librero', nombre: 'Pizarra de casos', caja: [10, 10, 58, 42] },
    { id: 'radio', nombre: 'Radio', caja: [78, 30, 26, 22] },
    { id: 'lluvia', nombre: 'Lluvia en la ventana', caja: [208, 9, 38, 40] },
    { id: 'ventana', nombre: 'Ventana', caja: [168, 6, 40, 46] },
    { id: 'reloj', nombre: 'Reloj', caja: [268, 16, 18, 18] },
    { id: 'campana', nombre: 'Campana', caja: [62, 90, 20, 18] },
    { id: 'cafetera', nombre: 'Máquina de espresso', caja: [24, 82, 30, 26] },
    { id: 'vitrina', nombre: 'Vitrina de pasteles', caja: [116, 82, 40, 44] },
    { id: 'sofa', nombre: 'Sillón de espera', caja: [190, 100, 60, 32] },
    { id: 'escritorio', nombre: 'Mesa con laptop', caja: [90, 128, 60, 40] },
    { id: 'servidor', nombre: 'Horno de pruebas', caja: [266, 66, 40, 62] },
    { id: 'archivador', nombre: 'Revistero de evidencias', caja: [306, 88, 12, 36] },
  ],
  textos: {
    radio: '<p>Música para concentrarse.</p>',
    campana: '<p>Suena cuando algo está listo.</p>',
    vitrina: '<p>Premio por cada prueba en verde.</p>',
    lluvia: '<p>Un clima ideal para automatizar.</p>',
    ventana: (deDia) => `<p>${deDia ? 'El café abre sus puertas.' : 'Turno de noche en el café.'}</p>`,
  },
  fondo(g, t, estado) {
    fondo(g, t, estado);
    carta(g);
    radio(g, t, estado.activo('radio'));
    reloj(g, t);
    g.planta(252, 66, false);
  },
  piezas(g, t, zona, estado) {
    return [
      { y: 76, dibujar: () => horno(g, t, zona === 'ejecutando') },
      { y: 78, dibujar: () => revistero(g) },
      { y: 112, dibujar: () => sillon(g) },
      { y: 136, dibujar: () => barra(g, t, zona === 'listo' || estado.activo('cafetera'), estado.activo('campana')) },
      { y: 126, dibujar: () => vitrina(g, estado.activo('vitrina')) },
      { y: 168, dibujar: () => mesa(g, t, zona === 'escribiendo', g.azar) },
    ];
  },
};
