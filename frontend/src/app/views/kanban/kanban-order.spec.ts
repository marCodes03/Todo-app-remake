import { fullInsertIndex, stepTargetIndex } from './kanban-order';

describe('fullInsertIndex', () => {
  const full = ['a', 'b', 'c', 'd', 'e'];

  it('is the identity when nothing is filtered', () => {
    expect(fullInsertIndex(full, full, 'e', 0)).toBe(0);
    expect(fullInsertIndex(full, full, 'a', 2)).toBe(2); // [b,c,d,e] -> before d
    expect(fullInsertIndex(full, full, 'a', 99)).toBe(4); // end
  });

  it('maps a position in a filtered list onto the full column', () => {
    // Only a, c, e are visible. Dragging "a" between c and e.
    const visible = ['a', 'c', 'e'];
    expect(fullInsertIndex(full, visible, 'a', 1)).toBe(3); // [b,c,d,e]: before e (index 3)
    // Dropping at the very end of the visible list goes after the last visible card.
    expect(fullInsertIndex(full, visible, 'a', 2)).toBe(4);
  });

  it('handles a card arriving from another column (not in the target lists)', () => {
    expect(fullInsertIndex(['a', 'b'], ['b'], 'x', 0)).toBe(1); // before b
    expect(fullInsertIndex(['a', 'b'], ['a'], 'x', 1)).toBe(1); // after the last visible (a)
  });

  it('inserts at the top when nothing in the column is visible', () => {
    expect(fullInsertIndex(['a', 'b'], [], 'x', 0)).toBe(0);
  });
});

describe('stepTargetIndex', () => {
  const ids = ['a', 'b', 'c'];

  it('steps up and down within the visible list', () => {
    expect(stepTargetIndex(ids, 'b', -1)).toBe(0);
    expect(stepTargetIndex(ids, 'b', 1)).toBe(2);
  });

  it('returns null at the edges and for unknown ids', () => {
    expect(stepTargetIndex(ids, 'a', -1)).toBeNull();
    expect(stepTargetIndex(ids, 'c', 1)).toBeNull();
    expect(stepTargetIndex(ids, 'zzz', 1)).toBeNull();
  });

  it('composes with fullInsertIndex to swap neighbours', () => {
    const full = ['a', 'b', 'c'];
    const target = stepTargetIndex(full, 'a', 1)!;
    expect(fullInsertIndex(full, full, 'a', target)).toBe(1); // [b,c] -> insert at 1 = b, a, c
  });
});
