// Sample mode for Support Copilot: answers in place of the Claude API when no API key is set.
// respond(body) gets the exact request the app would send to messages.create() and returns
// { json } for the triage (structured output) or { text } for a refined reply. See lib/claude.js.
//
// - The five sample tickets get hand-written triage and replies, in all three tones.
// - Tickets a visitor types get a rule-based triage (category, priority, mood, escalation per KB-09)
//   and a reply built from the help-centre policies, using their name, order number and amounts.
// - "Shorter / Warmer / More formal / Simpler" edit the current reply text.

const COMPANY_SIGNATURE = 'The Island Cart Support Team';

// ---------- Reading the request ----------
function userText(body) {
  const msgs = Array.isArray(body?.messages) ? body.messages : [];
  const last = msgs[msgs.length - 1];
  if (!last) return '';
  return typeof last.content === 'string'
    ? last.content
    : (last.content || [])
        .filter((b) => b?.type === 'text')
        .map((b) => b.text)
        .join('\n');
}

function toneOf(system) {
  if (/deeply apologetic/i.test(system)) return 'apologetic';
  if (/polished, professional/i.test(system)) return 'professional';
  return 'friendly';
}

function parseTicket(text) {
  const head = text.match(/^TICKET (\S+)\nChannel: (\w+)\nCustomer: (.*)\nSubject: (.*)\n\n([\s\S]*)$/);
  if (!head) return { id: 'IC-00000', channel: 'email', customer: 'Customer', subject: '', body: text };
  return {
    id: head[1],
    channel: head[2],
    customer: head[3].trim() || 'Customer',
    subject: head[4].trim(),
    body: head[5].trim(),
  };
}

const firstName = (name) => {
  const n =
    String(name || '')
      .trim()
      .split(/\s+/)[0] || 'there';
  return /^customer$/i.test(n) ? 'there' : n.charAt(0).toUpperCase() + n.slice(1);
};

