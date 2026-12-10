export function dolares(cantidad: number): string;
export function cifraDeTokens(tokens: number): string;
export function porcentaje(parte: number): string;
export function gastoDeLaCorrida(automatizacion: { costo?: number; tokens?: number; cuota?: unknown; parte?: Record<string, number> }): { grande: string; de: string; ancho: number | null; detalle: string };
