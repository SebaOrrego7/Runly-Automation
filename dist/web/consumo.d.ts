export function dolares(cantidad: number): string;
export function cifraDeTokens(tokens: number): string;
export function porcentaje(parte: number): string;
export function gastoDeLaCorrida(automatizacion: { costo?: number; tokens?: number; cuota?: unknown; parte?: Record<string, number>; enCurso?: boolean }): { grande: string; de: string; ancho: number | null; tokens: string; detalle: string };
