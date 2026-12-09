const oyentes = new Set();

export const vivo = {
  ejecutando: false,
  total: 0,
  terminados: 0,
  resultado: null,
  escenarios: new Map(),
  orden: [],
  consola: '',
};

function reiniciar() {
  vivo.total = 0;
  vivo.terminados = 0;
  vivo.resultado = null;
  vivo.escenarios = new Map();
  vivo.orden = [];
  vivo.celebrado = false;
}

function aplicar(evento) {
  if (evento.tipo === 'inicio') {
    reiniciar();
    vivo.total = evento.total;
  } else if (evento.tipo === 'escenario') {
    const escenario = vivo.escenarios.get(evento.id) ?? { pasos: new Map(), raices: [] };
    Object.assign(escenario, {
      id: evento.id, titulo: evento.titulo, ejemplo: evento.ejemplo, rutaFeature: evento.rutaFeature,
      estado: evento.estado === 'inicio' ? 'en curso' : evento.resultado, error: evento.error ?? escenario.error,
    });
    if (!vivo.escenarios.has(evento.id)) {
      vivo.escenarios.set(evento.id, escenario);
      vivo.orden.push(evento.id);
    }
    if (evento.estado === 'fin') vivo.terminados += 1;
  } else if (evento.tipo === 'paso') {
    const escenario = vivo.escenarios.get(evento.idEscenario);
    if (!escenario) return;
    const paso = escenario.pasos.get(evento.idPaso) ?? { id: evento.idPaso, hijos: [], titulo: evento.titulo };
    if (!escenario.pasos.has(evento.idPaso)) {
      escenario.pasos.set(evento.idPaso, paso);
      const padre = evento.padre ? escenario.pasos.get(evento.padre) : null;
      (padre ? padre.hijos : escenario.raices).push(paso.id);
    }
    Object.assign(paso, {
      estado: evento.estado === 'inicio' ? 'en curso' : evento.resultado,
      error: evento.error, captura: evento.captura ?? paso.captura, inicio: paso.inicio ?? evento.hora,
      fin: evento.estado === 'fin' ? evento.hora : undefined,
    });
  } else if (evento.tipo === 'fin') {
    vivo.resultado = evento.resultado;
  } else if (evento.tipo === 'consola') {
    vivo.consola = (vivo.consola + evento.texto).slice(-60000);
  } else if (evento.tipo === 'proceso') {
    vivo.ejecutando = evento.estado === 'inicio';
    if (evento.estado === 'inicio') {
      reiniciar();
      vivo.consola = '';
    }
  }
}

export function conectarEventos() {
  const fuente = new EventSource('/api/eventos');
  fuente.onmessage = (mensaje) => {
    const evento = JSON.parse(mensaje.data);
    if (evento.tipo === 'historial') {
      reiniciar();
      for (const anterior of evento.eventos) aplicar(anterior);
      vivo.ejecutando = evento.ejecutando;
      vivo.celebrado = true;
      for (const escenario of vivo.escenarios.values()) for (const paso of escenario.pasos.values()) paso.animado = true;
    } else {
      aplicar(evento);
    }
    for (const oyente of oyentes) oyente(evento);
  };
  let aviso = null;
  fuente.onerror = () => {
    clearTimeout(aviso);
    aviso = setTimeout(() => document.getElementById('apagado').hidden = false, 3000);
  };
  fuente.onopen = () => {
    clearTimeout(aviso);
    document.getElementById('apagado').hidden = true;
  };
}

export function escuchar(oyente) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}
