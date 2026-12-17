import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { renderMarkdown } from '../../utils/markdown';

/**
 * Renders note text as HTML. This is the only place in the app that binds raw HTML: the string comes from
 * `renderMarkdown`, which escapes source HTML and then sanitizes with a strict DOMPurify allowlist (see
 * markdown.spec.ts for the hostile-input cases). Angular's own sanitizer is bypassed deliberately because it
 * would strip the read-only task checkboxes, and the content has already been sanitized.
 */
@Component({
  selector: 'app-markdown-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="markdown-body" [innerHTML]="html()"></div>`,
})
export class MarkdownPreviewComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly source = input.required<string>();

  protected readonly html = computed(() => this.sanitizer.bypassSecurityTrustHtml(renderMarkdown(this.source())));
}
