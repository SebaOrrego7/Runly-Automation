import { api, avisar, conCarga, esc, spinner } from './api.js';
import { icono, pintarIconos } from './iconos.js';
import { esExistente } from './proyecto.js';

const CLAVE = 'modoAsistente';

export function modoAsistente() {
  return localStorage.getItem(CLAVE);
}

export function usarManualPorDefecto() {
  if (!modoAsistente()) localStorage.setItem(CLAVE, 'manual');
}

export function conClaude() {
  return modoAsistente() === 'claude';
}

function estadoClaude(estado) {
  if (!estado) return `<p class="estado-asistente">${spinner('chico')}Buscando Claude en este equipo…</p>`;
  if (!estado.instalado) {
    return `<p class="estado-asistente">${icono('circle-dashed')}Claude no está instalado en este equipo.</p>
      <button class="boton boton-primario" type="button" data-accion="instalar">${icono('arrow-down')}Instalar Claude</button>`;
  }
  if (!estado.sesion) {
    return `<p class="estado-asistente">${icono('circle-dashed')}Falta iniciar sesión con tu cuenta de Claude.</p>
      <button class="boton boton-primario" type="button" data-accion="iniciar">${icono('user-round')}Iniciar sesión</button>`;
  }
  return `<p class="estado-asistente conectado">${icono('circle-check')}Conectado${estado.cuenta ? ` como <strong>${esc(estado.cuenta)}</strong>` : ''}</p>
    <div class="acciones">
      <button class="boton boton-fantasma" type="button" data-accion="cerrar">${icono('log-out')}Cerrar sesión</button>
      <button class="boton boton-primario boton-grande" type="button" data-elegir-modo="claude">Continuar${icono('arrow-right')}</button>
    </div>`;
}

export function elegirAsistente() {
  return new Promise((resolver) => {
    const dialogo = document.createElement('dialog');
    dialogo.className = 'dialogo-asistente';
    dialogo.setAttribute('aria-labelledby', 'titulo-asistente');
    dialogo.innerHTML = `<button class="boton-icono cerrar-dialogo" type="button" data-cerrar aria-label="Cerrar" autofocus>${icono('x')}</button>
      <h2 id="titulo-asistente">¿Cómo quieres trabajar?</h2>
      <div class="dos-opciones opciones-asistente">
        <button class="opcion-grande" type="button" data-opcion-modo="claude">
          <span class="opcion-icono">${icono('sparkles')}</span><strong>Con Claude</strong>
          <span class="texto-suave">Automatiza los casos solo, con tu cuenta.</span>
        </button>
        <button class="opcion-grande" type="button" data-elegir-modo="manual">
          <span class="opcion-icono">${icono('pencil')}</span><strong>Sin asistente</strong>
          <span class="texto-suave">${esExistente() ? 'Armas cada prueba en pantalla con los pasos y métodos de tu proyecto. No gasta tokens.' : 'Escribes los escenarios tú.'}</span>
        </button>
      </div>
      <div class="panel-claude" id="panel-claude" hidden></div>`;
    document.body.append(dialogo);
    let sondeo = null;
    const panel = dialogo.querySelector('#panel-claude');

    async function revisar() {
      try {
        const estado = await api('GET', '/api/asistente');
        panel.innerHTML = estadoClaude(estado);
        pintarIconos(panel);
        if (estado.sesion) {
          clearInterval(sondeo);
          sondeo = null;
        }
      } catch (error) {
        panel.innerHTML = `<p class="estado-asistente">${icono('triangle-alert')}${esc(error.message)}</p>`;
      }
    }

    function cerrar(modo) {
      clearInterval(sondeo);
      localStorage.setItem(CLAVE, modo);
      dialogo.close();
      dialogo.remove();
      resolver(modo);
    }

    dialogo.addEventListener('cancel', (evento) => {
      evento.preventDefault();
      cerrar(modoAsistente() ?? 'manual');
    });
    dialogo.addEventListener('click', async (evento) => {
      const opcion = evento.target.closest('[data-opcion-modo]');
      const elegir = evento.target.closest('[data-elegir-modo]');
      const accion = evento.target.closest('[data-accion]');
      if (evento.target.closest('[data-cerrar]')) cerrar(modoAsistente() ?? 'manual');
      if (elegir) cerrar(elegir.dataset.elegirModo);
      if (opcion) {
        dialogo.querySelectorAll('.opcion-grande').forEach((boton) => boton.setAttribute('aria-pressed', String(boton === opcion)));
        panel.hidden = false;
        panel.innerHTML = estadoClaude(null);
        await revisar();
      }
      if (accion) {
        await conCarga(accion, accion.dataset.accion === 'cerrar' ? 'Cerrando…' : 'Abriendo…', async () => {
          try {
            await api('POST', '/api/asistente', { accion: accion.dataset.accion });
            if (accion.dataset.accion !== 'cerrar') {
              avisar(accion.dataset.accion === 'instalar' ? 'Se abrió una ventana que instala Claude. Esta pantalla se actualiza sola.' : 'Se abrió una ventana: inicia sesión en el navegador y vuelve aquí.', 'ok');
              clearInterval(sondeo);
              sondeo = setInterval(revisar, 3000);
            }
          } catch (error) {
            avisar(error.message, 'falla');
          }
        });
        await revisar();
      }
    });
    dialogo.showModal();
  });
}
