import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  casosDesdeHoja, detectarColumnas, estadoDelCaso, nombreLegible, requerimientoDelNombre, urlsDeFilas,
  type CasoExcel, type EscenarioEnDisco,
} from '../ui/servidor/planilla';

const caso: CasoExcel = { id: 'CP001', nombre: 'Cargar nómina', pasos: '', esperado: '' };

function escenario(cambios: Partial<EscenarioEnDisco> = {}): EscenarioEnDisco {
  return { rutaFeature: 'R100/carga/carga.feature', titulo: 'Cargar nómina', tags: ['@CP001', '@R100'], pasosSinDefinir: 0, ...cambios };
}

test('el requerimiento se toma del nombre del archivo', () => {
  assert.equal(requerimientoDelNombre('R100_NotificacionRechazosBancarios.xlsx'), 'R100');
  assert.equal(requerimientoDelNombre('r2000-casos.xlsx'), 'R2000');
  assert.equal(requerimientoDelNombre('casos.xlsx'), 'casos');
});

test('el nombre legible sale del archivo sin prefijo ni requerimiento', () => {
  assert.equal(nombreLegible('R100_NotificacionRechazosBancarios.xlsx'), 'Notificacion Rechazos Bancarios');
  assert.equal(nombreLegible('R2000.xlsx'), '');
});

test('las columnas se detectan por el encabezado sin importar mayúsculas ni tildes', () => {
  assert.deepEqual(detectarColumnas([['A', 'ID'], ['B', 'Nombre Caso'], ['C', 'Pasos'], ['D', 'Resultado Esperado']]),
    { id: 'A', nombre: 'B', pasos: 'C', esperado: 'D' });
  assert.deepEqual(detectarColumnas([['B', 'N° Caso'], ['C', 'DESCRIPCIÓN'], ['F', 'Paso a paso'], ['G', 'Esperado']]),
    { id: 'B', nombre: 'C', pasos: 'F', esperado: 'G' });
  assert.deepEqual(detectarColumnas([['A', 'Fecha'], ['B', 'Responsable']]), {});
});

test('los casos se leen desde la fila de encabezados en adelante', () => {
  const filas = [
    { numero: 1, celdas: [['A', 'Plan de pruebas R100']] as Array<[string, string]> },
    { numero: 3, celdas: [['A', 'ID'], ['B', 'Nombre'], ['C', 'Pasos'], ['D', 'Resultado esperado']] as Array<[string, string]> },
    { numero: 4, celdas: [['A', 'CP001'], ['B', 'Cargar nómina'], ['C', '1. Ingresar'], ['D', 'Carga OK']] as Array<[string, string]> },
    { numero: 5, celdas: [['B', 'fila sin id']] as Array<[string, string]> },
    { numero: 6, celdas: [['A', 'CP002'], ['B', 'Validar formato']] as Array<[string, string]> },
  ];
  const { columnas, casos } = casosDesdeHoja(filas);
  assert.deepEqual(columnas, { id: 'A', nombre: 'B', pasos: 'C', esperado: 'D' });
  assert.deepEqual(casos, [
    { id: 'CP001', nombre: 'Cargar nómina', pasos: '1. Ingresar', esperado: 'Carga OK' },
    { id: 'CP002', nombre: 'Validar formato', pasos: '', esperado: '' },
  ]);
});

test('las columnas guardadas por el usuario tienen prioridad', () => {
  const filas = [
    { numero: 1, celdas: [['A', 'Código'], ['B', 'Detalle']] as Array<[string, string]> },
    { numero: 2, celdas: [['A', 'CP009'], ['B', 'Algo']] as Array<[string, string]> },
  ];
  const { casos } = casosDesdeHoja(filas, { id: 'A', nombre: 'B' });
  assert.deepEqual(casos, [{ id: 'CP009', nombre: 'Algo', pasos: '', esperado: '' }]);
});

test('sin escenario con su tag el caso queda sin escenario', () => {
  assert.equal(estadoDelCaso(caso, [escenario({ tags: ['@CP002'] })], {}), 'sin escenario');
});

