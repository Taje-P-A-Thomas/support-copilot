// The page's own elements (all in index.html).
const ticketsEl = /** @type {HTMLElement} */ (document.getElementById('tickets'));
const ticketPane = /** @type {HTMLElement} */ (document.getElementById('ticketPane'));
const replyEl = /** @type {HTMLTextAreaElement} */ (document.getElementById('reply'));
const toneEl = /** @type {HTMLSelectElement} */ (document.getElementById('tone'));
const analyzeBtn = /** @type {HTMLButtonElement} */ (document.getElementById('analyzeBtn'));
const copyBtn = /** @type {HTMLButtonElement} */ (document.getElementById('copyBtn'));
const statusEl = /** @type {HTMLElement} */ (document.getElementById('draftStatus'));
const refineEl = /** @type {HTMLElement} */ (document.getElementById('refine'));

/**
 * A ticket in the inbox, as /api/tickets sends it, with its newest analysis.
 * @typedef {Ticket & { receivedAt?: string, analyzed?: boolean, analysis?: Analysis }} InboxTicket
 */

/** @type {InboxTicket[]} */
let tickets = [];
const newClientId = () =>
  crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
/** @type {string} */
let clientId;
try {
  clientId = localStorage.getItem('support-client') || newClientId();
  localStorage.setItem('support-client', clientId);
} catch {
  clientId = newClientId();
}
/** @type {InboxTicket | null | undefined} */
let current = null;
let busy = false;

