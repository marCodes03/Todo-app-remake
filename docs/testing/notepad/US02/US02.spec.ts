import { test, expect, goTo } from '../../fixtures';
import { bodyBox, preview, writeNote } from '../../fixtures/notes';

test.describe('NOTE-US02 Markdown preview that is safe', () => {
  test.beforeEach(async ({ app }) => {
    await goTo(app, 'Notepad');
  });

  test('NOTE-US02-TC01 common Markdown renders', async ({ app }) => {
    await writeNote(app, 'MD', '# Big title\n\nSome **bold** and *italic* and `code`.\n\n- one\n- two\n\n[Aether](https://example.com)');
    const view = await preview(app);
    await expect(view.getByRole('heading', { name: 'Big title' })).toBeVisible();
    await expect(view.locator('strong')).toHaveText('bold');
    await expect(view.locator('em')).toHaveText('italic');
    await expect(view.locator('code').first()).toHaveText('code');
    await expect(view.getByRole('listitem')).toHaveCount(2);
    await expect(view.getByRole('link', { name: 'Aether' })).toHaveAttribute('href', 'https://example.com');
  });

  test('NOTE-US02-TC02 task-list items render as read-only checkboxes', async ({ app }) => {
    await writeNote(app, 'Tasks', '- [ ] open item\n- [x] closed item');
    const view = await preview(app);
    const boxes = view.locator('input[type="checkbox"]');
    await expect(boxes).toHaveCount(2);
    await expect(boxes.nth(0)).not.toBeChecked();
    await expect(boxes.nth(1)).toBeChecked();
    await expect(boxes.nth(0)).toBeDisabled();
  });

  test('NOTE-US02-TC03 raw HTML is escaped and never runs', async ({ app }) => {
    let fired = false;
    app.on('dialog', (d) => {
      fired = true;
      void d.dismiss();
    });
    await writeNote(
      app,
      'XSS',
      ['<script>alert(1)</script>', '<img src=x onerror="alert(2)">', '<iframe src="https://example.invalid"></iframe>', '<b onmouseover="alert(3)" style="position:fixed">hi</b>'].join('\n\n'),
    );
    const view = await preview(app);
    await app.waitForTimeout(300);
    expect(fired).toBe(false);
    await expect(view.locator('script, iframe, img')).toHaveCount(0);
    await expect(view.locator('[onerror], [onmouseover], [style]')).toHaveCount(0);
    await expect(view).toContainText('<script>alert(1)</script>');
  });

  test('NOTE-US02-TC04 javascript: links are neutralised', async ({ app }) => {
    await writeNote(app, 'Links', '[click me](javascript:alert(1))');
    const view = await preview(app);
    const hrefs = await view.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    for (const h of hrefs) expect(h.toLowerCase()).not.toMatch(/^\s*javascript:/);
  });

  test('NOTE-US02-TC05 remote images are not fetched', async ({ app }) => {
    const hits: string[] = [];
    app.on('request', (r) => {
      if (r.url().includes('example.invalid')) hits.push(r.url());
    });
    await writeNote(app, 'Img', '![pixel](https://example.invalid/p.png)');
    await preview(app);
    await app.waitForTimeout(300);
    expect(hits).toEqual([]);
  });

  test('NOTE-US02-TC06 toggling Edit and Preview keeps the text', async ({ app }) => {
    await writeNote(app, 'Toggle', 'keep this text');
    await preview(app);
    const group = app.getByRole('group', { name: 'Editor mode' });
    await expect(group.getByRole('button', { name: 'Preview' })).toHaveAttribute('aria-pressed', 'true');
    await group.getByRole('button', { name: 'Edit' }).click();
    await expect(group.getByRole('button', { name: 'Edit' })).toHaveAttribute('aria-pressed', 'true');
    await expect(bodyBox(app)).toHaveValue('keep this text');
  });

  test('NOTE-US02-TC07 an empty body previews as empty', async ({ app }) => {
    await app.getByRole('button', { name: 'Create your first note' }).click();
    await preview(app);
    await expect(app.getByText('Nothing to preview yet.')).toBeVisible();
  });
});
