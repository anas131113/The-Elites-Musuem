// POST /api/log : receives { component, severity, message, details } from src/lib/logger.js
// STUB (owner: feat/logs). Never store secrets or personal data.
import { notImplemented } from '../_lib/http.js';

export const onRequestPost = ({ request }) => notImplemented(request, 'POST /api/log');