/** @param {unknown} s */
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
/** @type {Record<string, string>} */
const PRIORITY = { urgent: 'bad', high: 'warn', normal: 'info', low: '' };
/** @type {Record<string, string>} */
const SENTIMENT = { angry: 'bad', frustrated: 'warn', neutral: '', positive: 'ok' };
/** @type {Record<string, string>} */
const CHANNEL = { email: '✉️ Email', chat: '💬 Chat', whatsapp: '🟢 WhatsApp' };
/** @param {string | undefined} iso */
const ago = (iso) => {
  if (!iso) return 'now';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `${Math.max(m, 0)}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
};

function renderInbox() {
  const count = document.getElementById('inboxCount');
  if (count) count.textContent = String(tickets.length);
  ticketsEl.innerHTML = tickets
    .map(
      (t) => `
    <li data-id="${esc(t.id)}" class="${current?.id === t.id ? 'active' : ''}">
      <div class="row"><strong>${esc(t.customer)}</strong><span class="muted small">${ago(t.receivedAt)}</span></div>
      <div class="subj">${esc(t.subject || '(no subject)')}</div>
      <div class="row"><span class="muted small">${CHANNEL[t.channel] || ''} · ${esc(t.id)}</span>${t.analyzed ? '<span class="pill ok">drafted</span>' : ''}</div>
    </li>`,
    )
    .join('');
}

/** @param {InboxTicket} t @param {Analysis | undefined} analysis */
function renderTicket(t, analysis) {
  ticketPane.innerHTML = `
    <div class="muted small">${esc(t.id)} · ${CHANNEL[t.channel] || ''}</div>
    <h2>${esc(t.subject || '(no subject)')}</h2>
    <div class="muted">From ${esc(t.customer)}</div>
    <div class="msg">${esc(t.body)}</div>
    <div class="analysis">${analysis ? renderAnalysis(analysis) : '<div class="hint-box">✨ Click <strong>Analyze &amp; draft</strong> and Claude will triage this ticket and write a reply.</div>'}</div>`;
}

/** @param {Analysis} a */
function renderAnalysis(a) {
  const r = a.result;
  return `
    <div class="tags">
      <span class="pill ${PRIORITY[r.priority] || ''}">Priority: ${esc(r.priority)}</span>
      <span class="pill">${esc(String(r.category).replace(/_/g, ' '))}</span>
      <span class="pill ${SENTIMENT[r.sentiment] || ''}">Mood: ${esc(r.sentiment)}</span>
    </div>
    <h3>Summary</h3><div>${esc(r.summary)}</div>
    <h3>What they want</h3><div>${esc(r.customer_goal)}</div>
    ${r.escalate ? `<div class="escalate">⚠️ <strong>Escalate to a supervisor.</strong> ${esc(r.escalation_reason || '')}</div>` : ''}
    <h3>Next steps</h3><ol>${r.next_steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <h3>Policies used</h3><div class="kb">${r.kb_articles.map((k) => `<span class="pill info" title="${esc(k.title)}">${esc(k.id)} ${esc(k.title)}</span>`).join('') || '<span class="muted">None</span>'}</div>
    <h3>Internal note</h3><div class="note">${esc(r.internal_note)}</div>`;
}

/** @param {string | undefined} id */
function select(id) {
  current = tickets.find((t) => t.id === id);
  if (!current) return;
  renderInbox();
  renderTicket(current, current.analysis);
  replyEl.value = current.analysis?.result.reply || '';
  analyzeBtn.disabled = false;
  copyBtn.disabled = !replyEl.value;
  statusEl.textContent = '';
}

ticketsEl.addEventListener('click', (e) => {
  const li = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('li[data-id]'));
  if (li) select(li.dataset.id);
});

/**
 * POST JSON and return the JSON answer (throws with the server's message when it fails).
 * @template T  the answer's shape (from the type on the variable it is saved in)
 * @param {string} url
 * @param {unknown} body
 * @returns {Promise<T>}
 */
async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

/** @param {boolean} on @param {string} [text] */
function setBusy(on, text = '') {
  busy = on;
  analyzeBtn.disabled = on || !current;
  refineEl.querySelectorAll('button').forEach((b) => {
    b.disabled = on;
  });
  statusEl.innerHTML = on ? `<span class="spinner dark"></span> ${esc(text)}` : esc(text);
}

analyzeBtn.addEventListener('click', async () => {
  if (!current || busy) return;
  setBusy(true, 'Reading the ticket and the policies...');
  try {
    const { id, customer, channel, subject, body } = current;
    /** @type {Analysis} */
    const analysis = await post('/api/analyze', {
      ticket: { id, customer, channel, subject, body },
      tone: toneEl.value,
    });
    // The ticket on screen now (another one may have been opened while Claude was working).
    const shown = /** @type {InboxTicket} */ (current);
    shown.analysis = analysis;
    shown.analyzed = true;
    renderTicket(shown, analysis);
    renderInbox();
    replyEl.value = analysis.result.reply;
    copyBtn.disabled = false;
    setBusy(
      false,
      analysis.result.reply_mentions_ticket
        ? 'Draft ready. Review it before sending.'
        : 'Draft ready. Check that the ticket number is in the closing.',
    );
  } catch (e) {
    setBusy(false, `⚠️ ${/** @type {Error} */ (e).message}`);
  }
});

refineEl.addEventListener('click', async (e) => {
  const clicked = /** @type {HTMLElement} */ (e.target);
  const instruction = clicked.dataset?.i;
  if (!instruction || !current || busy) return;
  if (!replyEl.value.trim()) {
    statusEl.textContent = 'Draft a reply first.';
    return;
  }
  setBusy(true, `${clicked.textContent}...`);
  try {
    const { id, customer, channel, subject, body } = current;
    /** @type {{ reply: string }} */
    const data = await post('/api/refine', {
      reply: replyEl.value,
      instruction,
      ticket: { id, customer, channel, subject, body },
    });
    replyEl.value = data.reply;
    setBusy(false, 'Updated.');
  } catch (err) {
    setBusy(false, `⚠️ ${/** @type {Error} */ (err).message}`);
  }
});

copyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(replyEl.value);
    statusEl.textContent = 'Copied to clipboard.';
  } catch {
    replyEl.select();
    statusEl.textContent = 'Press Ctrl+C to copy.';
  }
});
replyEl.addEventListener('input', () => {
  copyBtn.disabled = !replyEl.value;
});

// New ticket dialog
const dialog = /** @type {HTMLDialogElement} */ (document.getElementById('newDialog'));
/** @type {HTMLButtonElement} */ (document.getElementById('newBtn')).addEventListener('click', () =>
  dialog.showModal(),
);
dialog.addEventListener('close', async () => {
  if (dialog.returnValue !== 'ok') return;
  /** @type {InboxTicket} */
  let t = {
    id: `IC-${Math.floor(20000 + Math.random() * 79999)}`,
    customer: /** @type {HTMLInputElement} */ (document.getElementById('nCustomer')).value.trim(),
    channel: /** @type {Ticket['channel']} */ (
      /** @type {HTMLSelectElement} */ (document.getElementById('nChannel')).value
    ),
    subject: /** @type {HTMLInputElement} */ (document.getElementById('nSubject')).value.trim(),
    body: /** @type {HTMLTextAreaElement} */ (document.getElementById('nBody')).value.trim(),
    receivedAt: new Date().toISOString(),
  };
  if (!t.customer || !t.body) return;
  /** @type {HTMLFormElement} */ (document.getElementById('newForm')).reset();
  // Save it so it's still in the inbox after a reload.
  let saveError = '';
  try {
    /** @type {{ ticket: InboxTicket }} */
    const saved = await post('/api/tickets', { ticket: t, client: clientId });
    t = saved.ticket;
  } catch (e) {
    saveError = `⚠️ Couldn't save the ticket (${/** @type {Error} */ (e).message}). It stays here until you reload.`;
  }
  tickets.unshift(t);
  select(t.id);
  if (saveError) statusEl.textContent = saveError;
});

(async () => {
  const res = await fetch(`/api/tickets?client=${encodeURIComponent(clientId)}`);
  tickets = (await res.json()).tickets || [];
  renderInbox();
})();
