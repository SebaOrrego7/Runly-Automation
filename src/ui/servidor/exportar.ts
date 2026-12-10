import type { CasoExcel } from './planilla';

export interface CasoConResultado extends CasoExcel {
  estado: string;
  fecha?: string;
  motivo?: string;
  escenarios?: Array<{ fecha?: string; error?: string }>;
}

function celda(valor: string): string {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return `"${seguro.replace(/"/g, '""')}"`;
}

export function csvDeResultados(casos: CasoConResultado[]): string {
  const filas = casos.map((caso) => {
    const fecha = caso.fecha ?? (caso.escenarios ?? []).map((escenario) => escenario.fecha ?? '').sort().at(-1) ?? '';
    const motivo = caso.motivo ?? caso.escenarios?.find((escenario) => escenario.error)?.error ?? '';
    return [caso.id, caso.nombre, caso.estado.charAt(0).toUpperCase() + caso.estado.slice(1), fecha.slice(0, 10), motivo, caso.pasos, caso.esperado];
  });
  return `﻿${[['ID', 'Nombre', 'Estado', 'Fecha', 'Motivo', 'Pasos', 'Resultado esperado'], ...filas].map((fila) => fila.map(celda).join(';')).join('\r\n')}\r\n`;
}
