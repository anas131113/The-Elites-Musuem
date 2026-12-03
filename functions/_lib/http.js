/**
 * Shared helpers for Cloudflare Pages Functions (functions/api/*).
 * This file exports no onRequest* handler, so Pages does not turn it into a route.
 *
 * SHARED FILE: tell the team before changing it.
 */

/** Read the caller's X-Request-Id, or create one (keeps client and server logs linked). */
export const getRequestId = (request) =>
    request.headers.get('X-Request-Id') || crypto.randomUUID();

/** JSON response with the request id echoed back. */
export const json = (data, { status = 200, requestId, headers = {} } = {}) =>
    new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...(requestId ? { 'X-Request-Id': requestId } : {}),
            ...headers,
        },
    });

/** Standard error body: { ok: false, error, requestId }. */
export const jsonError = (status, error, requestId) =>
    json({ ok: false, error, requestId }, { status, requestId });

/** 501 used by every stub until its défi team implements it. */
export const notImplemented = (request, what) => {
    const requestId = getRequestId(request);
    return jsonError(501, `${what}: not implemented yet`, requestId);
};

/** Parse a JSON body safely; returns null when the body is missing or invalid. */
export const readJson = async (request) => {
    try { return await request.json(); } catch { return null; }
};
