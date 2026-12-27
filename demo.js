// Sample mode for Support Copilot: answers in place of the Claude API when no API key is set.
// respond(body) gets the exact request the app would send to messages.create() and returns
// { json } for the triage (structured output) or { text } for a refined reply. See lib/claude.js.
//
// - The five sample tickets get hand-written triage and replies, in all three tones.
// - Tickets a visitor types get a rule-based triage (category, priority, mood, escalation per KB-09)
//   and a reply built from the help-centre policies, using their name, order number and amounts.
// - "Shorter / Warmer / More formal / Simpler" edit the current reply text.
// The five sample tickets' hand-written triage and replies are data in sample-mode/answers.json.
const { SAMPLES } = require('./sample-mode/answers.json');
const { COMPANY_SIGNATURE, userText } = require('./sample-mode/wording');
const { refine } = require('./sample-mode/refine');

/**
 * A reply's parts per tone ("friendly", "professional", "apologetic"); a part that is the same in
 * every tone can be written once.
 * @typedef {string | Partial<Record<string, string>>} ToneText
 * @typedef {string[] | Partial<Record<string, string[]>>} ToneParas
 * @typedef {{ open?: ToneText, body?: ToneParas, close?: ToneText }} ReplyRecipe
 * @typedef {Omit<TriageResult, 'reply'> & { reply: ReplyRecipe }} SampleAnswer
 * @typedef {ReturnType<typeof triage>} Triage
 */

/** @param {string} system */
function toneOf(system) {
  if (/deeply apologetic/i.test(system)) return 'apologetic';
  if (/polished, professional/i.test(system)) return 'professional';
  return 'friendly';
}

/** The ticket in the request text. @param {string} text @returns {Ticket} */
function parseTicket(text) {
  const head = text.match(/^TICKET (\S+)\nChannel: (\w+)\nCustomer: (.*)\nSubject: (.*)\n\n([\s\S]*)$/);
  if (!head) return { id: 'IC-00000', channel: 'email', customer: 'Customer', subject: '', body: text };
  return {
    id: head[1],
    channel: /** @type {Ticket['channel']} */ (head[2]),
    customer: head[3].trim() || 'Customer',
    subject: head[4].trim(),
    body: head[5].trim(),
  };
}

/** @param {unknown} name */
const firstName = (name) => {
  const n =
    String(name || '')
      .trim()
      .split(/\s+/)[0] || 'there';
  return /^customer$/i.test(n) ? 'there' : n.charAt(0).toUpperCase() + n.slice(1);
};

// ---------- Reply assembly ----------
// parts: { open: { friendly, professional, apologetic }, body: [paragraphs] or { tone: [...] }, close: {tone} }
/**
 * @param {Ticket} t
 * @param {string} tone
 * @param {ReplyRecipe} parts
 */
function assemble(t, tone, parts) {
  const name = firstName(t.customer);
  /**
   * The tone's version of a part (else the friendly one), or the part itself when it is shared.
   * @template {string | string[]} T
   * @param {T | Partial<Record<string, T>> | undefined} v
   * @returns {T | undefined}
   */
  const pick = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? (v[tone] ?? v.friendly) : v);
  const ticketLine =
    t.channel === 'email'
      ? `Your ticket number is ${t.id} if you need to follow up.`
      : `Your ticket number is ${t.id} if you need to follow up${t.channel === 'whatsapp' ? ' 🙏' : '.'}`;
  const open = pick(parts.open);
  const body = pick(parts.body) || [];
  const close = pick(parts.close);
  if (t.channel === 'email') {
    const greet = tone === 'professional' ? `Dear ${name},` : `Hi ${name},`;
    const sign = tone === 'professional' ? `Kind regards,\n${COMPANY_SIGNATURE}` : COMPANY_SIGNATURE;
    return [greet, open, ...body, close, ticketLine, sign].filter(Boolean).join('\n\n');
  }
  // Chat and WhatsApp: a few short lines, no sign-off block.
  return [open, ...body, close, ticketLine].filter(Boolean).join(t.channel === 'whatsapp' ? '\n' : ' ');
}