// ---------- Reply assembly ----------
// parts: { open: { friendly, professional, apologetic }, body: [paragraphs] or { tone: [...] }, close: {tone} }
function assemble(t, tone, parts) {
  const name = firstName(t.customer);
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

// ---------- The five sample tickets ----------
const SAMPLES = {
  'IC-10482': {
    summary:
      'Kimberley received two smashed egg trays (JMD 1,800 each) and juice-soaked bread on order #88213, the second damaged delivery this month; she has photos.',
    customer_goal: 'To be refunded for the damaged items and to stop receiving broken eggs in her deliveries.',
    category: 'missing_or_damaged',
    priority: 'high',
    sentiment: 'frustrated',
    kb_articles: ['KB-03', 'KB-07'],
    escalate: false,
    escalation_reason: '',
    next_steps: [
      'Ask Kimberley to reply with her photos of the eggs, juice and bread (KB-03 needs a photo for damaged items).',
      'Refund both egg trays (JMD 3,600) plus the juice and bread at their order prices, as store credit (instant) or to her card (5-10 business days), whichever she picks.',
      'If the juice and bread take the total over JMD 5,000, get supervisor approval before issuing it (KB-03).',
      'Add 300 goodwill Rewards points for the repeat issue (KB-07).',
      'Flag order #88213 to the packing team: second damaged-eggs complaint from this customer this month.',
    ],
    internal_note:
      'Repeat damage: 2nd smashed-eggs delivery this month for this customer (order #88213). 2 egg trays JMD 3,600 + leaking juice box + bread. Refund within agent limit unless juice/bread push it over JMD 5,000. Offered 300 goodwill points. Next contact on the same issue = 3rd contact, escalate per KB-09.',
    reply: {
      open: {
        friendly:
          "Two trays of smashed eggs, and juice leaking all over your bread, for the second time this month: I completely understand why you're tired of this. You should be able to unpack your groceries without wondering what's broken, and I'm sorry we let you down again.",
        professional:
          'Thank you for letting us know, and for keeping photos. Receiving two damaged egg trays and juice-soaked bread for the second time this month falls well short of the standard you should expect from us.',
        apologetic:
          'I am truly sorry. Opening your order to find two trays of eggs smashed again, with the juice box leaking all over your bread, is exactly what should never happen, and the fact that it is the second time this month is entirely on us. I take full ownership of this.',
      },
      body: {
        friendly: [
          "Here's what I'm doing for order #88213:\n• A refund for both egg trays (JMD 3,600), plus the juice box and the bread it soaked.\n• You choose how you get it: store credit is instant, or a refund to your card takes 5 to 10 business days. Just reply and let me know which you prefer.\n• I'm also adding 300 Island Cart Rewards points to your account for the trouble.",
          "Could you reply with the photos you took? They help us process the refund and show our packing team exactly what went wrong, so it doesn't happen a third time.",
        ],
        professional: [
          'For order #88213, we will:\n• Refund both egg trays (JMD 3,600), together with the juice box and the bread that was damaged.\n• Issue the refund as store credit, which is instant, or to your card, which takes 5 to 10 business days. Please let us know which you prefer.\n• Add 300 Island Cart Rewards points to your account in recognition of the repeated issue.',
          'Please reply with the photos you took. They allow us to complete the refund and to address the packing issue with our team.',
        ],
        apologetic: [
          "To put this right on order #88213:\n• I'm refunding both egg trays (JMD 3,600), plus the juice box and the bread it ruined.\n• You can have it as store credit straight away, or back on your card within 5 to 10 business days, whichever is easier for you.\n• I'm adding 300 Island Cart Rewards points to your account. I know points don't undo a second spoiled delivery, but I want you to know we've heard you.",
          "When you have a moment, please send the photos you took. I'll share them with our packing team so they can see exactly what went wrong and make sure it doesn't happen again.",
        ],
      },
      close: {
        friendly: 'Thanks for bearing with us, Kimberley.',
        professional: 'Thank you for your patience while we resolve this.',
        apologetic: 'Again, I am so sorry, Kimberley.',
      },
    },
  },
  'IC-10483': {
    summary:
      "Andre's order 88240 (4-6 PM slot) still hadn't arrived at 6:50 PM, nobody called, and he has guests arriving at 8.",
    customer_goal: 'To know exactly where his order is and get it delivered before his guests arrive at 8 PM.',
    category: 'delivery',
    priority: 'urgent',
    sentiment: 'frustrated',
    kb_articles: ['KB-02', 'KB-01'],
    escalate: false,
    escalation_reason: '',
    next_steps: [
      "Check the driver's live status for order 88240 in the dispatch tool right now.",
      'Message Andre back in this chat with a firm ETA within a few minutes.',
      'Confirm the JMD 600 late-delivery credit (driver is 50 minutes past the slot, so it applies automatically within 24 hours).',
      'If the driver cannot reach him, treat it as missed: offer the next available slot with priority and refund the delivery fee (KB-02).',
    ],
    internal_note:
      'Live late delivery: order 88240, 4-6 PM slot, 50 min past slot end at 6:50 PM, no call from driver. Customer has guests at 8 PM. Qualifies for automatic JMD 600 credit (KB-02). Chase dispatch now; if missed, priority next slot + delivery fee refund.',
    reply: {
      open: {
        friendly:
          "Andre, I know you've got guests coming at 8, so an order that's 50 minutes late with no call is the last thing you need. I'm on it right now.",
        professional:
          'Andre, thank you for your patience. Your order should have arrived by 6 PM, and I understand the time pressure with guests arriving at 8.',
        apologetic:
          "Andre, I'm really sorry: your order should have been with you by 6, nobody called, and you've got guests at 8. That's not okay, and I'm on it right now.",
      },
      body: {
        friendly: [
          "I'm checking your driver's live location for order 88240 and will message you back here in a few minutes with a firm arrival time. Because it's more than 30 minutes past your slot, a JMD 600 credit will go on your account automatically within 24 hours.",
        ],
        professional: [
          "I am checking your driver's live status for order 88240 now and will update you here within a few minutes with a confirmed arrival time. As the delivery is more than 30 minutes past your slot, a JMD 600 credit will be applied to your account automatically within 24 hours.",
        ],
        apologetic: [
          "I'm checking exactly where your driver is with order 88240 and I'll come back to you here within a few minutes with a firm time. Since it's more than 30 minutes past your slot, a JMD 600 credit will be added to your account automatically within 24 hours.",
        ],
      },
      close: {},
    },
  },
  'IC-10484': {
    summary: 'Sasha-Gaye sees two JMD 9,460 charges on her card from yesterday for a single order, 88197.',
    customer_goal: 'To confirm whether she was charged twice and get any duplicate charge removed.',
    category: 'billing',
    priority: 'high',
    sentiment: 'neutral',
    kb_articles: ['KB-06'],
    escalate: false,
    escalation_reason: '',
    next_steps: [
      'Look up order 88197 in billing and check whether one of the JMD 9,460 entries is the checkout authorisation hold.',
      'If it is a pending hold, tell Sasha-Gaye it usually drops off within 3-5 business days.',
      'If both charges have posted, confirm the double charge, refund it in full and escalate to billing (KB-06).',
      'Reply with the outcome; do not ask for her full card number.',
    ],
    internal_note:
      'Possible duplicate charge: 2 x JMD 9,460 on order 88197 (yesterday). Most likely the authorisation hold plus the final charge (KB-06). If both posted, refund in full and escalate to billing. Customer is polite and calm.',
    reply: {
      open: {
        friendly:
          'Seeing the same JMD 9,460 twice on your card for one order would worry anyone, so thank you for checking with us right away.',
        professional:
          'Thank you for contacting us about the two JMD 9,460 charges for order 88197. I understand how concerning an unexpected duplicate charge can be.',
        apologetic:
          "I'm sorry for the worry this has caused. Seeing JMD 9,460 come off your card twice for one order is stressful, and I want to get you a clear answer quickly.",
      },
      body: {
        friendly: [
          "Here's what's most likely happening: when you check out, we place a temporary hold on your card, and then charge the final amount after delivery. For a short time, both can show up. A duplicate pending hold usually drops off on its own within 3 to 5 business days.",
          'I\'m checking order 88197 now to confirm. If both charges have actually gone through, we\'ll refund the extra JMD 9,460 in full and our billing team will follow it through. It would help to know whether both entries show as "pending" or "posted" in your banking app.',
        ],
        professional: [
          'When an order is placed, we authorise the card at checkout and charge the final amount after delivery, so both entries may appear for a short period. A duplicate pending authorisation normally drops off within 3 to 5 business days.',
          'I am reviewing order 88197 to confirm. If both charges have been completed, the duplicate JMD 9,460 will be refunded in full and the matter escalated to our billing team. It would help to know whether both entries appear as "pending" or "posted" on your statement.',
        ],
        apologetic: [
          'The most common cause is our checkout hold: we authorise your card when you order and charge the final amount after delivery, so for a little while both can appear. That extra pending hold usually disappears within 3 to 5 business days.',
          'I\'m checking order 88197 right now. If you really were charged twice, the extra JMD 9,460 will be refunded in full and our billing team will make sure it\'s handled. If you can, let me know whether both entries say "pending" or "posted" in your banking app.',
        ],
      },
      close: {
        friendly: "I'll be back in touch as soon as I've confirmed.",
        professional: 'We will update you as soon as our review is complete.',
        apologetic: "I'll update you as soon as I've confirmed, and I'm sorry again for the worry.",
      },
    },
  },
  'IC-10485': {
    summary:
      "Michael wants to move tomorrow's delivery for order 88255 from 10-12 to a slot after 3 PM and add 2 bags of ice.",
    customer_goal: 'A later delivery slot tomorrow (after 3 PM) with 2 bags of ice added to the order.',
    category: 'order_change',
    priority: 'normal',
    sentiment: 'positive',
    kb_articles: ['KB-05', 'KB-01'],
    escalate: false,
    escalation_reason: '',
    next_steps: [
      'Open order 88255 and move it to the first free 2-hour slot after 3 PM tomorrow (3-5 PM if available).',
      'Add 2 bags of ice; items can be added up to 3 hours before the new slot (KB-05).',
      'Confirm there is no fee, as picking has not started.',
      'Message Michael on WhatsApp with the new slot once it is saved.',
    ],
    internal_note:
      'Order change: 88255 from tomorrow 10-12 to after 3 PM, add 2 bags of ice. Well before picking starts, so free (KB-05). Confirm the new slot back to the customer.',
    reply: {
      open: {
        friendly: 'Hi Michael! 👋 No problem at all, happy to sort that out for you.',
        professional: 'Hi Michael, thank you for letting us know in good time.',
        apologetic: "Hi Michael, sorry for any hassle with the timing, let's get this sorted for you.",
      },
      body: {
        friendly: [
          "I'll move order 88255 from 10-12 to the 3-5 PM slot tomorrow (or the next free slot after 3 if that one's full) and add 2 bags of ice 🧊 There's no fee, since we haven't started picking yet.",
          "I'll send you a quick confirmation here once it's done ✅",
        ],
        professional: [
          'I will move order 88255 from 10-12 to the 3-5 PM slot tomorrow, or the next available slot after 3, and add 2 bags of ice. There is no charge for this change.',
          "I'll confirm here once it is updated.",
        ],
        apologetic: [
          "I'll move order 88255 from 10-12 to the 3-5 PM slot tomorrow (or the next free one after 3) and add the 2 bags of ice. There's no fee for the change.",
          "I'll confirm here as soon as it's done ✅",
        ],
      },
      close: {},
    },
  },
  'IC-10486': {
    summary:
      'Tanya received a whole chicken that smelled off; her son had a stomach ache after eating rice cooked near it. She wants a full refund of the JMD 14,300 order and to know what Island Cart is doing about it.',
    customer_goal: 'A full refund of JMD 14,300 and assurance that the food-safety problem is being dealt with.',
    category: 'missing_or_damaged',
    priority: 'urgent',
    sentiment: 'angry',
    kb_articles: ['KB-03', 'KB-09'],
    escalate: true,
    escalation_reason:
      'Food safety concern (spoiled chicken, possible illness) and a refund request of JMD 14,300, above the JMD 5,000 agent limit (KB-09).',
    next_steps: [
      'Escalate to a supervisor now: food safety concern plus a JMD 14,300 refund request (KB-09).',
      'Reply to Tanya today acknowledging her son, confirming the escalation and asking for a photo of the chicken and its packaging/label.',
      'Log the product, delivery date and batch details for the supervisor and quality follow-up.',
      'Let the supervisor approve and confirm the refund amount; do not promise the full JMD 14,300 yourself.',
    ],
    internal_note:
      "FOOD SAFETY: whole chicken smelled off on delivery yesterday; customer's son had a stomach ache after eating rice cooked near it. Customer requests full order refund JMD 14,300 (above JMD 5,000 agent limit). Escalated to supervisor per KB-09. Photo of product/packaging requested. Handle with care: customer is upset.",
    reply: {
      open: {
        friendly:
          "I'm so sorry. Opening a chicken that smells off is upsetting enough, and hearing that your son had a stomach ache afterwards is worrying. I hope he's feeling better, and if his symptoms continue, please do have him checked by a doctor.",
        professional:
          'Thank you for telling us about this right away. A chicken that smelled off on delivery, and your son feeling unwell afterwards, is a serious matter, and I hope he is feeling better. If his symptoms continue, please have him seen by a doctor.',
        apologetic:
          "Tanya, I am deeply sorry. You trusted us with food for your family, the chicken arrived smelling off, and your son had a stomach ache afterwards. That should never have happened. I really hope he's feeling better, and if his symptoms continue, please have him checked by a doctor.",
      },
      body: {
        friendly: [
          "Here's what's happening now: I've flagged your order as a food-safety concern, which goes straight to a supervisor. Your request for a full refund of the JMD 14,300 order is with them, as they're the person who can approve it, and they'll be in touch with you directly.",
          'To help them look into exactly what went wrong, could you reply with a photo of the chicken and its packaging or label, if you still have it?',
        ],
        professional: [
          'I have escalated your order to a supervisor as a food-safety concern. Your request for a full refund of the JMD 14,300 order is with them for approval, and they will contact you directly.',
          'To support the review, please reply with a photo of the chicken and its packaging or label, if it is still available.',
        ],
        apologetic: [
          "I've escalated this to a supervisor as a food-safety concern, so it's being looked at by someone with the authority to act on it. Your request for a full refund of the JMD 14,300 order is with them, and they will contact you directly.",
          'If you still have the chicken or its packaging, a photo of it and the label would really help us trace what went wrong and stop it from happening to anyone else.',
        ],
      },
      close: {
        friendly: 'Thank you for telling us, Tanya.',
        professional: 'Thank you for bringing this to our attention.',
        apologetic: 'Again, I am truly sorry, and I hope your son feels better soon.',
      },
    },
  },
};

// ---------- Rule-based triage for tickets a visitor types ----------
const has = (re, s) => re.test(s);
function amountsOf(text) {
  return [...text.matchAll(/(?:JMD|J\$|\$)\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/gi)].map((m) =>
    Number(m[1].replace(/,/g, '')),
  );
}
function orderNo(text) {
  const m = text.match(/order\s*(?:no\.?|number|#)?\s*#?\s*(\d{4,7})/i) || text.match(/#\s?(\d{4,7})\b/);
  return m ? m[1] : '';
}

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
  let sentiment = 'neutral';
  if (positiveWords && !damaged && !late && !complaint) sentiment = 'positive';
  if (frustratedWords) sentiment = 'frustrated';
  if (angryWords) sentiment = 'angry';

  const escalations = [];
  if (foodSafety) escalations.push('food safety concern');
  if (threat || abusive) escalations.push('threats or abusive language');
  if (legal || media) escalations.push(legal ? 'legal action mentioned' : 'media / public post mentioned');
  if (fraud) escalations.push('suspected fraud');
  if (third) escalations.push('third contact about the same issue');
  if ((refund || damaged) && maxAmount > 5000)
    escalations.push(`refund over JMD 5,000 (JMD ${maxAmount.toLocaleString('en-US')})`);
  const escalate = escalations.length > 0;

  let priority = 'normal';
  if (category === 'product_question' || (category === 'account' && !fraud)) priority = 'low';
  if (refund || billing || repeat || sentiment === 'angry' || (damaged && maxAmount > 0)) priority = 'high';
  if (foodSafety || threat || (late && has(/now|right now|tonight|guests|today|still waiting|past|over an hour/, s)))
    priority = 'urgent';

  const kb = [];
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

function customReply(t, tone, tr) {
  const ord = tr.order ? `order ${tr.order}` : 'your order';
  const amt = tr.maxAmount ? `JMD ${tr.maxAmount.toLocaleString('en-US')}` : '';
  const issue = issuePhrase(t, tr);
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
  const steps = [];
  if (tr.escalate) steps.push(`Escalate to a supervisor: ${tr.escalations.join(', ')} (KB-09).`);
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

function analysis(body) {
  const t = parseTicket(userText(body));
  const tone = toneOf(body.system || '');
  const sample = SAMPLES[t.id];
  if (sample) {
    const { reply, ...rest } = sample;
    return { ...rest, reply: assemble(t, tone, reply) };
  }
  return customAnalysis(t, tone);
}

// ---------- Refining a reply ----------
function splitReply(reply, ticketId) {
  // Email replies use blank lines between paragraphs; WhatsApp uses single lines; chat is one paragraph.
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
  const isGreet = (p) => /^(hi|hello|hey|dear|good (morning|afternoon|evening))\b[^\n]{0,40},$/i.test(p);
  const isSign = (p) =>
    /island cart support team|^kind regards|^best regards|^regards|^sincerely|^warm (regards|wishes)|^with thanks/i.test(
      p,
    );
  const greet = mode === 'para' && paras.length > 1 && isGreet(paras[0]) ? paras.shift() : '';
  const sign = [];
  while (mode === 'para' && paras.length && isSign(paras[paras.length - 1])) sign.unshift(paras.pop());
  let ticketLine = '';
  const ti = paras.findIndex((p) => p.includes(ticketId) && /ticket/i.test(p));
  if (ti >= 0) ticketLine = paras.splice(ti, 1)[0];
  return { mode, greet, paras, ticketLine, sign };
}

const sentences = (p) => p.split(/(?<=[.!?✅🙏👋🧊])\s+(?=[A-Z0-9"“(•])/u).filter(Boolean);
const join = ({ mode, greet, paras, ticketLine, sign }) => {
  if (mode === 'inline') {
    // Chat: the ticket line ends the message.
    return [...paras, ticketLine].filter(Boolean).join(' ');
  }
  return [greet, ...paras, ticketLine, ...sign].filter(Boolean).join(mode === 'line' ? '\n' : '\n\n');
};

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
const stripEmoji = (s) =>
  s
    .replace(/([^.!?\s])\s*\p{Extended_Pictographic}\uFE0F?\s+(?=[A-Z])/gu, '$1. ')
    .replace(/([^.!?\s])\s*\p{Extended_Pictographic}\uFE0F?\s*$/gu, '$1.')
    .replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, '')
    .replace(/ {2,}/g, ' ')
    .replace(/ +([.,!?])/g, '$1')
    .trim();

function formal(parts, name) {
  const fix = (s) => {
    let out = stripEmoji(s);
    for (const [re, to] of CONTRACTIONS) out = out.replace(re, to);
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

function simpler(parts) {
  const simplify = (p) => {
    let out = p;
    for (const [re, to] of SIMPLE_WORDS) out = out.replace(re, to);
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

function refine(body) {
  const text = userText(body);
  const ticketId = ((body.system || '').match(/ticket number (\S+?)\./) || [])[1] || '';
  const cur = (text.match(/Current reply:\n([\s\S]*?)\n\nInstruction:/) || [])[1] || text;
  const instruction = ((text.match(/\n\nInstruction: ([\s\S]*)$/) || [])[1] || '').toLowerCase();
  const greetName = (cur.match(/^(?:hi|hello|hey|dear)\s+([^,\n]+),/im) || [])[1] || 'there';
  let parts = splitReply(cur.trim(), ticketId || '§§');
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

module.exports = {
  respond(body) {
    if (body?.output_config?.format?.type === 'json_schema') return { json: analysis(body) };
    return { text: refine(body) };
  },
  _test: { triage, refine },
};
