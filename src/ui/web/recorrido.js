import { icono, pintarIconos } from './iconos.js';

const DURACION = 6000;
const CLAVE = 'recorridoVisto';

const entra = (segundos, clase, contenido) => `<div class="rc-anima ${clase}" style="--d:${segundos}s">${contenido}</div>`;

const ESCENAS = [
  {
    titulo: 'Sube tu Excel',
    texto: 'Tal como lo tienes. Runly reconoce los casos y sus pasos.',
    escena: () => `${entra(0.15, 'rc-caer rc-archivo', `${icono('file-spreadsheet')}casos.xlsx`)}
      ${['Iniciar sesión', 'Reservar una sala', 'Clave incorrecta'].map((nombre, i) => entra(0.9 + i * 0.35, 'rc-subir rc-fila', `<code>CP00${i + 1}</code>${nombre}`)).join('')}
      ${entra(2.2, 'rc-pop rc-sello', `${icono('check')}3 casos listos`)}`,
  },
  {
    titulo: 'Revisa antes de gastar',
    texto: 'Las dudas y los datos que faltan salen aquí, no a mitad de camino.',
    escena: () => `${['ID del caso', 'Pasos', 'Resultado esperado'].map((nombre, i) => entra(0.3 + i * 0.35, 'rc-subir rc-fila', `<span class="rc-marca rc-anima rc-pop" style="--d:${0.7 + i * 0.35}s">${icono('check')}</span>${nombre}`)).join('')}
      ${entra(1.9, 'rc-subir rc-aviso', `${icono('circle-help')}Falta la clave de prueba`)}
      ${entra(3.2, 'rc-pop rc-sello', `${icono('check')}Respondida`)}`,
  },
  {
    titulo: 'Automatiza y míralo',
    texto: 'Claude recorre tu sistema y escribe la prueba. También puedes armarla a mano.',
    escena: () => `<div class="rc-ventana">
        <div class="rc-barra"><i></i><i></i><i></i></div>
        <div class="rc-pagina"><span class="rc-campo"></span><span class="rc-campo corto"></span>
          <span class="rc-boton">Reservar<span class="rc-foco rc-anima rc-pop" style="--d:1.5s"></span></span>
          <span class="rc-puntero rc-anima" style="--d:0.4s"></span>
          <span class="rc-destello rc-anima" style="--d:1.6s"></span></div>
      </div>
      ${["await this.click(this.reservar);", "await this.validarVisible(aviso);"].map((linea, i) => entra(2 + i * 0.35, 'rc-escribir rc-codigo', linea)).join('')}
      ${entra(3, 'rc-pop rc-sello', `${icono('check')}CP002 listo`)}`,
  },
  {
    titulo: 'Descarga la evidencia',
    texto: 'En PDF, Word, Excel o HTML, con el formato de Runly o con el tuyo.',
    escena: () => `<div class="rc-hoja rc-anima rc-subir" style="--d:0.2s">
        <b></b>${[0.7, 0.95, 1.2].map((d) => `<span class="rc-anima rc-escribir" style="--d:${d}s"></span>`).join('')}
        <div><em></em><em></em></div>
      </div>
      <div class="rc-formatos">${['PDF', 'Word', 'Excel', 'HTML'].map((formato, i) => entra(1.5 + i * 0.2, 'rc-pop rc-ficha', formato)).join('')}</div>`,
  },
];

export function recorridoVisto() {
  return localStorage.getItem(CLAVE) === 'true';
}

export function iniciarRecorrido() {
  if (document.querySelector('.recorrido')) return;
  const dialogo = document.createElement('dialog');
  dialogo.className = 'recorrido';
  dialogo.setAttribute('aria-labelledby', 'recorrido-titulo');
  dialogo.innerHTML = `<div class="rc-escenario" aria-hidden="true"></div>
    <div class="rc-tramos">${ESCENAS.map((escena, i) => `<button type="button" data-ir="${i}" aria-label="Paso ${i + 1}: ${escena.titulo}"><span></span></button>`).join('')}</div>
    <div class="rc-texto" aria-live="polite"><h2 id="recorrido-titulo"></h2><p></p></div>
    <div class="rc-acciones">
      <button type="button" class="boton boton-fantasma" data-accion="cerrar">Saltar</button>
      <button type="button" class="boton" data-accion="anterior">Atrás</button>
      <button type="button" class="boton boton-primario" data-accion="siguiente">Siguiente</button>
    </div>`;
  let indice = 0;
  let automatico = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let reloj = null;

  const mostrar = (nuevo) => {
    clearTimeout(reloj);
    indice = Math.max(0, Math.min(ESCENAS.length - 1, nuevo));
    const ultimo = indice === ESCENAS.length - 1;
    const escenario = dialogo.querySelector('.rc-escenario');
    escenario.innerHTML = `<div class="rc-escena">${ESCENAS[indice].escena()}</div>`;
    pintarIconos(escenario);
    dialogo.querySelector('h2').textContent = ESCENAS[indice].titulo;
    dialogo.querySelector('.rc-texto p').textContent = ESCENAS[indice].texto;
    dialogo.querySelectorAll('[data-ir]').forEach((tramo, i) => {
      tramo.className = i < indice ? 'hecho' : i > indice ? '' : automatico && !ultimo ? 'actual corriendo' : 'actual';
      if (i === indice) tramo.setAttribute('aria-current', 'step');
      else tramo.removeAttribute('aria-current');
    });
    dialogo.querySelector('[data-accion="anterior"]').hidden = indice === 0;
    dialogo.querySelector('[data-accion="siguiente"]').textContent = ultimo ? 'Empezar' : 'Siguiente';
    if (automatico && !ultimo) reloj = setTimeout(() => mostrar(indice + 1), DURACION);
  };
  const tomarControl = (nuevo) => {
    automatico = false;
    mostrar(nuevo);
  };

  dialogo.addEventListener('click', (evento) => {
    const tramo = evento.target.closest('[data-ir]');
    if (tramo) return tomarControl(Number(tramo.dataset.ir));
    const accion = evento.target.closest('[data-accion]')?.dataset.accion;
    if (accion === 'cerrar' || (accion === 'siguiente' && indice === ESCENAS.length - 1)) dialogo.close();
    else if (accion === 'siguiente') tomarControl(indice + 1);
    else if (accion === 'anterior') tomarControl(indice - 1);
  });
  dialogo.addEventListener('keydown', (evento) => {
    if (evento.key === 'ArrowRight') tomarControl(indice + 1);
    else if (evento.key === 'ArrowLeft') tomarControl(indice - 1);
  });
  dialogo.addEventListener('close', () => {
    clearTimeout(reloj);
    localStorage.setItem(CLAVE, 'true');
    dialogo.remove();
  });
  document.body.append(dialogo);
  mostrar(0);
  dialogo.showModal();
  dialogo.querySelector('[data-accion="siguiente"]').focus();
}
