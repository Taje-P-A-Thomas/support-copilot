// Sample-mode refining of a drafted reply for the Support Copilot: shorter, warmer, more formal or
// simpler, keeping the greeting, the ticket number and the channel's layout (email, chat, WhatsApp).
const { COMPANY_SIGNATURE, userText, sentences, stripEmoji } = require('./wording');

// ---------- Refining a reply ----------
/**
 * A reply split into its parts. `mode` is its layout: paragraphs (email), lines (WhatsApp) or
 * sentences in one paragraph (chat).
 * @typedef {{ mode: 'para' | 'line' | 'inline', greet: string, paras: string[], ticketLine: string,
 *   sign: string[] }} ReplyParts
 */

/**
 * @param {string} reply
 * @param {string} ticketId
 * @returns {ReplyParts}
 */
function splitReply(reply, ticketId) {
  // Email replies use blank lines between paragraphs; WhatsApp uses single lines; chat is one paragraph.
  /** @type {ReplyParts['mode']} */
  let mode = 'para';
  let paras = reply
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paras.length === 1 && /\n/.test(paras[0])) {
    mode = 'line';
    paras = paras[0]
      .split('\n')
      .map((p) => p.trim())
      .filter(Boolean);
  } else if (paras.length === 1) {
    mode = 'inline';
    paras = sentences(paras[0]);
  }
  /** @param {string} p */
  const isGreet = (p) => /^(hi|hello|hey|dear|good (morning|afternoon|evening))\b[^\n]{0,40},$/i.test(p);
  /** @param {string} p */
  const isSign = (p) =>
    /island cart support team|^kind regards|^best regards|^regards|^sincerely|^warm (regards|wishes)|^with thanks/i.test(
      p,
    );
  // shift() and pop() only run when there is a paragraph to take.
  const greet = mode === 'para' && paras.length > 1 && isGreet(paras[0]) ? /** @type {string} */ (paras.shift()) : '';
  /** @type {string[]} */
  const sign = [];
  while (mode === 'para' && paras.length && isSign(paras[paras.length - 1]))
    sign.unshift(/** @type {string} */ (paras.pop()));
  let ticketLine = '';
  const ti = paras.findIndex((p) => p.includes(ticketId) && /ticket/i.test(p));
  if (ti >= 0) ticketLine = paras.splice(ti, 1)[0];
  return { mode, greet, paras, ticketLine, sign };
}

/** @param {ReplyParts} parts */
const join = ({ mode, greet, paras, ticketLine, sign }) => {
  if (mode === 'inline') {
    // Chat: the ticket line ends the message.
    return [...paras, ticketLine].filter(Boolean).join(' ');
  }
  return [greet, ...paras, ticketLine, ...sign].filter(Boolean).join(mode === 'line' ? '\n' : '\n\n');
};

/** @param {ReplyParts} parts @returns {ReplyParts} */
function shorter(parts) {
  if (parts.mode !== 'para') {
    // Chat / WhatsApp: drop pleasantries, keep the sentences that carry the facts.
    const all = parts.paras.flatMap((p) => sentences(p));
    const keep = all.filter(
      (x, i) => i === 0 || /\d|refund|credit|will|we'?ll|i'?ll|i'?m checking|photo|supervisor|confirm|fee/i.test(x),
    );
    const trimmed = keep.slice(0, 3).map((x) => x.replace(/\s*\([^)]*\)/g, ''));
    return { ...parts, paras: parts.mode === 'line' ? trimmed : [trimmed.join(' ')] };
  }
  /** @type {string[]} */
  const out = [];
  parts.paras.forEach((p, i) => {
    if (/^here'?s what|^for order|^to put this right|•/im.test(p)) {
      // Keep a bullet list but trim each bullet to its first clause.
      const lines = p.split('\n').map((l) =>
        l
          .replace(/,? (together with|plus|whichever|just reply|please let us know)[^.]*\./i, '.')
          .replace(/\.{2,}/g, '.')
          .replace(/ \. /g, '. '),
      );
      out.push(lines.slice(0, 4).join('\n'));
      return;
    }
    const ss = sentences(p);
    if (i === 0) out.push(ss[0]);
    else {
      const key = ss.filter((x) => /\d|refund|credit|will|we'?ll|i'?ll|i'?m|photo|supervisor|confirm/i.test(x));
      if (key.length) out.push(key.slice(0, 2).join(' '));
    }
  });
  const closeless = out.filter((p) => !/^(thanks|thank you|again,)/i.test(p));
  return { ...parts, paras: (closeless.length ? closeless : out).map((p) => p.replace(/\.{2,}/g, '.')) };
}

