import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * THE ELITES MUSEUM — local SEO plugin
 *
 * Replaces the original portfolio plugin, which fetched the previous owner's
 * content from Sanity at dev/build time. This version makes NO network calls:
 * it reads the museum's local data files (if present) and
 *   1. injects schema.org JSON-LD (Museum + its exhibits) into <head>,
 *   2. lists the visible inventions inside the static #seo-content block,
 *   3. serves / emits /llms.txt.
 *
 * Data files (created in Phase 2; the plugin works without them):
 *   src/data/inventions.json, src/data/timeline.json
 */

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(ROOT, 'src', 'data');

const MUSEUM = {
    name: 'THE ELITES MUSEUM',
    subtitle: "Musée des réussites de l'Humanité · 2006 → 2046",
    description:
        "Un musée interactif en 3D des grandes réussites de l'Humanité, de 2006 à 2046 : salles thématiques, frise du temps, collections et expositions, ouvert à tous.",
    rooms: [
        { path: '/gallery', name: 'Salle des Inventions', description: 'Les grandes inventions de 2006 à 2046.' },
        { path: '/studio', name: 'Atelier du Conservateur', description: 'Les coulisses du musée : archives, fiches et catalogue.' },
        { path: '/about', name: 'La Frise du Temps', description: 'Un vol à travers 40 ans de découvertes, de 2006 à 2046.' },
        { path: '/contact', name: 'Salle Cyber', description: 'Une salle verrouillée. Des archives ont été effacées…' },
    ],
};

function readJson(file) {
    try {
        const full = path.join(DATA_DIR, file);
        if (!fs.existsSync(full)) return null;
        return JSON.parse(fs.readFileSync(full, 'utf-8'));
    } catch (e) {
        console.warn(`[museum-seo] Could not read ${file}:`, e.message);
        return null;
    }
}

function escapeHtml(str = '') {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** Visible inventions only (hidden ones, like INV-2039, stay secret). */
function loadVisibleInventions() {
    const data = readJson('inventions.json');
    const list = Array.isArray(data) ? data : data?.inventions;
    return (list || []).filter((inv) => !inv.hidden);
}

function buildJsonLd(inventions) {
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Museum',
                name: MUSEUM.name,
                description: MUSEUM.description,
                isAccessibleForFree: true,
                inLanguage: 'fr',
                hasMap: '/',
                containsPlace: MUSEUM.rooms.map((r) => ({ '@type': 'Place', name: r.name, description: r.description })),
            },
            ...inventions.map((inv) => ({
                '@type': 'CreativeWork',
                name: inv.title,
                identifier: inv.id,
                dateCreated: inv.year ? String(inv.year) : undefined,
                about: inv.field,
                description: inv.shortDescription || inv.description,
            })),
        ],
    };
}

function buildSeoList(inventions) {
    if (!inventions.length) return '';
    let html = `\n      <article id="collection">\n        <h2>La collection</h2>\n        <ul>\n`;
    inventions.forEach((inv) => {
        html += `          <li><h3>${escapeHtml(inv.title)} (${escapeHtml(inv.year)})</h3><p>${escapeHtml(inv.shortDescription || '')}</p></li>\n`;
    });
    html += `        </ul>\n      </article>\n    `;
    return html;
}

function buildLlmsTxt(inventions) {
    const timeline = readJson('timeline.json');
    const milestones = Array.isArray(timeline) ? timeline : timeline?.milestones || [];
    let txt = `# ${MUSEUM.name}\n> ${MUSEUM.subtitle}\n\n${MUSEUM.description}\n\n## Salles\n`;
    MUSEUM.rooms.forEach((r) => { txt += `- [${r.name}](${r.path}): ${r.description}\n`; });
    if (inventions.length) {
        txt += `\n## Collection\n`;
        inventions.forEach((inv) => { txt += `- ${inv.id} — ${inv.title} (${inv.year}): ${inv.shortDescription || ''}\n`; });
    }
    if (milestones.length) {
        txt += `\n## Frise du temps\n`;
        milestones.forEach((m) => { txt += `- ${m.year}: ${m.title}\n`; });
    }
    return txt;
}

export function generateSeoHtml() {
    return {
        name: 'museum-seo-plugin',

        // Serve llms.txt in local development mode
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                if (req.url === '/llms.txt') {
                    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                    res.end(buildLlmsTxt(loadVisibleInventions()));
                } else {
                    next();
                }
            });
        },

        // Runs when Vite serves or builds index.html
        transformIndexHtml(html) {
            try {
                const inventions = loadVisibleInventions();
                const jsonLdScript = `\n  <!-- Structured data (JSON-LD), generated from src/data at build time -->\n  <script type="application/ld+json">\n${JSON.stringify(buildJsonLd(inventions), null, 2)}\n  </script>\n`;
                return html
                    .replace('</head>', `${jsonLdScript}</head>`)
                    .replace('</main>', `${buildSeoList(inventions)}</main>`);
            } catch (error) {
                console.error('[museum-seo] Failed to transform index.html', error);
                return html; // never break the build
            }
        },

        // Emit llms.txt to the build output directory
        generateBundle() {
            this.emitFile({ type: 'asset', fileName: 'llms.txt', source: buildLlmsTxt(loadVisibleInventions()) });
        },
    };
}
