// Saves the corrected text as a file (in the browser, nothing is uploaded).

/** « rapport.md » → « rapport-corrige.md »; no file → « texte-corrige.txt ». */
export function correctedName(fileName) {
  if (!fileName) return 'texte-corrige.txt';
  const m = fileName.match(/^(.*?)(\.[^.]+)?$/);
  return `${m[1] || 'texte'}-corrige${m[2] || '.txt'}`;
}

export function downloadText(text, fileName) {
  const blob = new Blob([text.endsWith('\n') ? text : `${text}\n`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