/** @param {ReplyParts} parts @param {string} name  the customer's first name, or "there" @returns {ReplyParts} */
function warmer(parts, name) {
  const paras = [...parts.paras];
  const greet = parts.greet ? parts.greet.replace(/^dear /i, 'Hi ') : parts.greet;
  const hasThanks = paras.some((p) =>
    /thank(s| you)( so much)? for (reaching out|letting us know|telling us|your patience|checking)/i.test(p),
  );
  if (!hasThanks && paras.length) {
    const lead = paras[0].match(/^((?:hi|hello|hey)\b[^!.,]*[!.,]\s*(?:\p{Extended_Pictographic}\uFE0F?\s*)?)/iu);
    if (lead) paras[0] = `${lead[1]}Thanks so much for reaching out! ${paras[0].slice(lead[1].length)}`.trim();
    else paras[0] = `Thank you so much for reaching out${greet || name === 'there' ? '' : `, ${name}`}. ${paras[0]}`;
  }
  if (!/we really appreciate|means a lot/i.test(paras.join(' '))) {
    const extra =
      parts.mode === 'para'
        ? "We really appreciate you choosing Island Cart, and I'll personally keep an eye on this until it's fully sorted."
        : `We really appreciate you${name !== 'there' ? `, ${name}` : ''}${parts.mode === 'line' ? ' 💛' : '!'}`;
    const last = paras.length - 1;
    if (last >= 0 && /^(thanks|thank you|again,)/i.test(paras[last])) paras.splice(last, 0, extra);
    else paras.push(extra);
  }
  const sign = parts.sign.map((x) => x.replace(/^kind regards,?\n?/i, 'Warm wishes,\n'));
  return { ...parts, greet, paras, sign };
}

/** @typedef {[RegExp, string | ((match: string) => string)]} Swap */

/**
 * text.replace(re, to) for a replacement that is a string or a function.
 * @param {string} text
 * @param {Swap} swap
 */
const applySwap = (text, [re, to]) => (typeof to === 'string' ? text.replace(re, to) : text.replace(re, to));

