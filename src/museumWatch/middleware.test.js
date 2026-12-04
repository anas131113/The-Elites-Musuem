import { afterEach, expect, it, vi } from 'vitest';
import { onRequest } from '../../functions/api/_middleware';

afterEach(() => vi.unstubAllGlobals());

it('reports a failed museum API response with a trusted, correlated event', async () => {
  const send = vi.fn(async () => new Response(null, { status: 202 }));
  vi.stubGlobal('fetch', send);
  const id = crypto.randomUUID();
  const wait = vi.fn();
  const response = await onRequest({
    request: new Request('https://museum.test/api/docagent/run?private=value', {
      headers: { 'X-Request-ID': id },
    }),
    env: { WATCH_INGEST_URL: 'https://watch.test', WATCH_SERVER_KEY: 'test-key' },
    waitUntil: wait,
    next: async () => new Response('Upstream failed', { status: 502 }),
  });
  await wait.mock.calls[0][0];
  expect(response.status).toBe(502);
  expect(response.headers.get('X-Request-ID')).toBe(id);
  const [url, options] = send.mock.calls[0];
  expect(url).toBe('https://watch.test/api/events');
  expect(options.headers.Authorization).toBe('Bearer test-key');
  expect(JSON.parse(options.body)).toMatchObject({
    component: 'docagent',
    room: 'studio',
    source: 'server',
    status: 502,
    correlationId: id,
    requestId: id,
  });
  expect(options.body).not.toContain('private=value');
});

it('uses a generic response for uncaught errors', async () => {
  const response = await onRequest({
    request: new Request('https://museum.test/api/health'),
    env: {},
    waitUntil: vi.fn(),
    next: async () => {
      throw new Error('Internal message');
    },
  });
  expect(response.status).toBe(500);
  expect(await response.json()).toMatchObject({ error: 'Internal server error' });
});
