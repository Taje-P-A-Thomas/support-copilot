// Shared pieces of the Support Copilot's sample mode (demo.js): the team signature, reading the
// request text, and splitting or cleaning sentences.
const COMPANY_SIGNATURE = 'The Island Cart Support Team';

// ---------- Reading the request ----------
/** The text of the newest message. @param {ClaudeRequest} body */
function userText(body) {
  const msgs = Array.isArray(body?.messages) ? body.messages : [];
  const last = msgs[msgs.length - 1];
  if (!last) return '';
  return typeof last.content === 'string'
    ? last.content
    : (last.content || []).flatMap((b) => (b?.type === 'text' ? [b.text] : [])).join('\n');
}

/** @param {string} p @returns {string[]} */
const sentences = (p) => p.split(/(?<=[.!?✅🙏👋🧊])\s+(?=[A-Z0-9"“(•])/u).filter(Boolean);

/** @param {string} s */
const stripEmoji = (s) =>
  s
    .replace(/([^.!?\s])\s*\p{Extended_Pictographic}\uFE0F?\s+(?=[A-Z])/gu, '$1. ')
    .replace(/([^.!?\s])\s*\p{Extended_Pictographic}\uFE0F?\s*$/gu, '$1.')
    .replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, '')
    .replace(/ {2,}/g, ' ')
    .replace(/ +([.,!?])/g, '$1')
    .trim();

module.exports = { COMPANY_SIGNATURE, userText, sentences, stripEmoji };