// ---------- Rule-based triage for tickets a visitor types ----------
/** @param {RegExp} re @param {string} s */
const has = (re, s) => re.test(s);
/** JMD amounts in the text. @param {string} text */
function amountsOf(text) {
  return [...text.matchAll(/(?:JMD|J\$|\$)\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/gi)].map((m) =>
    Number(m[1].replace(/,/g, '')),
  );
}
/** @param {string} text */
function orderNo(text) {
  const m = text.match(/order\s*(?:no\.?|number|#)?\s*#?\s*(\d{4,7})/i) || text.match(/#\s?(\d{4,7})\b/);
  return m ? m[1] : '';
}

/** @param {Ticket} t */
function triage(t) {
  const text = `${t.subject}\n${t.body}`;
  const s = text.toLowerCase();
  const order = orderNo(text);
  const amounts = amountsOf(text);
  const maxAmount = amounts.length ? Math.max(...amounts) : 0;
  const foodSafety = has(
    /smell(ed|s)? (off|bad|funny)|spoil|rotten|mou?ldy|expired|food poison|stomach|vomit|sick after|made (me|us|my \w+) sick|ill after|diarrh/,
    s,
  );
  const threat = has(/\b(kill|hurt|burn|threat)\b|i will (find|come)|watch your back/, s);
  const abusive = has(/\b(idiot|stupid|useless|f+u+c+k|shit|damn you)\b/, s);
  const legal = has(/lawyer|attorney|\bsue\b|court|legal action|small claims/, s);
  const media = has(
    /\bmedia\b|\bnews(paper)?\b|gleaner|observer|go viral|post (this|it) (on|online)|social media|tiktok|facebook|instagram/,
    s,
  );
  const fraud = has(/didn'?t (place|make|order)|not my order|unauthori[sz]ed|someone (used|hacked)|hacked|fraud/, s);
  const third = has(/third time|3rd time|three times|again and again|keep(s)? happening/, s);
  const repeat = third || has(/again|second time|2nd time|twice|another time|still (haven'?t|not|no)/, s);
  const late = has(
    /late|where is|where'?s my|not (here|arrived)|hasn'?t (come|arrived)|still waiting|no show|didn'?t (come|arrive|show)|driver|slot|on the way|eta/,
    s,
  );
  const damaged =
    has(/damag|smash|broke|crack|leak|crush|melt|missing|wrong item|not in (my|the) bag|forgot|short/, s) || foodSafety;
  const refund = has(/refund|money back|reimburs|credit back/, s);
  const billing = has(/charg|billed|billing|invoice|payment|card|overcharg|receipt|price/, s);
  const change = has(
    /change|cancel|move (my|the|tomorrow|today)|reschedul|add (\d|a|an|some|two|three)|remove|swap|different (time|slot|address)/,
    s,
  );
  const account = has(/password|log ?in|sign ?in|account|email address|phone number|can'?t access|locked out/, s);
  const question = has(/^(do|does|can|could|is|are|what|when|how|which|will)\b|\?/, s.trim()) && !damaged && !late;
  const complaint = has(/rude|unprofessional|terrible|worst|disgust|unacceptable|ridiculous|horrible|never again/, s);
  const substitution = has(/substitut|replac(ed|ement) (item|with)|instead of/, s);
  const rewards = has(/points|rewards/, s);

  let category = 'other';
  if (fraud || billing) category = 'billing';
  if (account && !billing) category = 'account';
  if (change) category = 'order_change';
  if (late) category = 'delivery';
  if (damaged) category = 'missing_or_damaged';
  if (refund && !damaged && !billing && !late) category = 'refund';
  if (category === 'other' && complaint) category = 'complaint';
  if (category === 'other' && (question || substitution || rewards)) category = 'product_question';

  const angryWords =
    has(/furious|disgust|unacceptable|ridiculous|outrage|livid|never again|worst|terrible|horrible|joke|fed up/, s) ||
    abusive ||
    threat ||
    /!!/.test(text) ||
    /\b[A-Z]{4,}\b/.test(t.body.replace(/\b(JMD|ASAP|WTF|USD|PDF)\b/g, ''));
  const frustratedWords =
    repeat ||
    has(/tired|annoy|frustrat|disappoint|upset|still|nobody|no one|waiting|\?\?|what is going on|not happy/, s);
  const positiveWords = has(/thank|thanks|appreciate|love|great|awesome|please/, s);
  /** @type {TriageResult['sentiment']} */
  let sentiment = 'neutral';
  if (positiveWords && !damaged && !late && !complaint) sentiment = 'positive';
  if (frustratedWords) sentiment = 'frustrated';
  if (angryWords) sentiment = 'angry';

  /** @type {string[]} */
  const escalations = [];
  if (foodSafety) escalations.push('food safety concern');
  if (threat || abusive) escalations.push('threats or abusive language');
  if (legal || media) escalations.push(legal ? 'legal action mentioned' : 'media / public post mentioned');
  if (fraud) escalations.push('suspected fraud');
  if (third) escalations.push('third contact about the same issue');
  if ((refund || damaged) && maxAmount > 5000)
    escalations.push(`refund over JMD 5,000 (JMD ${maxAmount.toLocaleString('en-US')})`);
  const escalate = escalations.length > 0;

  /** @type {TriageResult['priority']} */
  let priority = 'normal';
  if (category === 'product_question' || (category === 'account' && !fraud)) priority = 'low';
  if (refund || billing || repeat || sentiment === 'angry' || (damaged && maxAmount > 0)) priority = 'high';
  if (foodSafety || threat || (late && has(/now|right now|tonight|guests|today|still waiting|past|over an hour/, s)))
    priority = 'urgent';

  /** @type {string[]} */
  const kb = [];
  /** @param {string} id */
  const add = (id) => {
    if (!kb.includes(id)) kb.push(id);
  };
  if (category === 'delivery') add(late ? 'KB-02' : 'KB-01');
  if (category === 'missing_or_damaged' || category === 'refund') add('KB-03');
  if (category === 'billing') add('KB-06');
  if (category === 'order_change') add('KB-05');
  if (category === 'account') add('KB-08');
  if (substitution) add('KB-04');
  if (rewards) add('KB-07');
  if (category === 'product_question' && !kb.length) add('KB-01');
  if (repeat && !escalate && (damaged || late)) add('KB-07');
  if (escalate) add('KB-09');

  return {
    order,
    amounts,
    maxAmount,
    foodSafety,
    repeat,
    late,
    damaged,
    refund,
    fraud,
    legal,
    media,
    threat,
    abusive,
    category,
    sentiment,
    priority,
    escalate,
    escalations,
    kb,
    substitution,
    rewards,
  };
}

/** @param {Ticket} t @param {Triage} tr */
function issuePhrase(t, tr) {
  const body = t.body.replace(/\s+/g, ' ').trim();
  const first = (body.match(/^[^.!?]+[.!?]?/) || [body])[0].trim();
  if (tr.foodSafety) return 'food that arrived spoiled';
  if (tr.damaged && /missing|forgot|not in/.test(body.toLowerCase())) return 'items missing from your order';
  if (tr.damaged) return 'items that arrived damaged';
  if (tr.late) return "a delivery that still hasn't turned up";
  if (tr.fraud) return "a charge you don't recognise";
  if (tr.category === 'billing') return 'a problem with a charge';
  if (tr.category === 'order_change') return 'a change to your order';
  if (tr.category === 'account') return 'trouble with your account';
  if (tr.category === 'refund') return 'a refund';
  return first.length > 90 ? `${first.slice(0, 87)}…` : first.replace(/[.!?]$/, '');
}

/** @param {Ticket} t @param {string} tone @param {Triage} tr */
function customReply(t, tone, tr) {
  const ord = tr.order ? `order ${tr.order}` : 'your order';
  const amt = tr.maxAmount ? `JMD ${tr.maxAmount.toLocaleString('en-US')}` : '';
  const issue = issuePhrase(t, tr);
  /** @type {Record<string, string>} */
  const open = {
    friendly: `I'm really sorry to hear about ${issue}${tr.repeat ? ", especially when it isn't the first time" : ''}. That's frustrating, and I want to get it sorted for you.`,
    professional: `Thank you for contacting us about ${issue}. I understand how inconvenient this is${tr.repeat ? ', particularly as it has happened before' : ''}, and I will make sure it is resolved.`,
    apologetic: `I'm so sorry about ${issue}${tr.repeat ? ', and even more so that it has happened again' : ''}. That isn't the experience you should have with us, and I take full ownership of putting it right.`,
  };
  if (tr.category === 'product_question' || tr.category === 'other') {
    open.friendly = 'Thanks for reaching out, happy to help with that!';
    open.professional = 'Thank you for your message. I am happy to help.';
    open.apologetic = "Thanks for reaching out, and sorry if this hasn't been clear. I'm happy to help.";
  }
  /** @type {string[]} */
  const body = [];
  if (tr.foodSafety) {
    body.push(
      `I've flagged ${ord} as a food-safety concern, which goes straight to a supervisor for review${amt ? `, along with your request for ${amt}` : ''}. They'll be in touch with you directly.`,
    );
    body.push(
      'If you still have the item or its packaging, a photo of it and the label would help us trace what went wrong. And if anyone feels unwell, please do see a doctor.',
    );
  } else if (tr.category === 'missing_or_damaged') {
    if (tr.maxAmount > 5000)
      body.push(
        `Because the amount is over JMD 5,000, I've passed ${ord} to a supervisor to approve the refund, and they'll confirm it with you.`,
      );
    else
      body.push(
        `I can refund the affected items on ${ord}${amt ? ` (${amt})` : ''} either as store credit, which is instant, or back to your card, which takes 5 to 10 business days. Just let me know which you prefer.`,
      );
    body.push(
      'Could you reply with a photo of the items? It helps us process this quickly and fix the problem at our end.',
    );
  } else if (tr.category === 'delivery') {
    body.push(
      `I'm checking your driver's live status for ${ord} now and will update you shortly with an arrival time.`,
    );
    body.push(
      "If the driver ends up more than 30 minutes past your slot, a JMD 600 credit is added to your account automatically within 24 hours. If the delivery can't be made, I'll book you the next available slot with priority and refund the delivery fee.",
    );
  } else if (tr.category === 'billing') {
    if (tr.fraud)
      body.push(
        `I've passed this to a supervisor to review as a possible unauthorised charge, and they'll contact you directly. Please don't share your password or full card number with anyone, including us.`,
      );
    else
      body.push(
        `We authorise your card at checkout and charge the final amount after delivery, so a pending hold can briefly show alongside the charge; a duplicate pending hold usually drops off within 3 to 5 business days. I'm checking ${ord} now, and if you were charged twice, the extra amount is refunded in full and escalated to our billing team.`,
      );
  } else if (tr.category === 'order_change') {
    body.push(
      `Orders can be changed or cancelled free of charge until our shopper starts picking, usually about 2 hours before the delivery slot, and items can be added up to 3 hours before it. I'm updating ${ord} for you now and will confirm once it's done.`,
    );
  } else if (tr.category === 'account') {
    body.push(
      'You can reset your password any time with "Forgot password" on the login page. To change the email or phone number on your account, please reply with your last order number and delivery address so I can verify it\'s you.',
    );
  } else if (tr.category === 'refund') {
    if (tr.maxAmount > 5000)
      body.push(
        `As the amount is over JMD 5,000, I've passed your refund request for ${ord} to a supervisor for approval, and they'll confirm it with you.`,
      );
    else
      body.push(
        `I'm looking into ${ord} now. Refunds go back to your card within 5 to 10 business days, or as store credit straight away if you'd prefer.`,
      );
  } else if (tr.category === 'complaint') {
    body.push(
      `Thank you for telling us. I've added your feedback to ${ord} and passed it to the team lead so it's followed up properly.`,
    );
  } else if (tr.substitution) {
    body.push(
      "If something's out of stock, our shoppers pick a similar item at the same or lower price, unless you chose 'No substitutions' at checkout. You can also reject a substitution at the door and you won't be charged for it.",
    );
  } else if (tr.rewards) {
    body.push(
      'You earn 1 point for every JMD 100 you spend, and 500 points take JMD 500 off an order. Points post 24 hours after delivery and stay active as long as you order at least once every 12 months.',
    );
  } else {
    body.push(
      'We deliver across Kingston and St Andrew, plus Portmore and Spanish Town, in 2-hour slots from 8 a.m. to 8 p.m. Monday to Saturday (10 a.m. to 4 p.m. on Sundays). Delivery is JMD 600, or free on orders over JMD 12,000.',
    );
  }
  if (tr.escalate && !/supervisor/.test(body.join(' ')))
    body.push(
      tr.maxAmount > 5000 && (tr.refund || tr.damaged)
        ? `Because the refund is over JMD 5,000, I've passed it to a supervisor to approve, and they'll confirm it with you.`
        : "I've also asked a supervisor to review this so it gets the attention it needs.",
    );
  const close =
    ['product_question', 'other'].includes(tr.category) && !tr.escalate
      ? {
          friendly: "Let me know if there's anything else I can help with!",
          professional: 'Please let us know if there is anything else we can help with.',
          apologetic: "If there's anything else I can help with, just let me know.",
        }
      : {
          friendly: `Thanks for your patience, ${firstName(t.customer)}.`,
          professional: 'Thank you for your patience.',
          apologetic: 'Again, I am truly sorry for the trouble.',
        };
  if (t.channel !== 'email') {
    // Chat and WhatsApp: keep it to a few short sentences.
    const short = body.map((p) => (p.match(/^[^.!?]+[.!?]/) || [p])[0]);
    return assemble(t, tone, {
      open: { [tone]: open[tone].split(/(?<=[.!])\s/)[0] },
      body: { [tone]: short },
      close: {},
    });
  }
  return assemble(t, tone, { open, body: { [tone]: body }, close });
}

/**
 * @param {Ticket} t
 * @param {string} tone
 * @returns {TriageResult}
 */
function customAnalysis(t, tone) {
  const tr = triage(t);
  const name = firstName(t.customer) === 'there' ? 'The customer' : firstName(t.customer);
  const ord = tr.order ? ` (order ${tr.order})` : '';
  const what = issuePhrase(t, tr)
    .replace(/\byour\b/g, 'their')
    .replace(/\byou don't\b/g, "they don't");
  const asked = t.body
    .replace(/^\s*(hi|hello|hey|good (morning|afternoon|evening))[^a-z0-9]*(there|team)?[,!.\s]*/i, '')
    .match(/^[^.!?]*\?/);
  /** What the customer wants, by category. @type {Record<string, string>} */
  const goals = {
    delivery: tr.refund
      ? `Their money back${tr.maxAmount ? ` (JMD ${tr.maxAmount.toLocaleString('en-US')})` : ''} for the late delivery, and an answer on where the order is.`
      : 'To get the order delivered as soon as possible and know when it will arrive.',
    missing_or_damaged: tr.refund
      ? 'A refund for the affected items.'
      : 'A refund or replacement for the affected items.',
    refund: 'To get their money back.',
    billing: tr.fraud
      ? 'To have the unrecognised charge investigated and reversed.'
      : 'To confirm the charge is correct and get any overcharge refunded.',
    order_change: 'To have the order updated as requested.',
    account: 'To regain access to or update their account.',
    product_question: 'A clear answer to their question.',
    complaint: 'To be heard and see the problem addressed.',
    other: 'A helpful answer to their message.',
  };
  /** @type {string[]} */
  const steps = [];
  if (tr.escalate) steps.push(`Escalate to a supervisor: ${tr.escalations.join(', ')} (KB-09).`);
  /** The usual next steps, by category. @type {Record<string, string[]>} */
  const S = {
    delivery: [
      `Check the driver's live status${ord} in the dispatch tool.`,
      'Update the customer with an ETA.',
      'If more than 30 minutes past the slot, confirm the automatic JMD 600 credit; if missed, offer a priority slot and refund the delivery fee (KB-02).',
    ],
    missing_or_damaged: [
      'Ask for a photo of the affected items (KB-03).',
      tr.maxAmount > 5000
        ? 'Get supervisor approval before refunding (over JMD 5,000).'
        : 'Refund the item value as store credit (instant) or to the card (5-10 business days).',
      'Log the issue for the packing team.',
    ],
    refund: [
      'Check the order and the reason for the refund.',
      tr.maxAmount > 5000 ? 'Get supervisor approval (over JMD 5,000).' : 'Issue the refund within the agent limit.',
      'Confirm the refund method and timing with the customer.',
    ],
    billing: tr.fraud
      ? [
          'Do not ask for a password or full card number (KB-08).',
          'Pass the details to the supervisor for a fraud review.',
        ]
      : [
          'Compare the card entries with the order in billing (authorisation hold vs final charge).',
          'If it is a pending hold, explain it drops off in 3-5 business days.',
          'If double-charged, refund in full and escalate to billing (KB-06).',
        ],
    order_change: [
      'Check whether picking has started (free changes until then, KB-05).',
      'Make the requested change in the order.',
      'Confirm the update with the customer.',
    ],
    account: [
      'Point them to "Forgot password" for log-in issues.',
      'Verify with the last order number and delivery address before changing email or phone (KB-08).',
    ],
    product_question: ['Answer from the help-centre article.', 'Offer any further help.'],
    complaint: ['Acknowledge the feedback and log it on the order.', 'Pass it to the team lead for follow-up.'],
    other: ['Clarify what the customer needs if unclear.', 'Answer or route to the right team.'],
  };
  steps.push(...S[tr.category]);
  const note = [
    `${tr.category.replace(/_/g, ' ')} | priority ${tr.priority} | mood ${tr.sentiment}`,
    tr.order && `order ${tr.order}`,
    tr.amounts.length && `amounts mentioned: ${tr.amounts.map((a) => `JMD ${a.toLocaleString('en-US')}`).join(', ')}`,
    tr.repeat && 'repeat issue',
    tr.escalate && `escalated: ${tr.escalations.join(', ')}`,
  ]
    .filter(Boolean)
    .join('; ');
  return {
    summary:
      asked && ['product_question', 'other', 'account'].includes(tr.category)
        ? `${name} asked: "${asked[0].trim().replace(/^./, (c) => c.toUpperCase())}"${ord}`
        : `${name} wrote in about ${what}${ord}.`,
    customer_goal: goals[tr.category],
    category: tr.category,
    priority: tr.priority,
    sentiment: tr.sentiment,
    kb_articles: tr.kb,
    escalate: tr.escalate,
    escalation_reason: tr.escalate
      ? `${tr.escalations.map((e) => e.charAt(0).toUpperCase() + e.slice(1)).join('; ')} (KB-09).`
      : '',
    next_steps: steps.slice(0, 5),
    reply: customReply(t, tone, tr),
    internal_note: `${note}.`,
  };
}

/** @param {ClaudeRequest} body @returns {TriageResult} */
function analysis(body) {
  const t = parseTicket(userText(body));
  // server.js always sends the system prompt as text.
  const tone = toneOf(/** @type {string} */ (body.system || ''));
  const sample = /** @type {Record<string, SampleAnswer>} */ (SAMPLES)[t.id];
  if (sample) {
    const { reply, ...rest } = sample;
    return { ...rest, reply: assemble(t, tone, reply) };
  }
  return customAnalysis(t, tone);
}

module.exports = {
  /** @param {ClaudeRequest} body */
  respond(body) {
    if (body?.output_config?.format?.type === 'json_schema') return { json: analysis(body) };
    return { text: refine(body) };
  },
  _test: { triage, refine },
};
