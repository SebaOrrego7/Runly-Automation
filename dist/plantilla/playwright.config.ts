import { defineConfig } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';
import { DIR_RESULTADOS_ALLURE } from './src/config/config';
import { TIMEOUT } from './src/pages/BasePage';
import { EN_VIVO, ejecutaSinVentana, opcionesDeLanzamiento } from './src/utilidades/navegador';

const headless = ejecutaSinVentana();

const carpetaDeTests = defineBddConfig({
  features: 'src/features/**/*.feature',
  steps: ['src/steps/**/*.ts', 'src/support/fixtures.ts'],
  outputDir: '.features-gen',
  missingSteps: process.env.PASOS_FALTANTES === 'fail-on-gen' ? 'fail-on-gen' : 'fail-on-run',
});

export default defineConfig({
  testDir: carpetaDeTests,
  outputDir: 'target/trazas',
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  globalSetup: './src/support/preparacion.ts',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'target/otros/playwright-report', open: 'never' }],
    ['allure-playwright', { resultsDir: DIR_RESULTADOS_ALLURE, detail: false }],
    ['./src/evidencia/reporterPdf.ts'],
    ['./src/evidencia/reporterUi.ts'],
  ],
  use: {
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    ignoreHTTPSErrors: true,
    actionTimeout: TIMEOUT,
    navigationTimeout: TIMEOUT,
    viewport: headless || process.env[EN_VIVO] ? { width: 1920, height: 1080 } : null,
    launchOptions: opcionesDeLanzamiento(headless),
  },
});
