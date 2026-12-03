/**
 * Shared server logger for Cloudflare Pages Functions.
 * Writes one JSON line per event to the Functions log (wrangler terminal /
 * Cloudflare dashboard → Functions → Real-time logs), so the Logs défi can
 * collect and display them later. Never log secrets, answers or personal data.
 *
 * SHARED FILE: tell the team before changing it.
 */
const write = (severity, { component, message, requestId, details } = {}) => {
    const entry = {
        ts: new Date().toISOString(),
        severity,
        component: component || 'functions',
        message: String(message || ''),
        ...(requestId ? { requestId } : {}),
        ...(details ? { details } : {}),
    };
    const out = JSON.stringify(entry);
    if (severity === 'error') console.error(out);
    else if (severity === 'warn') console.warn(out);
    else console.log(out);
    return entry;
};

export const logError = (e) => write('error', e);
export const logWarn = (e) => write('warn', e);
export const logInfo = (e) => write('info', e);

/** Turn an unknown thrown value into a loggable object (no stack secrets). */
export const errorDetails = (err) => ({ name: err?.name, message: err?.message });
