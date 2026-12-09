import { esc } from './api.js';

const SECCIONES = /^(\s*)(Feature|Característica|Funcionalidad|Background|Antecedentes|Contexto|Scenario Outline|Scenario Template|Esquema del escenario|Scenario|Example|Escenario|Ejemplo|Examples|Scenarios|Ejemplos|Rule|Regla)(:)(.*)$/;
const PASOS = /^(\s*)(Given|When|Then|And|But|Dado|Dada|Dados|Dadas|Cuando|Entonces|Y|E|Pero|\*)(\s+)(.*)$/;

function resaltarTextoDePaso(texto) {
  return esc(texto)
    .replace(/&quot;(.*?)&quot;/g, '<span class="gh-texto">&quot;$1&quot;</span>')
    .replace(/&lt;([^&]+?)&gt;/g, '<span class="gh-param">&lt;$1&gt;</span>');
}

function resaltarTabla(linea) {
  return esc(linea).replace(/\|/g, '<span class="gh-borde">|</span>');
}

export function resaltarGherkin(texto, sinDefinir = new Set()) {
  let enDocstring = false;
  return texto.split('\n').map((linea) => {
    const limpia = linea.trim();
    if (limpia.startsWith('"""') || limpia.startsWith('```')) {
      enDocstring = !enDocstring;
      return `<span class="gh-docstring">${esc(linea)}</span>`;
    }
    if (enDocstring) return `<span class="gh-docstring">${esc(linea)}</span>`;
    if (limpia.startsWith('#')) return `<span class="gh-comentario">${esc(linea)}</span>`;
    if (limpia.startsWith('@')) return esc(linea).replace(/(@[^\s]+)/g, '<span class="gh-tag">$1</span>');
    if (limpia.startsWith('|')) return resaltarTabla(linea);
    const seccion = SECCIONES.exec(linea);
    if (seccion) {
      const [, sangria, palabra, dosPuntos, titulo] = seccion;
      return `${sangria}<span class="gh-seccion">${esc(palabra)}${dosPuntos}</span><span class="gh-titulo">${esc(titulo)}</span>`;
    }
    const paso = PASOS.exec(linea);
    if (paso) {
      const [, sangria, palabra, espacio, resto] = paso;
      const falta = sinDefinir.has(resto.trim());
      const cuerpo = `<span class="gh-paso">${esc(palabra)}</span>${espacio}${resaltarTextoDePaso(resto)}`;
      return `${sangria}${falta ? `<span class="gh-falta">${cuerpo}</span>` : cuerpo}`;
    }
    return esc(linea);
  }).join('\n');
}

export function editorGherkin(texto) {
  return `<div class="editor-gherkin">
    <div class="gh-numeros" aria-hidden="true"></div>
    <div class="gh-lienzo">
      <pre class="gh-resaltado" aria-hidden="true"><code></code></pre>
      <textarea id="texto-feature" spellcheck="false" wrap="off" autocapitalize="off" aria-label="Texto del escenario en Gherkin" aria-describedby="ayuda-gherkin">${esc(texto)}</textarea>
    </div>
  </div>
  <p class="texto-suave ayuda-gherkin" id="ayuda-gherkin">Tab agrega sangría · Enter mantiene la sangría · Ctrl+S guarda · Esc y luego Tab para salir del editor.
  Las líneas subrayadas en amarillo son pasos que faltan automatizar.</p>`;
}

export function conectarEditorGherkin(raiz, alCambiar, sinDefinirActual) {
  const area = raiz.querySelector('#texto-feature');
  const codigo = raiz.querySelector('.gh-resaltado code');
  const resaltado = raiz.querySelector('.gh-resaltado');
  const numeros = raiz.querySelector('.gh-numeros');
  let escapar = false;

  const pintar = () => {
    codigo.innerHTML = `${resaltarGherkin(area.value, sinDefinirActual())}\n`;
    const lineas = area.value.split('\n').length;
    if (numeros.childElementCount !== lineas) {
      numeros.innerHTML = Array.from({ length: lineas }, (_, indice) => `<span>${indice + 1}</span>`).join('');
    }
  };
  const sincronizar = () => {
    resaltado.scrollTop = area.scrollTop;
    resaltado.scrollLeft = area.scrollLeft;
    numeros.scrollTop = area.scrollTop;
  };
  const insertar = (contenido) => {
    area.setRangeText(contenido, area.selectionStart, area.selectionEnd, 'end');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  };

  area.addEventListener('input', () => {
    pintar();
    alCambiar(area.value);
  });
  area.addEventListener('scroll', sincronizar);
  area.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') {
      escapar = true;
      return;
    }
    if (evento.key === 'Tab' && !escapar && !evento.shiftKey) {
      evento.preventDefault();
      insertar('  ');
    } else if (evento.key === 'Enter' && !evento.ctrlKey && !evento.metaKey) {
      const inicioLinea = area.value.lastIndexOf('\n', area.selectionStart - 1) + 1;
      const sangria = /^\s*/.exec(area.value.slice(inicioLinea, area.selectionStart))[0];
      evento.preventDefault();
      insertar(`\n${sangria}`);
    }
    escapar = false;
  });

  pintar();
  return {
    repintar: pintar,
    insertarPaso(patron) {
      const finLinea = area.value.indexOf('\n', area.selectionEnd);
      const posicion = finLinea === -1 ? area.value.length : finLinea;
      area.setSelectionRange(posicion, posicion);
      insertar(`\n    And ${patron}`);
      area.focus();
    },
  };
}
