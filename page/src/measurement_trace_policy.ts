// Preserve existing diagnostics unless a timing experiment explicitly opts out.
// Test API visibility is independent from high-volume host-call tracing.
export function enableMeasurementTrace(testApi: string | undefined, trace: string | undefined): boolean {
  return testApi === '1' && trace !== '0';
}
