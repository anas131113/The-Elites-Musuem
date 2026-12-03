// GET /api/health → { ok: true }  (used to check the backend is up)
import { json, getRequestId } from '../_lib/http.js';

export const onRequestGet = ({ request }) => {
    const requestId = getRequestId(request);
    return json({ ok: true, requestId }, { requestId });
};
