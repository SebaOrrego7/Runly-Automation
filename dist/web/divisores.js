const CLAVE = 'runly-medidas';
const MINIMO_LADO = 240;
const entre = (valor, desde, hasta) => Math.max(desde, Math.min(hasta, valor));

function leer() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? {};
  } catch {
    return {};
  }
}

function crear(clase, nombre) {
  const divisor = document.createElement('span');
  divisor.className = `divisor divisor-${clase}`;
  divisor.tabIndex = 0;
  divisor.setAttribute('role', 'separator');
  divisor.setAttribute('aria-label', nombre);
  divisor.title = `${nombre}: arrastra para cambiar. Doble clic vuelve al original.`;
  return divisor;
}

export function activarDivisores(seccion) {
  const medidas = leer();
  const principal = seccion.querySelector('.zona-principal');
  const columna = seccion.querySelector('.lado-auto');
  const lado = crear('lado', 'Ancho de la columna lateral');
  const codigo = crear('codigo', 'Reparto entre navegador y código');
  principal.after(lado);
  principal.querySelector('.zona-codigo').before(codigo);

  const claveLado = () => (seccion.classList.contains('plan') ? 'plan' : seccion.classList.contains('tres') ? 'casos' : 'lado');
  const claveParte = () => (seccion.classList.contains('tres') ? 'parteTres' : 'parte');
  const alaIzquierda = () => columna.getBoundingClientRect().left < principal.getBoundingClientRect().left;
  const poner = (nombre, valor) => (valor ? seccion.style.setProperty(nombre, valor) : seccion.style.removeProperty(nombre));
  const aplicar = () => {
    poner('--ancho-lado', medidas.lado && `${medidas.lado}px`);
    poner('--ancho-plan', medidas.plan && `${medidas.plan}px`);
    poner('--ancho-casos', medidas.casos && `${medidas.casos}px`);
    const parte = medidas[claveParte()];
    poner('--parte-a', parte && `${parte}fr`);
    poner('--parte-b', parte && `${(1 - parte).toFixed(3)}fr`);
  };
  const guardar = () => localStorage.setItem(CLAVE, JSON.stringify(medidas));
  const fijarLado = (ancho) => {
    const total = seccion.offsetWidth;
    medidas[claveLado()] = Math.round(entre(ancho, MINIMO_LADO, Math.max(MINIMO_LADO, Math.min(total * 0.6, total - 420))));
    aplicar();
  };
  const fijarParte = (parte) => {
    medidas[claveParte()] = Number(entre(parte, 0.2, 0.8).toFixed(3));
    aplicar();
  };
  const acostado = () => codigo.offsetWidth > codigo.offsetHeight;
  const parteActual = () => {
    const caja = principal.getBoundingClientRect();
    const marca = codigo.getBoundingClientRect();
    return acostado() ? (marca.top - caja.top) / caja.height : (marca.left - caja.left) / caja.width;
  };

  const arrastrable = (divisor, mover, restaurar, tecla) => {
    let puntero = null;
    const soltar = () => {
      if (puntero === null) return;
      if (divisor.hasPointerCapture(puntero)) divisor.releasePointerCapture(puntero);
      puntero = null;
      divisor.classList.remove('arrastrando');
      guardar();
    };
    divisor.addEventListener('pointerdown', (evento) => {
      evento.preventDefault();
      if (puntero !== null) return;
      puntero = evento.pointerId;
      divisor.setPointerCapture(puntero);
      divisor.classList.add('arrastrando');
    });
    divisor.addEventListener('pointermove', (evento) => {
      if (evento.pointerId === puntero) mover(evento);
    });
    divisor.addEventListener('pointerup', soltar);
    divisor.addEventListener('pointercancel', soltar);
    divisor.addEventListener('lostpointercapture', soltar);
    window.addEventListener('blur', soltar);
    const original = () => {
      restaurar();
      aplicar();
      guardar();
    };
    divisor.addEventListener('dblclick', original);
    divisor.addEventListener('keydown', (evento) => {
      const sentido = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[evento.key];
      if (evento.key === 'Home') original();
      else if (sentido) {
        tecla(sentido);
        guardar();
      } else return;
      evento.preventDefault();
    });
  };

  const haciaLaDerecha = () => (alaIzquierda() ? 1 : -1);
  arrastrable(lado, (evento) => {
    const caja = seccion.getBoundingClientRect();
    const escala = caja.width / seccion.offsetWidth;
    const desde = alaIzquierda() ? evento.clientX - caja.left : caja.right - evento.clientX;
    fijarLado(desde / escala - 6);
  }, () => delete medidas[claveLado()], (sentido) => fijarLado(columna.offsetWidth + sentido * haciaLaDerecha() * 24));
  arrastrable(codigo, (evento) => {
    const caja = principal.getBoundingClientRect();
    fijarParte(acostado() ? (evento.clientY - caja.top) / caja.height : (evento.clientX - caja.left) / caja.width);
  }, () => delete medidas[claveParte()], (sentido) => fijarParte(parteActual() + sentido * 0.04));
  aplicar();
}
