// Reads an imported file as plain text, in the browser (nothing is uploaded).
// .txt and .md for now; Word and PDF come with milestone D.

const TEXT_TYPES = /\.(txt|md|markdown)$/i;

export async function readTextFile(file, maxChars) {
  if (!TEXT_TYPES.test(file.name) && !/^text\//.test(file.type)) {
    throw new Error('Format non pris en charge : importez un fichier .txt ou .md.');
  }
  if (file.size > 2 * 1024 * 1024) throw new Error('Fichier trop lourd (2 Mo maximum).');
  const raw = await file.text();
  const text = raw.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new Error('Le fichier est vide.');
  return { text: text.slice(0, maxChars), truncated: text.length > maxChars };
}
