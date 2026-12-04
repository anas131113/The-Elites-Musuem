// GET /admin-fake: Cyber Escape door 2 (their template admin_fake.html, unchanged), after door 1.
import { SITE_NAME, cyberRoute, readRun, text, lockedPage } from './_lib/cyber.js';
import page from './_lib/cyber/admin_fake.html';

const html = page.replace('{{ site_name }}', SITE_NAME); // their only Jinja variable

export const onRequestGet = cyberRoute('cyber-escape/admin-fake', async ({ request, secret }) =>
    ((await readRun(request, secret)).solved >= 1 ? text(html) : lockedPage()));
