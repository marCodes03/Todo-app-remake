import { Task } from '../models/task.models';
import { classifyIntent, decomposeLocal, localChatReply, summarizeLocal } from './local-ai';
import { rankTasks } from './task-ranking';

// ------------------------------------------------------------------------------------------ ranking
let n = 0;
const task = (over: Partial<Task>): Task => ({
  id: `t${n++}`,
  title: `task ${n}`,
  description: '',
  statusCode: 'TODO',
  priorityCode: 'MEDIUM',
  position: 0,
  estimatedPomodoros: 2,
  completedPomodoros: 0,
  dueDate: null,
  dueTime: null,
  archived: false,
  createdDate: '2026-01-01T00:00:00Z',
  completedDate: null,
  updatedAt: '2026-01-01T00:00:00Z',
  deletedAt: null,
  subtasks: [],
  ...over,
});

const NOW = new Date(2026, 9, 29, 10, 0); // Thursday 29 Oct 2026, 10:00
const order = (tasks: Task[]) => rankTasks(tasks, NOW).map((r) => r.task.title);

describe('rankTasks: the documented rule', () => {
  it('overdue first (oldest first), then earliest due date, with undated tasks last', () => {
    const tasks = [
      task({ title: 'undated high', priorityCode: 'HIGH' }),
      task({ title: 'due next week', dueDate: '2026-11-04' }),
      task({ title: 'overdue yesterday', dueDate: '2026-10-28' }),
      task({ title: 'overdue last week', dueDate: '2026-10-22' }),
      task({ title: 'due today', dueDate: '2026-10-29' }),
    ];
    expect(order(tasks)).toEqual(['overdue last week', 'overdue yesterday', 'due today', 'due next week', 'undated high']);
  });

  it('on the same day: timed before all-day, earlier time first, then priority', () => {
    const tasks = [
      task({ title: 'all-day low', dueDate: '2026-10-30', priorityCode: 'LOW' }),
      task({ title: 'all-day high', dueDate: '2026-10-30', priorityCode: 'HIGH' }),
      task({ title: 'afternoon', dueDate: '2026-10-30', dueTime: '15:00' }),
      task({ title: 'morning', dueDate: '2026-10-30', dueTime: '09:00' }),
    ];
    expect(order(tasks)).toEqual(['morning', 'afternoon', 'all-day high', 'all-day low']);
  });

  it('a task due earlier today whose time has passed counts as overdue; later today does not', () => {
    const tasks = [
      task({ title: 'later today', dueDate: '2026-10-29', dueTime: '17:00' }),
      task({ title: 'this morning', dueDate: '2026-10-29', dueTime: '08:00' }),
      task({ title: 'all-day today', dueDate: '2026-10-29' }),
    ];
    const ranked = rankTasks(tasks, NOW);
    expect(ranked[0]!.task.title).toBe('this morning');
    expect(ranked[0]!.overdue).toBe(true);
    expect(ranked.slice(1).every((r) => !r.overdue)).toBe(true);
  });

  it('with equal dates, priority decides, then the fewest Pomodoros left', () => {
    const tasks = [
      task({ title: 'medium big', dueDate: '2026-11-01', estimatedPomodoros: 6 }),
      task({ title: 'medium small', dueDate: '2026-11-01', estimatedPomodoros: 2 }),
      task({ title: 'low', dueDate: '2026-11-01', priorityCode: 'LOW', estimatedPomodoros: 1 }),
      task({ title: 'high', dueDate: '2026-11-01', priorityCode: 'HIGH', estimatedPomodoros: 8 }),
    ];
    expect(order(tasks)).toEqual(['high', 'medium small', 'medium big', 'low']);
    // Already-completed Pomodoros reduce what is left.
    const progressed = [
      task({ title: 'half done', estimatedPomodoros: 6, completedPomodoros: 5 }),
      task({ title: 'untouched', estimatedPomodoros: 2 }),
    ];
    expect(order(progressed)).toEqual(['half done', 'untouched']);
  });

  it('ignores Done, archived and deleted tasks, and returns an empty list for no tasks', () => {
    const tasks = [
      task({ title: 'done', statusCode: 'DONE', dueDate: '2026-10-01' }),
      task({ title: 'archived', archived: true, dueDate: '2026-10-01' }),
      task({ title: 'deleted', deletedAt: '2026-10-02T00:00:00Z', dueDate: '2026-10-01' }),
      task({ title: 'real' }),
    ];
    expect(order(tasks)).toEqual(['real']);
    expect(rankTasks([], NOW)).toEqual([]);
  });

  it('explains each choice in a short sentence', () => {
    const reasons = rankTasks(
      [
        task({ title: 'a', dueDate: '2026-10-27' }),
        task({ title: 'b', dueDate: '2026-10-29', dueTime: '17:00', priorityCode: 'HIGH' }),
        task({ title: 'c', dueDate: '2026-10-30' }),
        task({ title: 'd', priorityCode: 'HIGH' }),
        task({ title: 'e', estimatedPomodoros: 1 }),
        task({ title: 'f', estimatedPomodoros: 5 }),
      ],
      NOW,
    ).map((r) => r.reason);
    expect(reasons[0]).toMatch(/^Overdue \(due /);
    expect(reasons[1]).toBe('Due today at 17:00, high priority.');
    expect(reasons[2]).toBe('Due Tomorrow.');
    expect(reasons[3]).toBe('High priority.');
    expect(reasons[4]).toBe('A quick win (about one Pomodoro left).');
    expect(reasons[5]).toBe('Next on your list.');
  });
});

// ------------------------------------------------------------------------------------------ intents
describe('classifyIntent', () => {
  it.each([
    ['Add task buy milk tomorrow', 'create'],
    ['create a new task to call mom', 'create'],
    ['Remind me to water the plants', 'create'],
    ['schedule dentist friday', 'create'],
    ["don't forget to pay rent", 'create'],
    ['I need to renew my passport', 'create'],
    ['What should I focus on next?', 'recommend'],
    ["what's next", 'recommend'],
    ['where should I start today', 'recommend'],
    ['help me prioritize', 'recommend'],
    ['Break this down for me', 'deconstruct'],
    ['deconstruct a task', 'deconstruct'],
    ['split this up into subtasks', 'deconstruct'],
    ['summarize my note', 'summarize'],
    ['hi', 'help'],
    ['Help!', 'help'],
    ['What can you do', 'help'],
    ['I feel overwhelmed today', 'chat'],
    ['', 'chat'],
  ])('"%s" -> %s', (message, expected) => {
    expect(classifyIntent(message)).toBe(expected);
  });

  it('a sentence that merely contains "task" is not a request to create one', () => {
    expect(classifyIntent('This task is hard')).toBe('chat');
    expect(classifyIntent('How do I add a task?')).toBe('chat');
  });
});

describe('localChatReply', () => {
  it('states the counts and what local mode can do', () => {
    expect(localChatReply('hello?', { open: 0, overdue: 0 })).toContain('no open tasks');
    expect(localChatReply('x', { open: 3, overdue: 1 })).toContain('3 open tasks, 1 overdue');
    expect(localChatReply('x', { open: 1, overdue: 0 })).toContain('1 open task.');
    expect(localChatReply('x', { open: 1, overdue: 0 })).toContain('local mode');
  });
});

// ------------------------------------------------------------------------------------------ decompose
describe('decomposeLocal', () => {
  it('picks steps by keyword in the title or the description', () => {
    expect(decomposeLocal('Fix login bug')[0]).toBe('Reproduce the problem');
    expect(decomposeLocal('Quarterly report')).toContain('Write a first draft');
    expect(decomposeLocal('Offsite for the team')).toContain('Make a timeline');
    expect(decomposeLocal('Chemistry exam')).toContain('Gather the materials');
    expect(decomposeLocal('Something vague', 'we need to design the new logo')[0]).toBe('Gather requirements');
  });

  it('always returns 3 to 6 steps, falling back to a generic breakdown', () => {
    for (const title of ['Fix bug', 'Write essay', 'Plan trip', 'Study', 'Design logo', 'Team meeting', 'Clean garage', 'Buy shoes', 'Zzz', '']) {
      const steps = decomposeLocal(title);
      expect(steps.length, title).toBeGreaterThanOrEqual(3);
      expect(steps.length, title).toBeLessThanOrEqual(6);
      expect(new Set(steps).size).toBe(steps.length);
    }
    expect(decomposeLocal('Zzz')).toEqual(['Clarify what "done" looks like', 'Break out the very first step', 'Do the main work', 'Review and finish']);
  });

  it('returns a copy, so callers cannot change the templates', () => {
    decomposeLocal('Fix bug').push('mutation');
    expect(decomposeLocal('Fix bug')).not.toContain('mutation');
  });
});

// ------------------------------------------------------------------------------------------ summary
describe('summarizeLocal', () => {
  it('summarizes the first sentences and collects action items', () => {
    const note = [
      '# Standup',
      '',
      'We reviewed the release plan. Sam owns the docs. The demo is on Friday and nothing is blocking it. Extra detail nobody needs.',
      '',
      '- [ ] Book the demo room',
      '- [x] Send the invite',
      'TODO: email the client about timing',
      'Action: update the changelog',
    ].join('\n');
    const result = summarizeLocal(note);
    expect(result.summary).toBe('We reviewed the release plan. Sam owns the docs. The demo is on Friday and nothing is blocking it.');
    expect(result.actionItems).toEqual(['Book the demo room', 'email the client about timing', 'update the changelog']);
  });

  it('strips Markdown and HTML noise from the summary', () => {
    const result = summarizeLocal('## Title\n\nSome **bold** text with a [link](https://example.com) and `code`. <b>Tags</b> go.\n\n```\nignored code\n```');
    expect(result.summary).toBe('Some bold text with a link and code. Tags go.');
    expect(result.summary).not.toMatch(/[*`<>\[\]]/);
  });

  it('copes with empty, tiny and huge notes', () => {
    expect(summarizeLocal('').summary).toBe('This note has no text to summarize yet.');
    expect(summarizeLocal('   \n\n  ').actionItems).toEqual([]);
    expect(summarizeLocal('Just one line').summary).toBe('Just one line');
    const huge = summarizeLocal('word '.repeat(50_000));
    expect(huge.summary.length).toBeLessThanOrEqual(330);
    const many = summarizeLocal(Array.from({ length: 40 }, (_, i) => `- [ ] item ${i}`).join('\n'));
    expect(many.actionItems).toHaveLength(15);
  });

  it('does not duplicate an item that appears both as a checkbox and as TODO', () => {
    const r = summarizeLocal('- [ ] call Sam\nTODO: Call Sam');
    expect(r.actionItems).toEqual(['call Sam']);
  });
});
