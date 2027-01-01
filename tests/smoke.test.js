// End-to-end smoke test for this app against a fake Claude API and a Postgres test database.
// Run: TEST_DATABASE_URL=postgres://user:pass@localhost:5432/aip_test npm test
// (skipped when TEST_DATABASE_URL is not set; CI provides a Postgres service).
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { SKIP, req, exportsVercelApp, setup } = require('./helpers');

test('exports its Express app and does not listen when VERCEL is set', () => {
  assert.equal(exportsVercelApp(), 'app');
});

describe('Support copilot', { skip: SKIP }, () => {
  /** @type {Awaited<ReturnType<typeof setup>>} */
  let h;
  /** @type {number} */
  let P;
  before(async () => {
    h = await setup({ dashboard: true });
    ({ port: P } = await h.startApp());
  });
  after(() => h && h.stop());

  test('serves its page, base.css, app.js and /health', async () => {
    const page = await req(P, '/');
    assert.equal(page.status, 200);
    assert.match(page.data, /<!DOCTYPE html>/);
    assert.match(page.data, /Designed and Developed by <strong>Tajé Pierre André Thomas<\/strong>/);
    assert.equal((await req(P, '/base.css')).status, 200);
    assert.equal((await req(P, '/app.js')).status, 200);
  });

  test('inbox lists sample tickets', async () => {
    const r = await req(P, '/api/tickets');
    assert.equal(r.data.tickets.length, 5);
  });

  test('analyze: structured triage, KB ids validated, ticket number checked', async () => {
    const ticket = {
      id: 'IC-10482',
      customer: 'Kimberley Brown',
      channel: 'email',
      subject: 'Eggs',
      body: 'Eggs smashed again',
    };
    const r = await req(P, '/api/analyze', { method: 'POST', body: { tone: 'apologetic', ticket } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.deepEqual(
      r.data.result.kb_articles.map((/** @type {{ id: string }} */ k) => k.id),
      ['KB-03'],
    );
    assert.equal(r.data.result.reply_mentions_ticket, true);
    const sent = h.mock.lastCall().body;
    assert.match(sent.system, /empathy statement/);
    assert.match(sent.system, /ticket number/);
    assert.match(sent.system, /KB-09/);
    assert.ok(sent.output_config.format.schema.properties.kb_articles, 'used structured outputs');
    assert.equal(sent.tool_choice, undefined);
    const t = await req(P, '/api/tickets');
    assert.ok(t.data.tickets.find((/** @type {{ id: string }} */ x) => x.id === 'IC-10482').analyzed);
  });

  test('refine a reply', async () => {
    const r = await req(P, '/api/refine', {
      method: 'POST',
      body: { reply: 'Hi Kim...', instruction: 'Shorter', ticket: { id: 'IC-1', body: 'x' } },
    });
    assert.equal(r.status, 200);
    assert.ok(r.data.reply);
  });

  test('empty ticket is rejected', async () => {
    assert.equal((await req(P, '/api/analyze', { method: 'POST', body: { ticket: { body: ' ' } } })).status, 400);
  });

  test('reports analyzed tickets to the dashboard', async () => {
    const events = await h.dashboardEvents('support-copilot');
    assert.ok(events.some((e) => e.type === 'ticket_analyzed'));
  });

  test("daily reset clears yesterday's visitor rows and keeps the samples", async () => {
    const old = "now() - interval '2 days'";
    await h.admin.query(`INSERT INTO aip_items (app, coll, id, data, updated_at) VALUES
      ('support', 'tickets', 'IC-OLD01', '{"id":"IC-OLD01","owner":"reset-client-1","customer":"Old","channel":"email","subject":"old","body":"old","receivedAt":"2026-01-01T00:00:00Z"}', ${old}),
      ('support', 'tickets', 'IC-SAMPLE1', '{"id":"IC-SAMPLE1","sample":true,"owner":"reset-client-1","customer":"S","channel":"email","subject":"s","body":"s","receivedAt":"2026-01-01T00:00:00Z"}', ${old})`);
    const { port } = await h.startApp();
    const ids = (await req(port, '/api/tickets?client=reset-client-1')).data.tickets.map(
      (/** @type {{ id: string }} */ t) => t.id,
    );
    assert.ok(!ids.includes('IC-OLD01'));
    assert.ok(ids.includes('IC-SAMPLE1'));
    await h.admin.query("DELETE FROM aip_items WHERE app = 'support' AND id = 'IC-SAMPLE1'");
  });

  test('clear message when DATABASE_URL is missing', async () => {
    const { port } = await h.startApp({ DATABASE_URL: undefined });
    const r = await req(port, '/api/tickets');
    assert.equal(r.status, 503);
    assert.match(r.data.error, /DATABASE_URL/);
  });

  test('every Claude request used the configured model', () => {
    assert.ok(h.mock.calls.length >= 2);
    assert.ok(h.mock.calls.every((c) => c.body.model === 'claude-sonnet-5-5'));
  });
});
