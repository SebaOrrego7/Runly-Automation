const COLORES = ['#ff5b7e', '#ffd34d', '#3ddc84', '#4cc9f0', '#c77dff', '#ff8a2e'];

export const ACCIONES = [
  { id: 'pelota', nombre: 'Lanzar la pelota', frase: '¡La tengo!', turbo: true },
  { id: 'hueso', nombre: 'Dar un hueso', frase: '¡Ñam! Gracias', corazones: true },
  { id: 'bailar', nombre: 'Bailar', frase: '¡A bailar!', fiesta: true },
  { id: 'llamar', nombre: 'Llamarlo', frase: '¡Aquí estoy!', sitio: { x: 160, y: 170 } },
];

export const FRASES = {
  leyendo: ['Leyendo el caso con calma', '¿Qué debe verse al final?', 'Anoto cada paso'],
  escribiendo: ['Tecleando la prueba…', 'getByRole es mi favorito', 'Nada de XPath, prometido', 'Un nombre claro vale oro'],
  ejecutando: ['¡Que salga verde!', 'Mirando el navegador…', 'Cruzo las patitas'],
  esperando: ['Tengo una duda, ¿me ayudas?', 'Aquí te espero', '¿Seguimos?'],
  listo: ['¡Todo en verde!', '¿Otro caso?', 'Me gané un descanso'],
};

export function lugarAlAzar() {
  return { x: 40 + Math.random() * 240, y: 142 + Math.random() * 30 };
}

export function adornos(g, t, deDia) {
  for (let x = 0; x < 320; x += 4) g.r(x, 2 + Math.round(Math.abs(Math.sin(x / 26)) * 4), 4, 1, '#3a2a30');
  for (let i = 0; i < 20; i++) {
    const x = 6 + i * 16;
    const y = 3 + Math.round(Math.abs(Math.sin(x / 26)) * 4);
    const color = COLORES[i % COLORES.length];
    g.r(x, y, 3, 4, color);
    if ((Math.floor(t / 420) + i) % 3 === 0) g.disco(x + 1.5, y + 2, 6, 6, `${color}44`);
  }
  for (let i = 0; i < 4; i++) {
    const x = 160 + Math.sin(t / (2100 + i * 370) + i * 1.9) * 138;
    const y = 62 + Math.cos(t / (1500 + i * 290) + i) * 34;
    if (deDia) {
      const ala = Math.floor(t / 110 + i) % 2 ? 3 : 1;
      g.r(x - ala, y, ala, 3, COLORES[(i * 2) % COLORES.length]);
      g.r(x + 1, y, ala, 3, COLORES[(i * 2) % COLORES.length]);
      g.r(x, y, 1, 4, '#2b1d2e');
    } else if (Math.floor(t / 300 + i) % 4) {
      g.disco(x, y, 4, 4, 'rgba(216,255,106,.28)');
      g.r(x, y, 2, 2, '#e8ff8a');
    }
  }
}

export function juguete(g, t, paseo) {
  if (!paseo || paseo.llegado) return;
  const { x, y, id } = paseo;
  if (id === 'pelota') {
    const salto = Math.abs(Math.sin(t / 130)) * 6;
    g.sombra(x, y, 4, 1, .3);
    g.disco(x, y - 4 - salto, 4, 4, '#ff5b7e');
    g.r(x - 2, y - 7 - salto, 2, 2, '#ffd0da');
  } else if (id === 'hueso') {
    g.r(x - 5, y - 3, 10, 3, '#fff6e0');
    for (const dx of [-7, 4]) { g.r(x + dx, y - 5, 3, 3, '#fff6e0'); g.r(x + dx, y - 1, 3, 3, '#fff6e0'); }
  } else if (id === 'caminar') {
    g.disco(x, y, 6 + Math.sin(t / 120), 2, 'rgba(255,211,77,.7)');
  }
}

export function tele(g, t, { x, y }) {
  g.r(x + 2, y + 2, 32, 22, 'rgba(0,0,0,.28)');
  g.r(x, y, 32, 22, '#20202a');
  g.r(x + 2, y + 2, 28, 16, ['#2b1b5e', '#5e1b4a', '#0f4c5c'][Math.floor(t / 1400) % 3]);
  const paso = Math.floor(t / 180) % 20;
  g.r(x + 4 + paso, y + 8, 4, 3, '#ff5b7e');
  g.r(x + 3 + paso, y + 7 + (paso % 2), 1, 1, '#ff5b7e');
  g.r(x + 8 + paso, y + 11 - (paso % 2), 1, 1, '#ff5b7e');
  if (Math.floor(t / 500) % 2) { g.r(x + 13, y + 13, 6, 3, '#ffd34d'); }
  g.r(x + 25, y + 19, 2, 2, '#3ddc84');
  g.r(x + 5, y + 19, 8, 1, '#4a4a58');
}
