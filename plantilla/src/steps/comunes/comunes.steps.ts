import { get } from '../../config/config';
import { ComunPage } from '../../pages/comunes/ComunPage';
import { Given, Then, When } from '../../support/fixtures';

Given('Voy a la página {string}', async ({ page, pdfReport }, direccion: string) => {
  await new ComunPage(page, pdfReport).irA(direccion);
});

When('Escribo {string} en el campo {string}', async ({ page, pdfReport }, valor: string, campo: string) => {
  await new ComunPage(page, pdfReport).escribir(valor, campo);
});

When('Escribo el dato {string} en el campo {string}', async ({ page, pdfReport }, clave: string, campo: string) => {
  await new ComunPage(page, pdfReport).escribir(get(clave), campo, `el dato ${clave}`);
});

When('Hago clic en {string}', async ({ page, pdfReport }, nombre: string) => {
  await new ComunPage(page, pdfReport).hacerClic(nombre);
});

When('Elijo {string} en la lista {string}', async ({ page, pdfReport }, opcion: string, lista: string) => {
  await new ComunPage(page, pdfReport).elegir(opcion, lista);
});

Then('Veo el texto {string}', async ({ page, pdfReport }, texto: string) => {
  await new ComunPage(page, pdfReport).verTexto(texto);
});

Then('No veo el texto {string}', async ({ page, pdfReport }, texto: string) => {
  await new ComunPage(page, pdfReport).noVerTexto(texto);
});
