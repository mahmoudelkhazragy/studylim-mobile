/** Which chats wait for an answer from us, and in what order. The customer wrote last, whether or not someone opened the chat. */
export interface WaitingChat {
  id: string;
  name: string;
  lastText: string;
  lastAt: string;
  score: number;
  major?: string;
  grade?: string;
  university?: string;
  summary?: string;
  assigneeId: string | null;
  fromAd: boolean;
  closing: boolean;
}

const FILLER = /^(ال)?(شكرا?|شكرًا|مشكور(ين|ه|ة)?|تسلم(و|وا)?|يسلمو|تمام|اوكي?|أوكي?|حاضر|ماشي|طيب|خلاص|ان شاء الله|إن شاء الله|جزاك(م)? الله( كل)?( خير(ا|اً)?)?|الله يعطيك(م)? العافيه?ة?|ok(ay)?|thanks?|thank you|👍|🙏|❤️|🌹|😊|جزيلا|جزيلاً|لك|لكم|كتير|كثير|يا|اخي|استاذ|و|الف|ألف)$/iu;

/** "Thanks", "ok", a heart: nobody has to answer that first. */
export function isClosing(text: string): boolean {
  const t = text.replace(/[.,،!؟?\n]+/g, ' ').replace(/([👍🙏❤🌹😊]\uFE0F?)/gu, ' $1 ').trim();
  if (!t || /[؟?]/.test(text)) return false;
  if (FILLER.test(t)) return true;
  return t.length <= 45 && t.split(/\s+/).every((w) => FILLER.test(w));
}

export function toWaiting(row: any): WaitingChat | null {
  const last = row.inbox_messages?.[0];
  const meta = row.metadata || {};
  if (!last || last.sender_type !== 'contact' || row.agent_id || meta.ai_opt_out) return null;
  const f = meta.ai_profile?.fields || {};
  const text = String(last.content || '').trim();
  return {
    id: row.id,
    name: row.inbox_contacts?.name || row.inbox_contacts?.phone || '—',
    lastText: text || '📎',
    lastAt: last.created_at,
    score: Number(meta.ai_profile?.lead_score) || 0,
    major: f.major, grade: f.grade, university: f.university_interest,
    summary: meta.ai_profile?.internal_summary || undefined,
    assigneeId: row.assignee_id || null,
    fromAd: !!meta.ad_attribution,
    closing: isClosing(text),
  };
}

/**
 * Today's customers come before yesterday's; inside the same day the most ready one is first, and between equals the one
 * who has waited longest.
 */
export function orderWaiting(chats: WaitingChat[], now = Date.now()): WaitingChat[] {
  const day = (c: WaitingChat) => Math.floor((now - Date.parse(c.lastAt)) / 86_400_000);
  return [...chats].sort((a, b) => day(a) - day(b) || b.score - a.score || Date.parse(a.lastAt) - Date.parse(b.lastAt));
}