test('los tags especiales tienen su propio estado', () => {
  assert.equal(estadoDelCaso(caso, [escenario({ tags: ['@CP001', '@NoAutomatizable'] })], {}), 'no automatizable');
  assert.equal(estadoDelCaso(caso, [escenario({ tags: ['@CP001', '@DefectoConocido'] })], {}), 'defecto conocido');
});

test('un paso sin definir deja el caso por automatizar', () => {
  assert.equal(estadoDelCaso(caso, [escenario({ pasosSinDefinir: 1 })], {}), 'falta automatizar');
});

test('el último resultado define si pasó, falló o está sin ejecutar', () => {
  const clave = 'R100/carga/carga.feature › Cargar nómina';
  assert.equal(estadoDelCaso(caso, [escenario()], {}), 'sin ejecutar');
  assert.equal(estadoDelCaso(caso, [escenario()], { [clave]: { resultado: 'passed', fecha: 'x' } }), 'pasó');
  assert.equal(estadoDelCaso(caso, [escenario()], { [clave]: { resultado: 'failed', fecha: 'x' } }), 'falló');
  assert.equal(estadoDelCaso(caso, [escenario()], { [clave]: { resultado: 'timedOut', fecha: 'x' } }), 'falló');
});

test('un caso con varios escenarios pasa solo si todos pasaron', () => {
  const segundo = escenario({ titulo: 'Cargar nómina (xls)' });
  const resultados = { 'R100/carga/carga.feature › Cargar nómina': { resultado: 'passed', fecha: 'x' } };
  assert.equal(estadoDelCaso(caso, [escenario(), segundo], resultados), 'sin ejecutar');
});

test('una planilla con leyenda arriba, columnas parecidas y un caso en varias filas se lee bien', () => {
  const fila = (numero: number, celdas: Array<[string, string]>) => ({ numero, celdas });
  const filas = [
    fila(1, [['D', 'Nomenclatura'], ['G', 'Evento'], ['H', 'Categorización de Errores']]),
    fila(2, [['D', 'EL'], ['E', 'Error Leve'], ['G', 'FLL'], ['H', 'Falla']]),
    fila(13, [['M', '1º ITERACION']]),
    fila(14, [['B', 'Escenario'], ['C', 'Caso Prueba Crítico'], ['D', 'ID Caso de pruebas'], ['E', 'Descripción Caso de Prueba'],
      ['F', 'Pre-requisito'], ['G', 'N° Paso'], ['H', 'Pasos de Prueba'], ['I', 'Resultado Esperado'], ['J', 'Datos de Entrada']]),
    fila(15, [['B', 'Normal'], ['C', 'SI'], ['D', 'C001'], ['E', 'Subir el archivo.'], ['G', '1'], ['H', 'Ingresar al portal.'], ['I', 'Se despliega el inicio.'], ['J', 'URL del portal']]),
    fila(16, [['G', '2'], ['H', 'Iniciar sesión.'], ['I', 'Se inicia sesión.'], ['J', 'Usuario: 11111111-1 Clave: prueba']]),
    fila(17, [['B', 'Normal'], ['C', 'NO'], ['D', 'C002'], ['E', 'Validar formato'], ['G', '1'], ['H', 'Subir archivo.'], ['I', 'Se valida.']]),
    fila(19, [['C', 'Total Casos'], ['D', '2']]),
  ];
  const { columnas, casos } = casosDesdeHoja(filas);
  assert.deepEqual(columnas, { id: 'D', nombre: 'E', pasos: 'H', esperado: 'I', datos: 'J' });
  assert.deepEqual(casos, [
    { id: 'C001', nombre: 'Subir el archivo.', pasos: '1. Ingresar al portal.\n2. Iniciar sesión.', esperado: '1. Se despliega el inicio.\n2. Se inicia sesión.', datos: '1. URL del portal\n2. Usuario: 11111111-1 Clave: prueba' },
    { id: 'C002', nombre: 'Validar formato', pasos: '1. Subir archivo.', esperado: '1. Se valida.' },
  ]);
});

