import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  action?: () => void;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  /** Shows a short message. With an action (for example Undo) it stays a little longer. */
  show(message: string, options: { actionLabel?: string; action?: () => void; durationMs?: number } = {}): number {
    const id = this.nextId++;
    const toast: Toast = { id, message };
    if (options.actionLabel) toast.actionLabel = options.actionLabel;
    if (options.action) toast.action = options.action;
    this.toasts.update((list) => [...list.slice(-2), toast]);
    setTimeout(() => this.dismiss(id), options.durationMs ?? (options.action ? 7000 : 4000));
    return id;
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
