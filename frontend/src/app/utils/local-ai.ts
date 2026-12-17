import { extractUncheckedItems } from './extract-tasks';

/**
 * The offline "assistant": simple, predictable text rules used when cloud AI is off, unreachable or out of
 * allowance. It is the only fallback implementation, so the Copilot behaves the same everywhere.
 */

export type Intent = 'create' | 'recommend' | 'deconstruct' | 'summarize' | 'help' | 'chat';

export function classifyIntent(message: string): Intent {
  const m = message.trim();
  if (/^\s*(?:please\s+)?(?:add|create|make|new)\s+(?:a\s+|an\s+)?(?:new\s+)?task\b/i.test(m)) return 'create';
  if (/^\s*(?:please\s+)?(?:remind me|schedule)\b/i.test(m)) return 'create';
  if (/^\s*(?:i\s+(?:need|have|must|should)\s+to|don'?t forget to|todo[: ])/i.test(m)) return 'create';
  if (/\b(?:deconstruct|break(?:\s+(?:it|this|that|a task|down))*\s+down|break down|subtasks?|decompose|split (?:this|it|a task) up)\b/i.test(m)) return 'deconstruct';
  if (/\b(?:what should i|what do i|focus (?:on )?next|what'?s next|next task|where (?:do|should) i start|prioriti[sz]e|work on next|what to (?:work|focus) on)\b/i.test(m)) return 'recommend';
  if (/\bsummari[sz]e\b/i.test(m)) return 'summarize';
  if (/^\s*(?:hi|hello|hey|help|what can you do|\?)\W*$/i.test(m)) return 'help';
  return 'chat';
}

export const HELP_TEXT =
  'I can add tasks from a sentence (try "Add task send the report tomorrow at 3pm, high priority"), pick what to work on next, ' +
  'and break a task into steps. To summarize a note, open it in the Notepad and use Summarize.';

/** Reply for free-form messages when the cloud model is not available. */
export function localChatReply(message: string, counts: { open: number; overdue: number }): string {
  const base =
    counts.open === 0
      ? 'You have no open tasks right now.'
      : `You have ${counts.open} open ${counts.open === 1 ? 'task' : 'tasks'}${counts.overdue ? `, ${counts.overdue} overdue` : ''}.`;
  return `${base} I am running in local mode, so I can only help with the basics. ${HELP_TEXT}`;
}

// --------------------------------------------------------------------------------------------- decomposition
const TEMPLATES: { test: RegExp; steps: string[] }[] = [
  { test: /\b(?:bug|fix|debug|issue|error|crash|broken)\b/i, steps: ['Reproduce the problem', 'Find the root cause', 'Implement the fix', 'Test the fix and look for side effects', 'Document it or ship it'] },
  { test: /\b(?:write|draft|report|essay|article|blog|document|docs?|proposal|email|letter|post)\b/i, steps: ['Outline the key points', 'Write a first draft', 'Review and revise', 'Proofread and finalize'] },
  { test: /\b(?:plan|organi[sz]e|event|trip|offsite|party|launch|schedule|roadmap)\b/i, steps: ['Define the goal and constraints', 'List the options and choose one', 'Make a timeline', 'Assign owners and book what is needed', 'Confirm the details'] },
  { test: /\b(?:study|learn|read|course|exam|revise|practice|research)\b/i, steps: ['Gather the materials', 'Set a study schedule', 'Work through the first section', 'Take notes or practice', 'Review and test yourself'] },
  { test: /\b(?:design|mockup|prototype|ui|ux|logo|wireframe)\b/i, steps: ['Gather requirements', 'Sketch a few options', 'Build the chosen design', 'Get feedback', 'Refine and hand off'] },
  { test: /\b(?:meeting|call|present|presentation|demo|interview|talk)\b/i, steps: ['Set the agenda', 'Prepare materials', 'Hold the session', 'Send follow-ups and notes'] },
  { test: /\b(?:clean|tidy|declutter|sort|pack|move)\b/i, steps: ['Decide what stays and what goes', 'Gather supplies', 'Do the main work in short bursts', 'Put things away and review'] },
  { test: /\b(?:buy|shop|order|purchase|book|renew|pay)\b/i, steps: ['Decide exactly what you need', 'Compare options or prices', 'Complete the purchase', 'Confirm and file the receipt'] },
];

const GENERIC = ['Clarify what "done" looks like', 'Break out the very first step', 'Do the main work', 'Review and finish'];

/** 3 to 6 sensible steps for a task, chosen by keywords in its title and description. */
export function decomposeLocal(title: string, description = ''): string[] {
  const text = `${title} ${description}`;
  const steps = TEMPLATES.find((t) => t.test.test(text))?.steps ?? GENERIC;
  return [...steps];
}

// --------------------------------------------------------------------------------------------- summary
const stripMarkdown = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+\[[ xX]\][ \t]+/gm, '')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]*>[ \t]?/gm, '')
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/gm, '')
    .replace(/[*_`~]+/g, '')
    .replace(/<[^>]*>/g, ' ');

export interface NoteSummary {
  summary: string;
  actionItems: string[];
}

/** First sentences of the note plus its unchecked checklist items and "TODO:" / "Action:" lines. */
export function summarizeLocal(content: string): NoteSummary {
  const items = extractUncheckedItems(content).map((i) => i.text);
  for (const m of content.matchAll(/^[ \t]*(?:[-*+][ \t]+)?(?:todo|to do|action(?: item)?)s?[ \t]*[:\-][ \t]*(.+?)[ \t]*$/gim)) {
    const text = m[1]!.trim().slice(0, 255);
    if (text && !items.some((i) => i.toLowerCase() === text.toLowerCase())) items.push(text);
  }

  // Headings are titles, not sentences: keep them out of the prose, but fall back to them if that is all there is.
  const lines = content.split(/\n/);
  const headings = lines.filter((l) => /^\s*#{1,6}\s/.test(l)).map((l) => l.replace(/^\s*#{1,6}\s+/, '').trim());
  const prose = stripMarkdown(lines.filter((l) => !/^\s*#{1,6}\s/.test(l)).join('\n'))
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l && !/^(?:todo|to do|action)/i.test(l))
    .join(' ')
    .replace(/\s+/g, ' ');
  const sentences = prose.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  let summary = '';
  for (const s of sentences) {
    if ((summary + ' ' + s).trim().length > 320) break;
    summary = (summary + ' ' + s).trim();
    if (summary.split(/[.!?]+\s/).length >= 3) break;
  }
  if (!summary) summary = prose.slice(0, 200).trim();
  if (!summary && headings.length) summary = headings.join(', ').slice(0, 200);
  return { summary: summary || 'This note has no text to summarize yet.', actionItems: items.slice(0, 15) };
}
