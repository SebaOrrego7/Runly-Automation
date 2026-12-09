import assert from 'node:assert/strict';
import { test } from 'node:test';
// @ts-expect-error módulo del navegador sin tipos
import { resaltarGherkin } from '../ui/web/gherkin.js';

test('el resaltado colorea palabras clave, tags, textos, parámetros y pasos sin definir', () => {
  const texto = '@CP001 @R1\nFeature: Carga\n  #npm test\n  Escenario: Uno\n    Dado que ingreso "a<b>" con <rut>\n    Y falta esto\n    | rut |';
  const html = resaltarGherkin(texto, new Set(['falta esto']));
  assert.match(html, /<span class="gh-tag">@CP001<\/span> <span class="gh-tag">@R1<\/span>/);
  assert.match(html, /<span class="gh-seccion">Feature:<\/span>/);
  assert.match(html, /<span class="gh-comentario">  #npm test<\/span>/);
  assert.match(html, /<span class="gh-seccion">Escenario:<\/span>/);
  assert.match(html, /<span class="gh-texto">&quot;a<span class="gh-param">&lt;b&gt;<\/span>&quot;<\/span>/);
  assert.match(html, /<span class="gh-param">&lt;rut&gt;<\/span>/);
  assert.match(html, /<span class="gh-falta"><span class="gh-paso">Y<\/span> falta esto<\/span>/);
  assert.match(html, /<span class="gh-borde">\|<\/span> rut <span class="gh-borde">\|<\/span>/);
  assert.equal(resaltarGherkin('<script>').includes('<script>'), false);
});
