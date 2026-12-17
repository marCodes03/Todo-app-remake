import { Task } from '../../models/task.models';
import { moveFocusedDate } from '../../utils/calendar-dates';
import { compareForDay, groupByDate } from './calendar-data';

let n = 0;
const task = (over: Partial<Task>): Task => ({
  id: `t${n++}`,
  title: 'task',
  description: '',
  statusCode: 'TODO',
  priorityCode: 'MEDIUM',
  position: 0,
  estimatedPomodoros: 2,
  completedPomodoros: 0,
  dueDate: '2026-10-24',
  dueTime: null,
  archived: false,
  createdDate: '2026-10-01T00:00:00Z',
  completedDate: null,
  updatedAt: '2026-10-01T00:00:00Z',
  deletedAt: null,
  subtasks: [],
  ...over,
});

describe('groupByDate', () => {
  it('groups tasks by due date and skips undated, archived and deleted ones', () => {
    const map = groupByDate([
      task({ title: 'a', dueDate: '2026-10-24' }),
      task({ title: 'b', dueDate: '2026-10-24' }),
      task({ title: 'c', dueDate: '2026-10-25' }),
      task({ title: 'undated', dueDate: null }),
      task({ title: 'archived', archived: true }),
      task({ title: 'deleted', deletedAt: '2026-10-02T00:00:00Z' }),
    ]);
    expect([...map.keys()].sort()).toEqual(['2026-10-24', '2026-10-25']);
    expect(map.get('2026-10-24')!.map((t) => t.title).sort()).toEqual(['a', 'b']);
  });

  it('keeps Done tasks visible', () => {
    const map = groupByDate([task({ title: 'finished', statusCode: 'DONE' })]);
    expect(map.get('2026-10-24')).toHaveLength(1);
  });

  it('filters by the search text (title and description, case-insensitive)', () => {
    const tasks = [task({ title: 'Quarterly report' }), task({ title: 'Lunch', description: 'with the REPORT team' }), task({ title: 'Gym' })];
    expect(groupByDate(tasks, 'report').get('2026-10-24')!.map((t) => t.title).sort()).toEqual(['Lunch', 'Quarterly report']);
    expect(groupByDate(tasks, 'nothing').size).toBe(0);
  });

  it('orders a day: all-day by priority first, then timed items by time', () => {
    const list = groupByDate([
      task({ title: 'late', dueTime: '17:00' }),
      task({ title: 'all-day low', priorityCode: 'LOW' }),
      task({ title: 'early', dueTime: '08:30' }),
      task({ title: 'all-day high', priorityCode: 'HIGH' }),
      task({ title: 'noon', dueTime: '12:00', priorityCode: 'LOW' }),
    ]).get('2026-10-24')!;
    expect(list.map((t) => t.title)).toEqual(['all-day high', 'all-day low', 'early', 'noon', 'late']);
  });

  it('breaks ties by board position and then title', () => {
    const a = task({ title: 'b', position: 1 });
    const b = task({ title: 'a', position: 1 });
    const c = task({ title: 'z', position: 0 });
    expect([a, b, c].sort(compareForDay).map((t) => t.title)).toEqual(['z', 'a', 'b']);
  });
});

describe('moveFocusedDate (ARIA grid keys)', () => {
  it('moves by day and week and crosses month boundaries', () => {
    expect(moveFocusedDate('2026-10-31', 'ArrowRight')).toBe('2026-11-01');
    expect(moveFocusedDate('2026-11-01', 'ArrowLeft')).toBe('2026-10-31');
    expect(moveFocusedDate('2026-10-24', 'ArrowDown')).toBe('2026-10-31');
    expect(moveFocusedDate('2026-10-24', 'ArrowUp')).toBe('2026-10-17');
  });

  it('Home and End go to Monday and Sunday of the week', () => {
    expect(moveFocusedDate('2026-10-22', 'Home')).toBe('2026-10-19');
    expect(moveFocusedDate('2026-10-22', 'End')).toBe('2026-10-25');
    expect(moveFocusedDate('2026-10-25', 'Home')).toBe('2026-10-19');
  });

  it('PageUp and PageDown change month, clamping the day', () => {
    expect(moveFocusedDate('2026-03-31', 'PageUp')).toBe('2026-02-28');
    expect(moveFocusedDate('2026-12-15', 'PageDown')).toBe('2027-01-15');
  });

  it('ignores other keys', () => {
    expect(moveFocusedDate('2026-10-24', 'a')).toBeNull();
    expect(moveFocusedDate('2026-10-24', 'Enter')).toBeNull();
  });
});
