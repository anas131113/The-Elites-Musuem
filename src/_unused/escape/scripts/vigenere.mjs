// Vigenère over A-Z only: spaces, punctuation and digits are kept and do not
// consume key letters. dir = +1 encrypt, -1 decrypt.
export function vigenere(text, key, dir) {
    const k = key.toUpperCase().replace(/[^A-Z]/g, '');
    let j = 0;
    return text.replace(/[A-Za-z]/g, (ch) => {
        const base = ch <= 'Z' ? 65 : 97;
        const shift = (k.charCodeAt(j++ % k.length) - 65) * dir;
        return String.fromCharCode(((ch.charCodeAt(0) - base + shift + 26 * 2) % 26) + base);
    });
}
