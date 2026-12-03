// POST /api/docagent/run : runs the DocAgent multi-agent pipeline.
// The LLM key is read here from env.LLM_API_KEY (Cloudflare secret / .dev.vars), NEVER from the browser.
// STUB (owner: feat/docagent).
import { notImplemented } from '../../_lib/http.js';

export const onRequestPost = ({ request }) => notImplemented(request, 'POST /api/docagent/run');
