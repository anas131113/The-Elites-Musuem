/**
 * DocAgent privacy filter (GDPR / AI Act): runs on the server BEFORE any text
 * is sent to the AI provider. Replaces personal data with placeholders:
 *   emails → [EMAIL], phone numbers → [TÉLÉPHONE],
 *   URLs carrying a token / key / session → [LIEN],
 *   full names of private people in contact or signature context → [NOM].
 * Names of inventors in the body of the text are kept: they are the subject of
 * a museum label (public figures). Known limit: a private name written
 * without any contact cue is not detected.
 */
const EMAIL_RE = /[\p{L}0-9._%+-]+@[\p{L}0-9.-]+\.[\p{L}]{2,}/gu;
const PHONE_RE = /(?<![\d])(?:(?:\+|00)\d{1,3}[\s.-]?\(?\d\)?(?:[\s.-]?\d{2,3}){3,4}|0\d(?:[\s.-]?\d{2}){4})(?![\d])/g;
const URL_RE = /https?:\/\/[^\s<>"')]+/gi;
const SECRET_URL_RE = /[?&#](?:token|access_token|key|api_key|apikey|secret|sig|signature|auth|session|sid|password|pwd|code)=|\/[A-Za-z0-9_-]{24,}/i;
const NAME = String.raw`\p{Lu}[\p{Ll}'’-]+(?:[\s-]+\p{Lu}[\p{L}'’-]+)+`;
// "Contact : Jeanne Martin", "Rédigé par Paul Durand", "Cordialement, Léa Roux"
const CUE_NAME_RE = new RegExp(
    String.raw`(?:contact|auteur|autrice|rédigé par|redige par|écrit par|ecrit par|signé|signe|cordialement|bien à vous|tél|tel|téléphone|telephone|e-?mail|courriel)\s*[:,]?\s*(?:par\s+)?(?:m\.|mme|mr|mrs|dr)?\s*(${NAME})`,
    'giu',
);
// "Jeanne Martin <jeanne@…>", "Paul Durand, 06 12 …" (name right before contact data)
const NAME_BEFORE_CONTACT_RE = new RegExp(String.raw`(${NAME})\s*[,(<:–-]?\s*(?=\[EMAIL\]|\[TÉLÉPHONE\])`, 'gu');

export function redactPersonalData(text) {
    const removed = { emails: 0, phones: 0, links: 0, names: 0 };
    let out = String(text ?? '');
    out = out.replace(EMAIL_RE, () => { removed.emails++; return '[EMAIL]'; });
    out = out.replace(URL_RE, (raw) => {
        const url = raw.replace(/[.,;:!?]+$/, ''); // keep the sentence's punctuation
        if (!SECRET_URL_RE.test(url)) return raw;
        removed.links++;
        return `[LIEN]${raw.slice(url.length)}`;
    });
    out = out.replace(PHONE_RE, () => { removed.phones++; return '[TÉLÉPHONE]'; });
    out = out.replace(CUE_NAME_RE, (m, name) => { removed.names++; return m.replace(name, '[NOM]'); });
    out = out.replace(NAME_BEFORE_CONTACT_RE, (m, name) => { removed.names++; return m.replace(name, '[NOM]'); });
    const total = removed.emails + removed.phones + removed.links + removed.names;
    return { text: out, removed: { ...removed, total } };
}
