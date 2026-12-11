export const incompleto = (caso) => caso.escenarios.some((escenario) => escenario.pasosSinDefinir);

export const pasosPendientes = (cantidad) => (cantidad === 1 ? '1 paso por automatizar' : `${cantidad} pasos por automatizar`);
