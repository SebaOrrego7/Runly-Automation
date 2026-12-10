const CADA = 4000;

const preguntas = (estado) => (estado.casos ?? []).filter((caso) => caso.pregunta).map((caso) => caso.id);

export function novedad(antes, ahora) {
  if (!antes || !ahora || antes.inicio !== ahora.inicio) return null;
  const nueva = preguntas(ahora).find((id) => !preguntas(antes).includes(id));
  if (nueva) return { titulo: `Claude tiene una pregunta sobre ${nueva}`, texto: ahora.casos.find((caso) => caso.id === nueva).pregunta.texto };
  if (ahora.pausa && ahora.pausa !== antes.pausa) return { titulo: 'La automatización está en pausa', texto: ahora.pausa };
  if (!antes.enCurso || ahora.enCurso) return null;
  const listos = ahora.casos.filter((caso) => caso.estado === 'listo').length;
  const fallos = ahora.casos.filter((caso) => caso.estado === 'fallo').length;
  return { titulo: `Terminó ${ahora.requerimiento}`, texto: `${listos} ${listos === 1 ? 'listo' : 'listos'}, ${fallos} con falla` };
}

export function iniciarAvisos() {
  let anterior = null;
  let tituloLimpio = '';
  const limpiar = () => {
    if (document.hidden || !tituloLimpio) return;
    document.title = tituloLimpio;
    tituloLimpio = '';
  };
  const avisar = ({ titulo, texto }) => {
    if (!document.hidden) return;
    tituloLimpio ||= document.title;
    document.title = `● ${titulo}`;
    if (window.Notification?.permission !== 'granted') return;
    const notificacion = new Notification(titulo, { body: texto.slice(0, 180), tag: 'runly' });
    notificacion.onclick = () => window.focus();
  };
  document.addEventListener('visibilitychange', limpiar);
  document.addEventListener('click', () => {
    if (anterior?.enCurso && window.Notification?.permission === 'default') void Notification.requestPermission();
  });
  const revisar = async () => {
    try {
      const respuesta = await fetch('/api/automatizacion');
      if (respuesta.ok) {
        const { automatizacion } = await respuesta.json();
        const aviso = novedad(anterior, automatizacion);
        anterior = automatizacion;
        if (aviso) avisar(aviso);
      }
    } catch {
      anterior = null;
    }
    setTimeout(revisar, CADA);
  };
  void revisar();
}
