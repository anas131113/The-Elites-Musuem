const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function reportMuseumFailure(context, requestId, status, kind = 'http') {
  const { env, request } = context;
  if (!env.WATCH_SERVER_KEY || !env.WATCH_INGEST_URL) return;
  const segment = new URL(request.url).pathname.split('/')[2];
  const component = ['docagent', 'escape', 'health', 'log', 'votes'].includes(segment) ? segment : 'museum-api';
  const correlationId = request.headers.get('X-Correlation-ID');
  const failure = {
    http: ['MuseumHttpError', 'critical', 'Museum API returned HTTP ' + status],
    stream: ['MuseumStreamError', 'critical', 'DocAgent pipeline failed after the response started'],
    upstream: ['MuseumUpstreamError', 'warning', 'DocAgent fell back to local rules after an AI provider failure'],
  };
  const [type, severity, message] = failure[kind];
  context.waitUntil(
    fetch(env.WATCH_INGEST_URL.replace(/\/$/, '') + '/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.WATCH_SERVER_KEY },
      signal: AbortSignal.timeout(2500),
      body: JSON.stringify({
        source: 'server',
        type,
        severity,
        component,
        room: component === 'escape' ? 'contact' : component === 'docagent' ? 'studio' : 'unknown',
        message,
        route: '/api/' + component,
        status: status ?? undefined,
        requestId,
        correlationId: uuid.test(correlationId ?? '') ? correlationId : requestId,
      }),
    })
      .then((response) => {
        if (!response.ok) throw new Error('Monitoring delivery rejected');
      })
      .catch(() => {
        console.error(JSON.stringify({ type: 'MonitoringDeliveryFailure', requestId, component, status }));
      }),
  );
}

export async function onRequest(context) {
  const incoming = context.request.headers.get('X-Request-ID');
  let requestId = uuid.test(incoming ?? '') ? incoming : crypto.randomUUID();
  try {
    const result = await context.next();
    const handledId = result.headers.get('X-Request-ID');
    if (uuid.test(handledId ?? '')) requestId = handledId;
    if (result.status >= 500 && new URL(context.request.url).pathname !== '/api/log')
      reportMuseumFailure(context, requestId, result.status);
    const response = new Response(result.body, result);
    response.headers.set('X-Request-ID', requestId);
    return response;
  } catch {
    reportMuseumFailure(context, requestId, 500);
    return Response.json(
      { error: 'Internal server error', requestId },
      { status: 500, headers: { 'X-Request-ID': requestId } },
    );
  }
}
