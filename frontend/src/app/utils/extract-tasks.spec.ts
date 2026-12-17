import { extractUncheckedItems, normalizeKey } from './extract-tasks';

describe('extractUncheckedItems', () => {
  it('finds unchecked items across bullet and numbered styles, with indentation', () => {
    const items = extractUncheckedItems(
      ['# Meeting', '- [ ] call Bob', '* [ ] send report', '+ [ ] book room', '1. [ ] first', '2) [ ] second', '    - [ ] nested item'].join('\n'),
    );
    expect(items.map((i) => i.text)).toEqual(['call Bob', 'send report', 'book room', 'first', 'second', 'nested item']);
  });

  it('ignores checked items, plain bullets and checkbox-like text elsewhere in a line', () => {
    const items = extractUncheckedItems(['- [x] done', '- [X] also done', '- plain bullet', 'text - [ ] not at start', '-[ ] no space', '- [ ]', '- [ ]   '].join('\n'));
    expect(items).toEqual([]);
  });

  it('trims, bounds the title to 255 characters and de-duplicates within the note', () => {
    const long = 'x'.repeat(400);
    const items = extractUncheckedItems(`- [ ]   spaced   out   \n- [ ] Spaced out\n- [ ] ${long}`);
    expect(items).toHaveLength(2);
    expect(items[0]!.text).toBe('spaced   out');
    expect(items[1]!.text).toHaveLength(255);
  });

  it('produces stable keys: case and whitespace do not matter', () => {
    expect(normalizeKey('  Call   BOB ')).toBe('call bob');
    expect(extractUncheckedItems('- [ ] Call Bob')[0]!.key).toBe(extractUncheckedItems('- [ ]   call  bob')[0]!.key);
  });

  it('handles Windows line endings and empty input', () => {
    expect(extractUncheckedItems('- [ ] one\r\n- [ ] two\r\n').map((i) => i.text)).toEqual(['one', 'two']);
    expect(extractUncheckedItems('')).toEqual([]);
  });
});
