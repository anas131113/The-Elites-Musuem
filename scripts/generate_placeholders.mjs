/**
 * Generates hand-drawn style placeholder textures for THE ELITES MUSEUM.
 *
 *   node scripts/generate_placeholders.mjs
 *
 * Reads src/data/inventions.json and src/data/timeline.json and writes to
 * public/textures/placeholders/:
 *   inventions/<ID>.webp + <ID>_painted.webp   gallery cards (1024x2048)
 *   screens/<ID>_<shape>.webp + _painted        studio screens (tv / monitor / phone)
 *   timeline/<year>-<n>.webp                    certificate cards for La Frise du Temps (512x512)
 *   ../../og-image.webp, ../../favico.png       share image + favicon (skip with --no-brand)
 *
 * Re-run it after editing the JSON files. Replace any file by real artwork
 * later: the paths in inventions.json / museumData.js stay the same.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'textures', 'placeholders');
const FONT_BOLD = path.join(ROOT, 'public', 'fonts', 'CabinSketch-Bold.ttf');
const FONT_REG = path.join(ROOT, 'public', 'fonts', 'CabinSketch-Regular.ttf');
const STUDIO = path.join(ROOT, 'public', 'textures', 'studio');

const { inventions } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/inventions.json'), 'utf-8'));
const { milestones } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/timeline.json'), 'utf-8'));

const FIELD_LABELS = {
    health: 'SANTÉ', energy: 'ÉNERGIE', space: 'ESPACE', AI: 'IA', ocean: 'OCÉAN',
    transport: 'TRANSPORT', cyber: 'CYBER', communication: 'COMMUNICATION',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Deterministic pseudo-random so placeholders are stable between runs. */
function rng(seed) {
    let h = 0;
    for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
}

/** A rectangle drawn as 3 slightly wobbly strokes (sketch look). */
function sketchRect(x, y, w, h, rand, { stroke = '#1a1a1a', width = 4, fill = 'none', fillOpacity = 1 } = {}) {
    let out = fill !== 'none' ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" fill-opacity="${fillOpacity}"/>` : '';
    for (let i = 0; i < 3; i++) {
        const j = () => (rand() - 0.5) * 10;
        const pts = [[x + j(), y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()]];
        out += `<path d="M ${pts[0]} L ${pts[1]} L ${pts[2]} L ${pts[3]} Z" fill="none" stroke="${stroke}" stroke-width="${width - i}" stroke-linejoin="round" opacity="${1 - i * 0.25}"/>`;
    }
    return out;
}

/** Hatching lines inside a box (pencil shading). */
function hatch(x, y, w, h, rand, color = '#1a1a1a', step = 26) {
    let out = '';
    for (let i = -h; i < w; i += step) {
        const x1 = x + Math.max(0, i), y1 = y + Math.max(0, -i);
        const len = Math.min(w - Math.max(0, i), h - Math.max(0, -i));
        if (len <= 0) continue;
        out += `<line x1="${x1 + (rand() - 0.5) * 4}" y1="${y1}" x2="${x1 + len}" y2="${y1 + len + (rand() - 0.5) * 4}" stroke="${color}" stroke-width="2" opacity="0.35"/>`;
    }
    return out;
}

/** Renders text with the Cabin Sketch font to a PNG buffer (via Pango). */
async function textImage(markup, { width, bold = true, align = 'center', dpi = 72 }) {
    const img = sharp({
        text: {
            text: markup,
            font: bold ? 'Cabin Sketch Bold' : 'Cabin Sketch',
            fontfile: bold ? FONT_BOLD : FONT_REG,
            width, align, dpi, rgba: true, wrap: 'word',
        },
    });
    const buf = await img.png().toBuffer();
    const meta = await sharp(buf).metadata();
    return { buf, width: meta.width, height: meta.height };
}

async function compositeCentered(base, items) {
    return base.composite(items.map(({ img, cx, cy }) => ({
        input: img.buf,
        left: Math.round(cx - img.width / 2),
        top: Math.round(cy - img.height / 2),
    })));
}

