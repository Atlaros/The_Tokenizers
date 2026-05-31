/**
 * AuditorIA · Utilidad de Logging Estructurado
 *
 * Imprime logs formateados en JSON para facilitar su consumo y análisis
 * en entornos de producción y auditoría.
 */
export function logRequest(
  route: string,
  method: string,
  status: number,
  startTime: number,
  details?: Record<string, any>
) {
  const latency = Date.now() - startTime;
  const timestamp = new Date().toISOString();

  console.log(
    JSON.stringify({
      timestamp,
      route,
      method,
      status,
      latency_ms: latency,
      ...details,
    })
  );
}
