// GET  /api/votes : vote counts per invention
// POST /api/votes : { inventionId } add one vote
// STUB (owner: feat/detective). Needs a store (e.g. Cloudflare KV / D1) — ask the team lead for the binding, never hard-code credentials.
import { notImplemented } from '../_lib/http.js';

export const onRequestGet = ({ request }) => notImplemented(request, 'GET /api/votes');
export const onRequestPost = ({ request }) => notImplemented(request, 'POST /api/votes');
