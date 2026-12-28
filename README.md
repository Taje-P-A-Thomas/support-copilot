# Customer Support Copilot

![CI](https://github.com/Taje-P-A-Thomas/support-copilot/actions/workflows/ci.yml/badge.svg)

An inbox for a support agent at Island Cart (fictional Jamaican grocery delivery). Pick a ticket and Claude triages it (category, priority, sentiment, a one-line summary), finds the right help articles, and drafts a reply in the chosen tone. One click makes the reply shorter, warmer, more formal or simpler.

Part of Tajé Thomas's AI portfolio. Powered by Claude.

**Live demo:** https://taje-support-copilot.vercel.app  
**Portfolio pillar:** AI & Software Systems  
**More of my work:** [all projects](https://github.com/Taje-P-A-Thomas?tab=repositories)

![Screenshot](docs/screenshot.jpg)

## How it works

- Claude answers with structured output (a JSON schema called `support_assist`), so the result is always clean JSON the page can show.
- The knowledge base is `kb.json` (9 articles). Claude can only cite article ids that exist; anything else is dropped.
- The reply must open with a specific empathy line, use the customer's name and details, and end with the ticket number. The page flags a draft that forgets the ticket number.
- Sample tickets are in `sample-tickets.json`, and visitors can paste their own.
- Tickets and analyses visitors add clear at midnight (Jamaica time), so the inbox starts each day on the five samples.

## Demo mode and shared interface

- **Works without a key.** `GET /api/ai-status` tells the page whether `ANTHROPIC_API_KEY` is set. Without it, the header shows "Demo mode", a short note explains that the AI steps are paused, and any AI button opens a friendly explanation instead of a bare error.
- **All 11 apps menu** in the header links every live demo in the portfolio.
- **Look and feel:** a slow-moving light in the hero, cards that fade in and light up under the pointer, phone-safe layouts, and a footer linking the other apps. The shared files are `public/ui.js` and the stylesheets `public/base.css`, `controls.css`, `visuals.css`, `status.css` and `footer-and-access.css`, loaded in that order.

## Quality pass (December 22, 2026)

Every page scores 99 to 100 in Google Lighthouse for performance, accessibility, best practices and SEO on phone and desktop. The font is self-hosted, each page has a description, share preview and its own icon, the app menu works by keyboard with a "Skip to the app" link, unknown addresses get a friendly 404 page, and `vercel.json` adds security headers.

## Run it locally

```bash
npm install
cp .env.example .env   # then add your ANTHROPIC_API_KEY
export $(grep -v '^#' .env | xargs)   # or set the variables another way
npm start
```

Open http://localhost:3003

## Settings

See `.env.example`. `ANTHROPIC_API_KEY` and `DATABASE_URL` are required.

## API

- `GET /api/meta`
- `GET /api/tickets`
- `POST /api/analyze` {ticket, tone}
- `POST /api/refine` {reply, instruction, ticket}
- `GET /api/history`
- `GET /health`

## Deploy

Import this repository into Vercel as a new project and leave **Root Directory** empty. Add `ANTHROPIC_API_KEY` (your Claude key) and `DATABASE_URL` (a Neon pooled connection string), then deploy. The app creates its own tables on the first visit. Optional: `CLAUDE_MODEL`, `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_MIN`.

## Rebuild or extend it with Claude Code

`CLAUDE_CODE_PROMPT.md` has the prompt that describes this app, ready to paste into Claude Code.

## Built with

| | |
|---|---|
| **Languages** | JavaScript, HTML, CSS, SQL |
| **Tools** | Node.js 24, Express 5, Anthropic SDK (Claude API), Neon Postgres (pg), Vercel Functions, Claude structured outputs (JSON schema), JSON help-centre knowledge base |
| **Architecture** | Ticket inbox UI → Express 5 API on Vercel Functions → Claude triage with a JSON schema (topic, priority, mood) → matching help-centre articles → Claude drafts the reply in the chosen tone → Neon Postgres |

## Checks

- `npm run lint`, `npm run typecheck` and `npm run format:check`: ESLint, the JSDoc type check (TypeScript) and Prettier
- `npm test`: unit tests, plus the end-to-end smoke test when `TEST_DATABASE_URL` points at an empty Postgres database (CI runs it on Postgres 16)

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
