// Generates the Cyber Escape UI sounds (tiny mono 16-bit WAVs, synthesized: no
// third-party assets). Run: node scripts/escape/generate-sounds.mjs
import { writeFileSync } from 'node:fs';

const RATE = 22050;

function wav(samples) {
    const data = Buffer.alloc(samples.length * 2);
    samples.forEach((v, i) => data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, i * 2));
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
    h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
    h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
    h.write('data', 36); h.writeUInt32LE(data.length, 40);
    return Buffer.concat([h, data]);
}

// tones: [[freqHz, durationSec], ...] played in sequence, soft attack/release
function tones(list, { volume = 0.35, wave = 'sine' } = {}) {
    const out = [];
    for (const [f, d] of list) {
        const n = Math.floor(d * RATE);
        for (let i = 0; i < n; i++) {
            const t = i / RATE;
            const env = Math.min(1, i / (RATE * 0.004)) * Math.min(1, (n - i) / (RATE * 0.02));
            const s = wave === 'square' ? Math.sign(Math.sin(2 * Math.PI * f * t)) * 0.5 : Math.sin(2 * Math.PI * f * t);
            out.push(f ? s * env * volume : 0);
        }
    }
    return out;
}

writeFileSync('public/sounds/escape_bip.wav', wav(tones([[1320, 0.06]], { volume: 0.25 })));
writeFileSync('public/sounds/escape_error.wav', wav(tones([[220, 0.12], [0, 0.04], [180, 0.18]], { volume: 0.22, wave: 'square' })));
writeFileSync('public/sounds/escape_unlock.wav', wav(tones([[660, 0.08], [880, 0.08], [1320, 0.16]], { volume: 0.3 })));
console.log('sounds written to public/sounds/escape_*.wav');
