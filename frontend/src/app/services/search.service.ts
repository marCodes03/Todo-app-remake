import { Injectable, signal } from '@angular/core';

/** The global search box. Views filter their own content by `query`; notes join in Phase 3. */
@Injectable({ providedIn: 'root' })
export class SearchService {
  readonly query = signal('');
  private input: HTMLInputElement | null = null;

  register(input: HTMLInputElement | null): void {
    this.input = input;
  }

  focus(): void {
    this.input?.focus();
    this.input?.select();
  }

  clear(): void {
    this.query.set('');
  }
}

/** Case-insensitive match used by every view that reacts to the global search. */
export function matchesQuery(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => f?.toLowerCase().includes(q));
}
