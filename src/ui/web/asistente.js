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
  const codigo = '<div class="fila-codigo"><input type="text" data-codigo aria-label="Código" placeholder="Código" autocomplete="off" spellcheck="false"><button class="boton boton-primario" type="button" data-entrar>Entrar</button></div>';
  if (estado.acceso === 'esperando' && estado.privada) {
    return `<div class="esperando-acceso">
      <p class="estado-asistente">${spinner('chico')}Entra con la otra cuenta en la ventana privada que se abrió y pega aquí el código.</p>
      ${codigo}
      <div class="acciones"><button class="boton boton-secundario" type="button" data-copiar="${esc(estado.enlace)}">${icono('copy')}Copiar enlace</button>
      <button class="boton boton-fantasma" type="button" data-accion="cancelar">Cancelar</button></div>
    </div>`;
  }
  if (estado.acceso === 'esperando') {
    return `<div class="esperando-acceso">
      <p class="estado-asistente">${spinner('chico')}Termina de entrar en el navegador que se abrió.</p>
      <details class="otra-forma">
        <summary>¿Otra cuenta o no se abrió?</summary>
        <p class="texto-suave">Copia el enlace, ábrelo en una ventana privada y pega aquí el código que te den.</p>
        <div class="acciones"><button class="boton boton-secundario" type="button" data-copiar="${esc(estado.enlace)}">${icono('copy')}Copiar enlace</button></div>
        ${codigo}
      </details>
      <div class="acciones"><button class="boton boton-fantasma" type="button" data-accion="cancelar">Cancelar</button></div>
    </div>`;
  }
  const fallo = estado.acceso === 'fallo' ? `<p class="estado-asistente">${icono('triangle-alert')}No se pudo iniciar sesión. Intenta de nuevo.</p>` : '';
  if (!estado.sesion) {
    return `${fallo}<p class="estado-asistente">${icono('circle-dashed')}Falta iniciar sesión con tu cuenta de Claude.</p>
      <div class="acciones"><button class="boton boton-primario" type="button" data-accion="iniciar">${icono('user-round')}Iniciar sesión</button>
      <button class="boton boton-fantasma" type="button" data-accion="iniciar" data-otra>Usar otra cuenta</button></div>`;
  }
  return `${fallo}<p class="estado-asistente conectado">${icono('circle-check')}Conectado${estado.cuenta ? ` como <strong>${esc(estado.cuenta)}</strong>` : ''}</p>
    <p class="texto-suave nota-cuenta">La cuenta es la de Claude Code en todo este equipo.</p>
    <div class="acciones">
      <button class="boton boton-secundario" type="button" data-accion="iniciar" data-otra>${icono('user-round')}Cambiar de cuenta</button>
      <button class="boton boton-fantasma" type="button" data-accion="cerrar">${icono('log-out')}Cerrar sesión</button>
      <button class="boton boton-primario boton-grande" type="button" data-elegir-modo="claude">Continuar${icono('arrow-right')}</button>
    </div>`;
}

export function elegirAsistente({ cuenta = false } = {}) {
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
    let instalando = false;
    const panel = dialogo.querySelector('#panel-claude');

    async function revisar() {
      try {
        const estado = await api('GET', '/api/asistente');
        if (estado.instalado) instalando = false;
        const esperando = estado.acceso === 'esperando';
        if (!(esperando && panel.querySelector('.esperando-acceso'))) {
          panel.innerHTML = estadoClaude(estado);
          pintarIconos(panel);
        }
        clearInterval(sondeo);
        sondeo = esperando || instalando ? setInterval(revisar, 3000) : null;
      } catch (error) {
        panel.innerHTML = `<p class="estado-asistente">${icono('triangle-alert')}${esc(error.message)}</p>`;
      }
    }

    function cerrar(modo, elegido = modo) {
      clearInterval(sondeo);
      if (panel.querySelector('.esperando-acceso')) api('POST', '/api/asistente', { accion: 'cancelar' }).catch(() => undefined);
      localStorage.setItem(CLAVE, modo);
      dialogo.close();
      dialogo.remove();
      resolver(elegido);
    }

    dialogo.addEventListener('cancel', (evento) => {
      evento.preventDefault();
      cerrar(modoAsistente() ?? 'manual', null);
    });
    dialogo.addEventListener('click', async (evento) => {
      const opcion = evento.target.closest('[data-opcion-modo]');
      const elegir = evento.target.closest('[data-elegir-modo]');
      const accion = evento.target.closest('[data-accion]');
      if (evento.target.closest('[data-cerrar]')) cerrar(modoAsistente() ?? 'manual', null);
      if (elegir) cerrar(elegir.dataset.elegirModo);
      if (opcion) {
        dialogo.querySelectorAll('.opcion-grande').forEach((boton) => boton.setAttribute('aria-pressed', String(boton === opcion)));
        panel.hidden = false;
        panel.innerHTML = estadoClaude(null);
        await revisar();
      }
      const copiar = evento.target.closest('[data-copiar]');
      if (copiar) {
        await navigator.clipboard.writeText(copiar.dataset.copiar);
        avisar('Enlace copiado.', 'ok');
      }
      if (evento.target.closest('[data-entrar]')) {
        try {
          await api('POST', '/api/asistente', { accion: 'codigo', codigo: panel.querySelector('[data-codigo]').value });
          avisar('Revisando el código…', 'ok');
        } catch (error) {
          avisar(error.message, 'falla');
        }
      }
      if (accion) {
        const nombre = accion.dataset.accion;
        await conCarga(accion, { cerrar: 'Cerrando…', cancelar: 'Cancelando…' }[nombre] ?? 'Abriendo…', async () => {
          try {
            await api('POST', '/api/asistente', { accion: nombre, otra: accion.dataset.otra !== undefined });
            if (nombre === 'instalar') {
              instalando = true;
              avisar('Se abrió una ventana que instala Claude. Esta pantalla se actualiza sola.', 'ok');
            }
          } catch (error) {
            avisar(error.message, 'falla');
          }
        });
        panel.innerHTML = '';
        await revisar();
      }
    });
    dialogo.showModal();
    if (cuenta) dialogo.querySelector('[data-opcion-modo="claude"]').click();
  });
}
