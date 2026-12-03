/**
 * Builds "clean" copies of textures that had text or logos painted in.
 * Originals are never modified; outputs are NEW files.
 *
 *   node scripts/clean_textures.mjs
 *
 * - public/textures/entrance/sign_blank.webp
 *     blank corridor sign (corridor/pustatabliczka.webp) + the chains cut from
 *     entrance/sign.webp, so the entrance sign can carry 3D text.
 * - public/textures/corridor/doors/drzwisocial{,_painted}_clean.webp: Atelier door without social logos
 * - public/textures/entrance/plaque_blank.webp: small transparent blank plaque
 * - public/textures/doors/door_{left,right}_{sketch,painted}_clean.webp
 *     entrance double door without tech stickers, built from the door's own
 *     back-side texture (same 2-panel layout, no stickers): its lever handle is
 *     covered with rail wood from the same image and the front keyhole plate
 *     is pasted back. Right door = mirrored left door.
 */
import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (p) => path.join(ROOT, 'public', p);

/** Make near-white pixels connected to the image border transparent (flood fill). */
async function whiteToAlpha(input, threshold = 235) {
    const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;
    const seen = new Uint8Array(w * h);
    const isWhite = (i) => data[i * 4] > threshold && data[i * 4 + 1] > threshold && data[i * 4 + 2] > threshold;
    const stack = [];
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    while (stack.length) {
        const i = stack.pop();
        if (seen[i] || !isWhite(i)) continue;
        seen[i] = 1;
        data[i * 4 + 3] = 0;
        const x = i % w, y = (i / w) | 0;
        if (x > 0) stack.push(i - 1);
        if (x < w - 1) stack.push(i + 1);
        if (y > 0) stack.push(i - w);
        if (y < h - 1) stack.push(i + w);
    }
    return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

// Layout of the new sign inside a canvas the same size as sign.webp (1802x901, mesh 2x1)
export const SIGN = { W: 1802, H: 901, boardX: 301, boardY: 290, boardW: 1200, boardH: 600 };

async function buildSign() {
    const { W, H, boardX, boardY, boardW, boardH } = SIGN;
    const board = await sharp(await whiteToAlpha(P('textures/corridor/pustatabliczka.webp')))
        .resize(boardW, boardH).png().toBuffer();
    const chainW = 90, chainH = 310;
    const chainL = await sharp(P('textures/entrance/sign.webp')).extract({ left: 245, top: 0, width: chainW, height: chainH }).png().toBuffer();
    const chainR = await sharp(P('textures/entrance/sign.webp')).extract({ left: 1470, top: 0, width: chainW, height: chainH }).png().toBuffer();
    // chains sit just inside the screws of the blank board
    const cxL = boardX + Math.round(boardW * 0.085);
    const cxR = boardX + boardW - Math.round(boardW * 0.085);
    await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([
            { input: chainL, left: cxL - chainW / 2, top: 0 },
            { input: chainR, left: cxR - chainW / 2, top: 0 },
            { input: board, left: boardX, top: boardY },
        ])
        .webp({ quality: 90 })
        .toFile(P('textures/entrance/sign_blank.webp'));
}

/**
 * Coordinates are fractions of the image (the sketch and painted sets have
 * different resolutions but the same layout).
 *  lever:   area of the back-side lever handle to cover
 *  rail:    clean rail wood (same height) copied over it
 *  plate:   keyhole plate taken from the original front texture
 */
const SETS = {
    sketch: {
        back: 'textures/doors/door_back.webp',
        frontL: 'textures/doors/door_left_sketch.webp',
        frontR: 'textures/doors/door_right_sketch.webp',
        lever: { x: 0.64, y: 0.515, w: 0.205, h: 0.062 },
        rail: { x: 0.25 },
        plate: { x: 0.815, y: 0.492, w: 0.135, h: 0.122 },
    },
    painted: {
        back: 'textures/doors/door_back_left_sketch.webp',
        frontL: 'textures/doors/door_left_painted.webp',
        frontR: 'textures/doors/door_right_painted.webp',
        lever: { x: 0.655, y: 0.512, w: 0.19, h: 0.06 },
        rail: { x: 0.25 },
        plate: { x: 0.825, y: 0.488, w: 0.135, h: 0.122 },
        // small sparkle mark in the bottom-right corner of the back texture
        extra: { x: 0.87, y: 0.94, w: 0.08, h: 0.04, fromY: 0.87 },
    },
};

const px = (f, size) => Math.round(f * size);

async function buildDoors(name, s) {
    const meta = await sharp(P(s.frontL)).metadata();
    const W = meta.width, H = meta.height;
    const back = await sharp(P(s.back)).resize(W, H).png().toBuffer();

    const lever = { left: px(s.lever.x, W), top: px(s.lever.y, H), width: px(s.lever.w, W), height: px(s.lever.h, H) };
    const railPatch = await sharp(back).extract({ ...lever, left: px(s.rail.x, W) }).png().toBuffer();
    const plateBox = { left: px(s.plate.x, W), top: px(s.plate.y, H), width: px(s.plate.w, W), height: px(s.plate.h, H) };
    const plate = await sharp(P(s.frontL)).extract(plateBox).png().toBuffer();

    const layers = [
        { input: railPatch, left: lever.left, top: lever.top },
        { input: plate, left: plateBox.left, top: plateBox.top },
    ];
    if (s.extra) {
        const e = { left: px(s.extra.x, W), top: px(s.extra.y, H), width: px(s.extra.w, W), height: px(s.extra.h, H) };
        const patch = await sharp(back).extract({ ...e, top: px(s.extra.fromY, H) }).png().toBuffer();
        layers.push({ input: patch, left: e.left, top: e.top });
    }
    const left = await sharp(back)
        .composite(layers)
        .png().toBuffer();
    await sharp(left).webp({ quality: 90 }).toFile(P(`textures/doors/door_left_${name}_clean.webp`));

    const rMeta = await sharp(P(s.frontR)).metadata();
    await sharp(left).flop().resize(rMeta.width, rMeta.height).webp({ quality: 90 })
        .toFile(P(`textures/doors/door_right_${name}_clean.webp`));
}

/** Small transparent plaque (blank corridor sign) for the 2006 / 2046 door plaques. */
async function buildPlaque() {
    await sharp(await whiteToAlpha(P('textures/corridor/pustatabliczka.webp')))
        .resize(512, 256).webp({ quality: 90 })
        .toFile(P('textures/entrance/plaque_blank.webp'));
}

/**
 * Atelier (studio) corridor door: Instagram / TikTok / YouTube stickers.
 * Each panel interior is replaced by the empty lower panel of the "about"
 * door (same hand-drawn template), stretched to fit. Boxes = panel interiors
 * measured on the 1024x2048 images: [left, top, right, bottom].
 */
const SOCIAL = {
    sketch: {
        src: 'textures/corridor/doors/drzwiabout.webp',
        dst: 'textures/corridor/doors/drzwisocial.webp',
        out: 'textures/corridor/doors/drzwisocial_clean.webp',
        from: [212, 1297, 833, 1757],
        panels: [[180, 94, 827, 1013], [188, 1294, 825, 1778]],
    },
    painted: {
        src: 'textures/corridor/doors/drzwiabout_painted.webp',
        dst: 'textures/corridor/doors/drzwisocial_painted.webp',
        out: 'textures/corridor/doors/drzwisocial_painted_clean.webp',
        from: [211, 1286, 830, 1760],
        panels: [[179, 94, 831, 1013], [186, 1293, 829, 1778]],
    },
};

async function buildSocialDoor({ src, dst, out, from, panels }) {
    const IN = 8; // stay clear of the bevel lines of the source panel
    const OUTSET = 3;
    const [l, t, r, b] = from;
    const fill = await sharp(P(src)).resize(1024, 2048)
        .extract({ left: l + IN, top: t + IN, width: r - l - 2 * IN, height: b - t - 2 * IN }).png().toBuffer();
    const layers = [];
    for (const [pl, pt, pr, pb] of panels) {
        const w = pr - pl - 2 * OUTSET, h = pb - pt - 2 * OUTSET;
        layers.push({ input: await sharp(fill).resize(w, h, { fit: 'fill' }).png().toBuffer(), left: pl + OUTSET, top: pt + OUTSET });
    }
    await sharp(P(dst)).resize(1024, 2048).composite(layers).webp({ quality: 90 }).toFile(P(out));
}

await buildSign();
for (const d of Object.values(SOCIAL)) await buildSocialDoor(d);
await buildPlaque();
for (const [name, s] of Object.entries(SETS)) await buildDoors(name, s);
console.log('clean textures written');
