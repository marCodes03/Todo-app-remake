import { Directive, ElementRef, inject } from '@angular/core';

/** Up/Down/Home/End navigation between `[role="menuitem"]` children, as the ARIA menu pattern expects. */
@Directive({
  selector: '[appMenuNav]',
  host: { '(keydown)': 'onKeydown($event)' },
})
export class MenuNavDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected onKeydown(event: KeyboardEvent): void {
    const items = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'));
    if (!items.length) return;
    const index = items.indexOf(this.host.nativeElement.ownerDocument.activeElement as HTMLElement);
    let next: number;
    switch (event.key) {
      case 'ArrowDown':
        next = (index + 1) % items.length;
        break;
      case 'ArrowUp':
        next = (index - 1 + items.length) % items.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = items.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    items[next]?.focus();
  }
}
