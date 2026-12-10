export interface Celda { bug: boolean; cerca: number; abierta: boolean; marcada: boolean }
export interface Tablero { ancho: number; alto: number; celdas: Celda[] }
export function vecinas(tablero: Tablero, indice: number): number[];
export function crearTablero(ancho: number, alto: number, bugs: number, seguro: number, azar?: () => number): Tablero;
export function destapar(tablero: Tablero, indice: number): 'bug' | 'sigue';
export function ganado(tablero: Tablero): boolean;