// ---------------------------------------------------------------- gallery cards
async function galleryCard(inv, painted) {
    const W = 1024, H = 2048;
    const rand = rng(inv.id + (painted ? 'p' : ''));
    const [dark, light, accent] = inv.theme?.palette || ['#1a1a1a', '#ffffff', '#888888'];
    const ink = '#1a1a1a';
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#ffffff"/>`;
    // top box (like the original cards) + big frame
    svg += sketchRect(70, 80, 884, 440, rand, painted ? { fill: light, fillOpacity: 0.9, stroke: ink } : { stroke: ink });
    svg += sketchRect(70, 580, 884, 1400, rand, painted ? { fill: light, fillOpacity: 0.55, stroke: ink } : { stroke: ink });
    svg += sketchRect(110, 620, 804, 1320, rand, { stroke: painted ? accent : ink, width: 3 });
    // "image to come" hatched area
    svg += sketchRect(170, 1060, 684, 520, rand, painted ? { fill: accent, fillOpacity: 0.25, stroke: ink, width: 3 } : { stroke: ink, width: 3 });
    svg += hatch(175, 1065, 674, 510, rand, painted ? dark : ink);
    svg += `</svg>`;

    const base = sharp(Buffer.from(svg));
    const idImg = await textImage(`<span size="96pt">${esc(inv.id)}</span>`, { width: 820 });
    const yearImg = await textImage(`<span size="54pt">${esc(inv.year)} · ${esc(FIELD_LABELS[inv.field] || inv.field)}</span>`, { width: 820, bold: false });
    const titleImg = await textImage(`<span size="76pt">${esc(inv.title)}</span>`, { width: 760 });
    const noteImg = await textImage(`<span size="40pt">image à venir</span>`, { width: 600, bold: false });
    const descImg = await textImage(`<span size="40pt">${esc(inv.shortDescription)}</span>`, { width: 740, bold: false });
    const composed = await compositeCentered(base, [
        { img: idImg, cx: 512, cy: 250 },
        { img: yearImg, cx: 512, cy: 400 },
        { img: titleImg, cx: 512, cy: 840 },
        { img: noteImg, cx: 512, cy: 1320 },
        { img: descImg, cx: 512, cy: 1760 },
    ]);
    const file = path.join(OUT, 'inventions', `${inv.id}${painted ? '_painted' : ''}.webp`);
    await sharp(await composed.png().toBuffer()).webp({ quality: 82 }).toFile(file);
}

// ---------------------------------------------------------------- studio screens
// Screen area of each blank studio texture, in relative coordinates (x, y, w, h).
const SCREENS = {
    tv: { file: 'tv_front', area: [0.12, 0.17, 0.6, 0.6] },
    monitor: { file: 'monitor_front', area: [0.08, 0.1, 0.84, 0.74] },
    phone: { file: 'phone_front', area: [0.08, 0.12, 0.84, 0.76] },
};

async function studioScreen(inv, shape, painted) {
    const cfg = SCREENS[shape];
    const src = path.join(STUDIO, `${cfg.file}${painted ? '_painted' : ''}.webp`);
    const meta = await sharp(src).metadata();
    const [ax, ay, aw, ah] = cfg.area;
    const cx = meta.width * (ax + aw / 2), cy = meta.height * (ay + ah / 2);
    const boxW = Math.round(meta.width * aw * 0.9);
    const scale = Math.min(meta.width * aw, meta.height * ah) / 380; // keep text proportional
    const label = shape === 'tv' ? 'ARCHIVE VIDÉO' : shape === 'monitor' ? 'FICHE' : 'CAPSULE';
    const top = await textImage(`<span size="${Math.round(34 * scale)}pt">${label} · ${esc(inv.id)}</span>`, { width: boxW, bold: false });
    const title = await textImage(`<span size="${Math.round(56 * scale)}pt">${esc(inv.title)}</span>`, { width: boxW });
    const year = await textImage(`<span size="${Math.round(44 * scale)}pt">${esc(inv.year)}</span>`, { width: boxW, bold: false });
    const gap = 30 * scale;
    const total = top.height + title.height + year.height + gap * 2;
    let y = cy - total / 2;
    const items = [];
    for (const img of [top, title, year]) { items.push({ img, cx, cy: y + img.height / 2 }); y += img.height + gap; }
    // The blank monitor texture has the original owner's "ITOM" logo on its bottom bezel:
    // cover it with a copy of the plain bezel just to its left.
    let base = sharp(src);
    if (shape === 'monitor') {
        const patchW = Math.round(meta.width * 0.125), patchH = Math.round(meta.height * 0.08);
        const top = Math.round(meta.height * 0.9);
        const patch = await sharp(src).extract({ left: Math.round(meta.width * 0.3), top, width: patchW, height: patchH }).png().toBuffer();
        base = sharp(await sharp(src).composite([{ input: patch, left: Math.round(meta.width * 0.4375), top }]).png().toBuffer());
    }
    const composed = await compositeCentered(base, items);
    const file = path.join(OUT, 'screens', `${inv.id}_${shape}${painted ? '_painted' : ''}.webp`);
    await sharp(await composed.png().toBuffer()).webp({ quality: 82 }).toFile(file);
}

