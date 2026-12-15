// Opt-in diagnostic metadata only. Never retain document text or response bodies.
export function createStartupProtocolTrace(now, limit = 2000) {
  const records = [];
  let dropped = 0, errors = 0;
  const record = (direction, message) => {
    try {
      if (!message || typeof message !== 'object') return;
      if (records.length >= limit) { dropped++; return; }
      const row = {atMs: now(), direction};
      if (typeof message.id === 'string' || typeof message.id === 'number') row.id = message.id;
      if (typeof message.method === 'string') row.method = message.method;
      if (message.error && typeof message.error.code === 'number') row.errorCode = message.error.code;
      if (Object.hasOwn(message, 'result')) row.response = true;
      const p = message.params;
      if (p && typeof p === 'object') {
        const document = p.textDocument;
        if (document && typeof document === 'object') {
          if (typeof document.uri === 'string') row.uri = document.uri;
          if (typeof document.version === 'number') row.version = document.version;
        }
        if (message.method === 'textDocument/publishDiagnostics') {
          row.uri = p.uri; row.version = p.version;
          row.diagnosticCount = Array.isArray(p.diagnostics) ? p.diagnostics.length : null;
        }
        if (message.method === '$/cancelRequest') row.cancelId = p.id;
      }
      records.push(row);
    } catch { errors++; }
  };
  return {record, snapshot: () => ({records: records.map(row => ({...row})), dropped, errors, scope: 'transport metadata at send enqueue/decoded receive, not execution or VFS acknowledgment'})};
}
