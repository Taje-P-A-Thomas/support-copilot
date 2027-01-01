# Claude Code prompt: Customer Support Copilot

Paste everything below the line into Claude Code to rebuild this app from scratch, or open this folder in Claude Code and use it as the spec when you ask for changes.

---

Build a Node 20+ Express app: an AI copilot for customer support agents at a fictional Jamaican grocery delivery company ("Island Cart").
- Frontend (plain HTML/CSS/JS): three panes. Inbox of sample tickets (plus "paste your own"), the selected ticket, and an assist pane with category, priority, sentiment, summary, suggested help articles, and an editable draft reply with tone choice and refine buttons (shorter, warmer, more formal, simpler) and copy.
- Backend: POST /api/analyze asks Claude for structured output (a JSON schema named support_assist, sent as output_config.format) returning category, priority, sentiment, summary, kb_articles (ids from kb.json only), internal_note and reply. Validate kb ids against kb.json. Check the reply mentions the ticket number.
- Reply rules in the system prompt: specific empathy opener, customer's first name and details, clear next step, closing line with the ticket number, signature for email.
- POST /api/refine rewrites a draft. Keep a short history in Postgres (lib/store.js).
- Use @anthropic-ai/sdk with ANTHROPIC_API_KEY and CLAUDE_MODEL. Report ticket_analyzed and reply_refined to the dashboard. Rate limit, GET /health.
- Footer: "Designed and Developed by Tajé Pierre André Thomas · AI automation portfolio".

Project conventions:
- No frontend framework or build step. Static files are served from /public.
- Shared helpers live in lib/ (claude.js, store.js, ratelimit.js, dashboard.js) and the shared stylesheets in public/ (base.css, controls.css, visuals.css, status.css, footer-and-access.css). In the full portfolio they are copied from _shared/ by `npm run sync`, so edit them there.
- Deploys to Vercel as one Express function: server.js does `module.exports = app` and only calls app.listen when VERCEL isn't set. Static files live in public/ (served by Vercel's CDN). Data goes to Postgres (Neon) through lib/store.js and DATABASE_URL; no files are written at runtime.
- Write a smoke test that runs the app against a mock of the Claude Messages API (set ANTHROPIC_BASE_URL to the mock) so it can be tested with no API key.
- Keep demo data fictional. Never commit API keys.