/** @type {Swap[]} */
const CONTRACTIONS = [
  [/\bI'm\b/g, 'I am'],
  [/\bI've\b/g, 'I have'],
  [/\bI'll\b/g, 'I will'],
  [/\bI'd\b/g, 'I would'],
  [/\bwe'll\b/gi, (m) => (m[0] === 'W' ? 'We will' : 'we will')],
  [/\bwe're\b/gi, (m) => (m[0] === 'W' ? 'We are' : 'we are')],
  [/\bwe've\b/gi, (m) => (m[0] === 'W' ? 'We have' : 'we have')],
  [/\byou're\b/gi, (m) => (m[0] === 'Y' ? 'You are' : 'you are')],
  [/\byou'll\b/gi, (m) => (m[0] === 'Y' ? 'You will' : 'you will')],
  [/\byou've\b/gi, (m) => (m[0] === 'Y' ? 'You have' : 'you have')],
  [/\bit's\b/gi, (m) => (m[0] === 'I' ? 'It is' : 'it is')],
  [/\bthat's\b/gi, (m) => (m[0] === 'T' ? 'That is' : 'that is')],
  [/\bthere's\b/gi, (m) => (m[0] === 'T' ? 'There is' : 'there is')],
  [/\bhere's\b/gi, (m) => (m[0] === 'H' ? 'Here is' : 'here is')],
  [/\blet's\b/gi, (m) => (m[0] === 'L' ? 'Let us' : 'let us')],
  [/\bcan't\b/gi, 'cannot'],
  [/\bdon't\b/gi, (m) => (m[0] === 'D' ? 'Do not' : 'do not')],
  [/\bdoesn't\b/gi, 'does not'],
  [/\bdidn't\b/gi, 'did not'],
  [/\bisn't\b/gi, 'is not'],
  [/\baren't\b/gi, 'are not'],
  [/\bwasn't\b/gi, 'was not'],
  [/\bwon't\b/gi, 'will not'],
  [/\bshouldn't\b/gi, 'should not'],
  [/\bhasn't\b/gi, 'has not'],
  [/\bhaven't\b/gi, 'have not'],
  [/\bthey'll\b/gi, (m) => (m[0] === 'T' ? 'They will' : 'they will')],
  [/\bthey're\b/gi, (m) => (m[0] === 'T' ? 'They are' : 'they are')],
];

/** @param {ReplyParts} parts @param {string} name @returns {ReplyParts} */
function formal(parts, name) {
  /** @param {string} s */
  const fix = (s) => {
    let out = stripEmoji(s);
    for (const swap of CONTRACTIONS) out = applySwap(out, swap);
    return out
      .replace(/\bThanks\b/g, 'Thank you')
      .replace(/\bthanks\b/g, 'thank you')
      .replace(/!+/g, '.')
      .replace(/\bNo problem at all\b/gi, 'Certainly')
      .replace(/\bhappy to sort that out\b/gi, 'pleased to arrange this')
      .replace(/\bjust (reply|let me know)/gi, (m, w) => `${m[0] === 'J' ? 'Please' : 'please'} ${w}`)
      .replace(/\bsorted\b/g, 'resolved')
      .replace(/\bquick confirmation\b/g, 'confirmation');
  };
  const greet = parts.greet ? `Dear ${name !== 'there' ? name : 'Customer'},` : '';
  const paras = parts.paras
    .map(fix)
    .map((p, i) =>
      i === 0 && parts.mode !== 'para' ? p.replace(/^(?:hi|hey)\s+([^.!,]+)[.!,]\s*/i, 'Hello $1. ') : p,
    );
  const sign = parts.sign.length ? [`Kind regards,\n${COMPANY_SIGNATURE}`] : [];
  return { ...parts, greet, paras, ticketLine: fix(parts.ticketLine), sign };
}

/** @type {Swap[]} */
const SIMPLE_WORDS = [
  [/\binconvenience\b/gi, 'trouble'],
  [/\bapproximately\b/gi, 'about'],
  [/\bassistance\b/gi, 'help'],
  [/\bregarding\b/gi, 'about'],
  [/\bensure\b/gi, 'make sure'],
  [/\breceive\b/gi, 'get'],
  [/\breceiving\b/gi, 'getting'],
  [/\badditional\b/gi, 'extra'],
  [/\bhowever\b/gi, 'but'],
  [/\btherefore\b/gi, 'so'],
  [/\bpurchase\b/gi, 'buy'],
  [/\bimmediately\b/gi, 'right away'],
  [/\bauthori[sz]ation\b/gi, 'hold'],
  [/\bauthori[sz]e\b/gi, 'hold the money on'],
  [/\bin recognition of\b/gi, 'because of'],
  [/\bescalated\b/gi, 'passed up'],
  [/\bprocess\b/gi, 'sort out'],
  [/\bcomplete the refund\b/gi, 'finish the refund'],
  [/\bfalls well short of the standard you should expect from us\b/gi, 'is not good enough'],
  [/\bentirely\b/gi, 'all'],
  [/\bconcerning\b/gi, 'worrying'],
];

/** @param {ReplyParts} parts @returns {ReplyParts} */
function simpler(parts) {
  /** @param {string} p */
  const simplify = (p) => {
    let out = p;
    for (const swap of SIMPLE_WORDS) out = applySwap(out, swap);
    // Break long sentences at natural joins.
    return out
      .split('\n')
      .map((line) =>
        line
          .replace(/,? and then /g, '. Then ')
          .replace(/; /g, '. ')
          .replace(/:\s(?=[a-zA-Z])(?![^•]*\n)/g, '. ')
          .replace(/([^.!?]{70,}?), and (?=(?:I|we|you|it|they|our)\b)/g, '$1. And ')
          .replace(/, (so|because|but) (?=\w+ \w+ \w+)/g, (m, w) => `. ${w.charAt(0).toUpperCase() + w.slice(1)} `)
          .replace(/\. ([a-z])/g, (m, c) => `. ${c.toUpperCase()}`),
      )
      .join('\n');
  };
  return { ...parts, paras: parts.paras.map(simplify) };
}

/**
 * The reply changed as the agent asked (shorter, warmer, more formal, simpler).
 * @param {ClaudeRequest} body  the /api/refine request server.js sends
 */
function refine(body) {
  const text = userText(body);
  // server.js always sends the system prompt as text.
  const system = /** @type {string} */ (body.system || '');
  const ticketId = (system.match(/ticket number (\S+?)\./) || [])[1] || '';
  const cur = (text.match(/Current reply:\n([\s\S]*?)\n\nInstruction:/) || [])[1] || text;
  const instruction = ((text.match(/\n\nInstruction: ([\s\S]*)$/) || [])[1] || '').toLowerCase();
  const greetName = (cur.match(/^(?:hi|hello|hey|dear)\s+([^,\n]+),/im) || [])[1] || 'there';
  let parts = splitReply(cur.trim(), ticketId || '§§');
  /** @type {((p: ReplyParts) => ReplyParts)[]} */
  const steps = [];
  if (/\bshorter\b|\bbrief|concise|\btrim\b|\bcut\b|less words|fewer words/.test(instruction)) steps.push(shorter);
  if (/warm|friendl|personal|kind/.test(instruction)) steps.push((p) => warmer(p, greetName.split(' ')[0]));
  if (/formal|professional|polite/.test(instruction)) steps.push((p) => formal(p, greetName.split(' ')[0]));
  if (/simple|plain|easy|short sentences/.test(instruction)) steps.push(simpler);
  for (const step of steps) parts = step(parts);
  if (ticketId && !join(parts).includes(ticketId))
    parts.ticketLine = `Your ticket number is ${ticketId} if you need to follow up.`;
  const out = join(parts);
  return out.trim() || cur;
}

module.exports = { splitReply, join, shorter, warmer, CONTRACTIONS, formal, SIMPLE_WORDS, simpler, refine };