// ---------------------------------------------------------------- timeline certificates
async function timelineCard(m, index) {
    const S = 512;
    const rand = rng(`${m.year}-${index}`);
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="100%" height="100%" fill="#ffffff"/>`;
    svg += sketchRect(24, 24, 464, 464, rand, { stroke: '#1a1a1a' });
    svg += sketchRect(48, 48, 416, 416, rand, { stroke: '#1a1a1a', width: 2 });
    svg += `</svg>`;
    const year = await textImage(`<span size="88pt">${esc(m.year)}</span>`, { width: 400 });
    const title = await textImage(`<span size="30pt">${esc(m.title)}</span>`, { width: 380, bold: false });
    const composed = await compositeCentered(sharp(Buffer.from(svg)), [
        { img: year, cx: 256, cy: 170 },
        { img: title, cx: 256, cy: 330 },
    ]);
    const file = path.join(OUT, 'timeline', `${m.year}-${index}.webp`);
    await sharp(await composed.png().toBuffer()).webp({ quality: 82 }).toFile(file);
}

// ---------------------------------------------------------------- brand images (share image + favicon)
const FONT_TITLE = path.join(ROOT, 'public', 'fonts', 'RubikScribble-Regular.ttf');

async function titleImage(markup, width) {
    const buf = await sharp({ text: { text: markup, font: 'Rubik Scribble', fontfile: FONT_TITLE, width, align: 'center', dpi: 72, rgba: true } }).png().toBuffer();
    const meta = await sharp(buf).metadata();
    return { buf, width: meta.width, height: meta.height };
}

async function brandImages() {
    // Open Graph image 1200x630
    const rand = rng('og');
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="100%" height="100%" fill="#f4f4f2"/>`;
    svg += sketchRect(40, 40, 1120, 550, rand, { stroke: '#1a1a1a', width: 4 });
    svg += `</svg>`;
    const t1 = await titleImage(`<span size="96pt">THE ELITES</span>`, 1000);
    const t2 = await titleImage(`<span size="120pt">MUSEUM</span>`, 1000);
    const sub = await textImage(`<span size="38pt">Musée des réussites de l'Humanité · 2006 – 2046</span>`, { width: 1000, bold: false });
    const og = await compositeCentered(sharp(Buffer.from(svg)), [
        { img: t1, cx: 600, cy: 190 },
        { img: t2, cx: 600, cy: 330 },
        { img: sub, cx: 600, cy: 480 },
    ]);
    await sharp(await og.png().toBuffer()).webp({ quality: 85 }).toFile(path.join(ROOT, 'public', 'og-image.webp'));

    // Favicon 256x256: a sketchy frame with "EM"
    const frand = rng('fav');
    let fsvg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="100%" height="100%" fill="#ffffff"/>`;
    fsvg += sketchRect(14, 14, 228, 228, frand, { stroke: '#1a1a1a', width: 8 });
    fsvg += `</svg>`;
    const em = await titleImage(`<span size="120pt">EM</span>`, 240);
    const fav = await compositeCentered(sharp(Buffer.from(fsvg)), [{ img: em, cx: 128, cy: 132 }]);
    await sharp(await fav.png().toBuffer()).png().toFile(path.join(ROOT, 'public', 'favico.png'));
}

export const SHAPES = ['tv', 'monitor', 'phone'];
export const shapeForIndex = (i) => SHAPES[i % SHAPES.length];

async function main() {
    for (const dir of ['inventions', 'screens', 'timeline']) fs.mkdirSync(path.join(OUT, dir), { recursive: true });

    // Locked/hidden inventions (INV-2039) get no image: their content is server-side only.
    const isSecret = (inv) => inv.locked || inv.hidden;
    for (const inv of inventions) {
        if (isSecret(inv)) continue;
        await galleryCard(inv, false);
        await galleryCard(inv, true);
    }
    // Studio screens: one per invention, shape chosen by position (same rule as src/data/museumData.js)
    for (const [i, inv] of inventions.entries()) {
        if (isSecret(inv)) continue; // keeps its index so the other shapes don't move
        await studioScreen(inv, shapeForIndex(i), false);
        await studioScreen(inv, shapeForIndex(i), true);
    }
    for (const [i, m] of milestones.entries()) await timelineCard(m, i);
    if (!process.argv.includes('--no-brand')) await brandImages();

    console.log(`Placeholders written to ${path.relative(ROOT, OUT)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
