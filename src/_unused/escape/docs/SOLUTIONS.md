# Cyber Escape: solutions (for the jury only)

> Spoilers. Answers are compared server-side, case-insensitive, after trimming
> (`functions/api/escape/submit.js` stores only their SHA-256 hashes).

## Keypad (SALLE CYBER door)
Code **1337**, written on the 2nd "Cadre vide !" frame in the corridor (hover or click it).
Not a secret: it is part of the museum.

## Puzzle 1 · WEB · "La Fuite"
1. Open `/robots.txt`: it lists `Disallow: /archives-2046/`.
2. Open `/archives-2046/note.txt`: a note from Les Effaceurs, signed with a codename.
3. **Answer: `CHRONOS`**

## Puzzle 2 · CRYPTO · "Le Message Intercepté"
1. Download `/escape/message.txt`: it ends with `==`, it is Base64.
2. Base64-decode → a Vigenère ciphertext (letters shifted, digits/punctuation kept).
3. Decrypt with key `CHRONOS` (the codename from puzzle 1):
   `MISSION ACCOMPLIE. L'INVENTION INV-2039 A ETE EFFACEE DES ARCHIVES DU MUSEE. …`
4. **Answer: `INV-2039`**

Check: `node scripts/escape/verify-puzzle2.mjs`.

## Puzzle 3 · FORENSICS · "Les Traces"
1. Download `/escape/access.log` (≈200 Apache lines, 00:00–06:00).
2. `grep DELETE access.log` → exactly one line:
   `185.23.44.12 - - [05/Dec/2026:03:17:42 +0100] "DELETE /api/archives/INV-2039 HTTP/1.1" 204 …`
   (look-alike IPs `185.23.44.17` and `185.32.44.12` are decoys)
3. **Answer: `185.23.44.12@03:17`**

## Regenerating the files
`node scripts/escape/generate-puzzles.mjs` (seeded, same output every time), then
`node scripts/escape/verify-puzzle2.mjs`.