test('una hoja que no es la tabla de casos no se confunde con encabezados', () => {
  const filas = [
    { numero: 6, celdas: [['B', 'MINUTA DE CERTIFICACIÓN']] as Array<[string, string]> },
    { numero: 12, celdas: [['B', 'ID PROYECTO'], ['C', 'R100']] as Array<[string, string]> },
    { numero: 26, celdas: [['C', 'Nombre'], ['D', 'Firma']] as Array<[string, string]> },
  ];
  assert.deepEqual(casosDesdeHoja(filas).casos, []);
});

test('las URLs del Excel salen de la más repetida a la menos, sin duplicados', () => {
  const filas = [
    { numero: 1, celdas: [['F', 'Acceso: http://portal/login.jsf'], ['J', 'http://otro:8080/app.jsp']] as Array<[string, string]> },
    { numero: 2, celdas: [['F', 'http://portal/login.jsf'], ['H', 'Ir a https://otro2/x.']] as Array<[string, string]> },
  ];
  assert.deepEqual(urlsDeFilas(filas), ['http://portal/login.jsf', 'http://otro:8080/app.jsp', 'https://otro2/x']);
});

test('lee Acción y Resultado esperado cuando vienen como subtítulos', () => {
  const filas = [
    { numero: 1, celdas: [['A', 'N°'], ['E', 'Título del caso de prueba'], ['G', 'Pasos del caso de prueba']] },
    { numero: 2, celdas: [['G', 'Acción'], ['H', 'Resultado esperado']] },
    { numero: 3, celdas: [['A', '1'], ['E', 'Ingreso'], ['G', 'Entrar'], ['H', 'Se ve el inicio']] },
    { numero: 4, celdas: [['A', '2'], ['E', 'Salida'], ['G', 'Salir'], ['H', 'Se cierra']] },
  ] as Parameters<typeof casosDesdeHoja>[0];
  const { columnas, casos } = casosDesdeHoja(filas);
  assert.equal(columnas.esperado, 'H');
  assert.deepEqual(casos.map((caso) => caso.esperado), ['Se ve el inicio', 'Se cierra']);
  assert.deepEqual(casosDesdeHoja(filas, { filaInicio: '4' }).casos.map((caso) => caso.id), ['CP002']);
});

test('sin columna de ID numera los casos y junta las filas de pasos', () => {
  const filas = [
    { numero: 1, celdas: [['A', 'Nombre'], ['B', 'Pasos'], ['C', 'Resultado esperado']] as Array<[string, string]> },
    { numero: 2, celdas: [['A', 'Entrar'], ['B', 'Abrir'], ['C', 'Ve el ingreso']] as Array<[string, string]> },
    { numero: 3, celdas: [['B', 'Ingresar']] as Array<[string, string]> },
    { numero: 4, celdas: [['A', 'Salir'], ['B', 'Cerrar']] as Array<[string, string]> },
  ];

  assert.deepEqual(casosDesdeHoja(filas).casos, [
    { id: 'CP001', nombre: 'Entrar', pasos: 'Abrir\nIngresar', esperado: 'Ve el ingreso' },
    { id: 'CP002', nombre: 'Salir', pasos: 'Cerrar', esperado: '' },
  ]);
});

test('con encabezados desconocidos basta elegir las columnas, y se puede quitar el ID detectado', () => {
  const filas = [
    { numero: 1, celdas: [['A', 'Que probar'], ['B', 'Como']] as Array<[string, string]> },
    { numero: 2, celdas: [['A', 'Entrar al sitio'], ['B', 'abrir']] as Array<[string, string]> },
  ];

  assert.deepEqual(casosDesdeHoja(filas).casos, []);
  assert.deepEqual(casosDesdeHoja(filas, { nombre: 'A', pasos: 'B' }).casos, [{ id: 'CP001', nombre: 'Entrar al sitio', pasos: 'abrir', esperado: '' }]);
  assert.deepEqual(casosDesdeHoja([{ numero: 1, celdas: [['A', 'ID'], ['B', 'Nombre']] }, { numero: 2, celdas: [['A', 'sin numero'], ['B', 'Entrar']] }], { id: '' }).casos.map((item) => item.id), ['CP001']);
});
