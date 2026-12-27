// The support copilot's tickets and analyses (server.js). Global names for the JSDoc comments; only
// used by the type check (npm run typecheck).

/** A support ticket, as the agent's inbox shows it. */
interface Ticket {
  id: string;
  customer: string;
  channel: 'email' | 'chat' | 'whatsapp';
  subject: string;
  body: string;
}

/** A ticket a visitor added (db.data.tickets), kept for that browser (owner = its client id). */
interface SavedTicket extends Ticket {
  receivedAt: string;
  owner: string;
  sample?: boolean;
}

/** What Claude returns for a ticket (analysisTool's input_schema in server.js). */
interface TriageResult {
  summary: string;
  customer_goal: string;
  category: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  sentiment: 'positive' | 'neutral' | 'frustrated' | 'angry';
  kb_articles: string[];
  escalate: boolean;
  escalation_reason?: string;
  next_steps: string[];
  reply: string;
  internal_note: string;
}

/** A finished analysis (db.data.analyses): the triage, with the help-centre articles' titles. */
interface Analysis {
  id: string;
  ticket: Ticket;
  tone: string;
  result: Omit<TriageResult, 'kb_articles'> & {
    kb_articles: { id: string; title: string }[];
    reply_mentions_ticket: boolean;
  };
  createdAt: string;
}

/** Everything the support copilot saves. */
interface SupportData {
  analyses: Analysis[];
  tickets: SavedTicket[];
}
