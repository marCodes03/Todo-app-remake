import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { NOTE_LIMITS } from '../models/note.models';
import { AetherDbService } from './aether-db.service';
import { NoteService } from './note.service';

function setup(userId: string = crypto.randomUUID()) {
  localStorage.clear();
  localStorage.setItem('aether-user', JSON.stringify({ id: userId, email: 'a@b.co', name: 'Ada', role: 'user' }));
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  return { notes: TestBed.inject(NoteService), db: TestBed.inject(AetherDbService).db()!, userId };
}

describe('NoteService', () => {
  it('creates, updates and lists notes newest-edited first', async () => {
    const { notes, db } = setup();
    const a = await notes.create('First', 'one');
    await new Promise((r) => setTimeout(r, 5));
    const b = await notes.create('Second');
    await vi.waitFor(() => expect(notes.all().map((n) => n.id)).toEqual([b.id, a.id]));

    await new Promise((r) => setTimeout(r, 5));
    await notes.update(a.id, { content: 'one, edited' });
    await vi.waitFor(() => expect(notes.all().map((n) => n.id)).toEqual([a.id, b.id]));
    expect((await db.notes.get(a.id))!.content).toBe('one, edited');
    expect(notes.count()).toBe(2);
  });

  it('a partial update leaves the other field alone and bounds both to the server limits', async () => {
    const { notes, db } = setup();
    const n = await notes.create('Keep me', 'body');
    await notes.update(n.id, { content: 'new body' });
    expect((await db.notes.get(n.id))!.title).toBe('Keep me');

    await notes.update(n.id, { title: 't'.repeat(400), content: 'c'.repeat(NOTE_LIMITS.contentMax + 50) });
    const saved = (await db.notes.get(n.id))!;
    expect(saved.title).toHaveLength(NOTE_LIMITS.titleMax);
    expect(saved.content).toHaveLength(NOTE_LIMITS.contentMax);
  });

  it('deletes softly, hides the note, and restores it for Undo', async () => {
    const { notes, db } = setup();
    const n = await notes.create('Oops');
    await notes.delete(n.id);
    expect((await db.notes.get(n.id))!.deletedAt).toBeTruthy();
    await vi.waitFor(() => expect(notes.all()).toHaveLength(0));

    await notes.restoreDeleted(n.id);
    await vi.waitFor(() => expect(notes.all()).toHaveLength(1));
    await notes.update('missing-id', { title: 'x' }); // unknown ids are ignored, not thrown
  });

  it('extracts unchecked lines into Medium-priority tasks due today, with the note as the source', async () => {
    const { notes, db } = setup();
    const n = await notes.create('Sprint planning', '');
    const content = '# Plan\n- [ ] write spec\n- [x] already done\n- [ ] review PR\n';

    const result = await notes.extractTasks(n.id, content, '2026-10-24');
    expect(result).toEqual({ created: 2, skipped: 0 });

    const tasks = (await db.tasks.toArray()).sort((a, b) => a.position - b.position);
    expect(tasks.map((t) => t.title)).toEqual(['write spec', 'review PR']); // first line on top
    expect(tasks[0]).toMatchObject({
      priorityCode: 'MEDIUM',
      estimatedPomodoros: 2,
      statusCode: 'TODO',
      dueDate: '2026-10-24',
      description: 'From note: Sprint planning',
    });
  });

  it('is idempotent: running again only creates tasks for new lines', async () => {
    const { notes, db } = setup();
    const n = await notes.create('Notes');
    await notes.extractTasks(n.id, '- [ ] one\n- [ ] two', '2026-10-24');

    const again = await notes.extractTasks(n.id, '- [ ] one\n- [ ]   TWO  \n- [ ] three', '2026-10-24');
    expect(again).toEqual({ created: 1, skipped: 2 });
    expect((await db.tasks.toArray()).map((t) => t.title).sort()).toEqual(['one', 'three', 'two']);

    const none = await notes.extractTasks(n.id, '- [ ] one\n- [ ] three', '2026-10-24');
    expect(none).toEqual({ created: 0, skipped: 2 });
    expect(await db.tasks.count()).toBe(3);
  });

  it('extraction ignores a missing or deleted note', async () => {
    const { notes, db } = setup();
    expect(await notes.extractTasks('nope', '- [ ] x')).toEqual({ created: 0, skipped: 0 });
    const n = await notes.create('Gone');
    await notes.delete(n.id);
    expect(await notes.extractTasks(n.id, '- [ ] x')).toEqual({ created: 0, skipped: 0 });
    expect(await db.tasks.count()).toBe(0);
  });

  it('keeps each account in its own database', async () => {
    const first = setup();
    await first.notes.create('alice note');
    const second = setup();
    expect(await second.db.notes.count()).toBe(0);
  });

  it('creates a welcome note that contains extractable tasks', async () => {
    const { notes, db } = setup();
    const w = await notes.createWelcomeNote();
    const result = await notes.extractTasks(w.id, w.content, '2026-10-24');
    expect(result.created).toBe(2);
    expect(await db.tasks.count()).toBe(2);
  });
});
