/**
 * Client-side error logger: STUB.
 *
 *   import { logError } from '../../lib/logger';
 *   logError({ component: 'escape', severity: 'error', message: 'Code invalide', details: { step: 3 } });
 *
 * For now it only writes to the console. The défi "Logs" (feat/logs) will make it
 * send entries to POST /api/log (functions/api/log.js) and show them on /admin/logs.
 * Keep the same signature so every caller keeps working.
 *
 * severity: 'info' | 'warning' | 'error' | 'critical'
 * Never log secrets or personal data (e-mails, tokens) in `details`.
 *
 * SHARED FILE: tell the team before changing it.
 */
export function logError({ component = 'unknown', severity = 'error', message = '', details = null } = {}) {
    const entry = { timestamp: new Date().toISOString(), component, severity, message, details };
    console.log('[museum-log]', entry);
    return entry;
}

export default logError;
