// Proves public/escape/message.txt decodes: Base64 → Vigenère(key CHRONOS) → plaintext
// containing the deleted invention id. Run: node scripts/escape/verify-puzzle2.mjs
import { readFileSync } from 'node:fs';
import { vigenere } from './vigenere.mjs';

const b64 = readFileSync('public/escape/message.txt', 'utf8').trim();
const cipher = Buffer.from(b64, 'base64').toString('utf8');
const plain = vigenere(cipher, 'CHRONOS', -1);
console.log('base64   :', b64);
console.log('vigenère :', cipher);
console.log('plaintext:', plain);
const m = plain.match(/INV-\d{4}/);
if (!m) { console.error('FAIL: no invention id found'); process.exit(1); }
console.log('OK: decodes correctly, invention =', m[0]);
