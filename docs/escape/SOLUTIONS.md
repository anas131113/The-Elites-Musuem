# Cyber Escape: solutions (for the jury only)

Answers are checked by the server only (SHA-256 hashes in `functions/_lib/cyber.js`). Case and spaces don't matter.

## Keypad (SALLE CYBER door)

Code **1337**, shown by the clue frame in the corridor (hover or click it).

## Portal 1 · Cryptographie → `LUMIERE`

1. Base64 `T2QgZm9oIGdoIG9kIHNydXdoIGh2dyBPWFBMSFVI` decodes to `Od foh gh od sruwh hvw OXPLHUH`.
2. Apply a Caesar shift of −3: `La cle de la porte est LUMIERE`.

## Portal 2 · Sécurité web → `OMBRE`

1. Open « Ouvrir la page d'administration piratée » (`/admin-fake`) and view its source (Ctrl+U). It contains `<!-- TODO: supprimer /sauvegarde-2026.txt avant la mise en prod -->`.
2. `/sauvegarde-2026.txt` (also listed in `robots.txt`) contains `mot de passe porte 2 : OMBRE`.

## Portal 3 · Forensique → `203.0.113.42`

`/api/auth-log`: `admin` from `203.0.113.42` fails 8 times (03:14:02 → 03:14:23), then `Accepted password` at 03:14:31.

## Final flag

`NDI{NUIT_BLANCHE_RESOLUE}` (or the env `CYBER_FLAG`), shown when the network is restored.
