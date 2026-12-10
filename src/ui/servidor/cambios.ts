import type { CasoExcel } from './planilla';

export interface Registrado {
  id: string;
  nombre: string;
  pasos: string;
}

export interface Cambios {
  nuevos: string[];
  modificados: string[];
  eliminados: string[];
}

const COINCIDENCIAS: Array<(caso: CasoExcel, anterior: Registrado) => boolean> = [
  (caso, anterior) => caso.nombre === anterior.nombre && caso.pasos === anterior.pasos,
  (caso, anterior) => Boolean(caso.nombre) && caso.nombre === anterior.nombre,
  (caso, anterior) => Boolean(caso.pasos) && caso.pasos === anterior.pasos,
];

export function conIdsEstables(casos: CasoExcel[], registro: Registrado[]): { casos: CasoExcel[]; registro: Registrado[] } {
  const asignados = new Map<number, string>();
  const usados = new Set<string>();
  for (const coincide of COINCIDENCIAS) {
    casos.forEach((caso, indice) => {
      if (asignados.has(indice)) return;
      const anterior = registro.find((item) => !usados.has(item.id) && coincide(caso, item));
      if (!anterior) return;
      asignados.set(indice, anterior.id);
      usados.add(anterior.id);
    });
  }
  let ultimo = Math.max(0, ...registro.map((item) => Number(item.id.replace(/\D/g, ''))));
  const conId = casos.map((caso, indice) => ({ ...caso, id: asignados.get(indice) ?? `CP${String(++ultimo).padStart(3, '0')}` }));
  const actuales = new Set(conId.map((caso) => caso.id));
  return {
    casos: conId,
    registro: [...conId.map(({ id, nombre, pasos }) => ({ id, nombre, pasos })), ...registro.filter((item) => !actuales.has(item.id))],
  };
}

const contenido = ({ nombre, pasos, esperado, datos }: CasoExcel): string => JSON.stringify([nombre, pasos, esperado, datos ?? '']);

export function compararCasos(antes: CasoExcel[], despues: CasoExcel[]): Cambios {
  const previos = new Map(antes.map((caso) => [caso.id, contenido(caso)]));
  const actuales = new Set(despues.map((caso) => caso.id));
  return {
    nuevos: despues.filter((caso) => !previos.has(caso.id)).map((caso) => caso.id),
    modificados: despues.filter((caso) => previos.has(caso.id) && previos.get(caso.id) !== contenido(caso)).map((caso) => caso.id),
    eliminados: antes.filter((caso) => !actuales.has(caso.id)).map((caso) => caso.id),
  };
}
