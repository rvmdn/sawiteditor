export class SawitHistoryManager {
  private stack: string[] = [''];
  private pointer = 0;

  constructor(private readonly maxEntries = 80) {}

  reset(initialHtml = ''): void {
    this.stack = [initialHtml];
    this.pointer = 0;
  }

  record(html: string): void {
    if (this.stack[this.pointer] === html) {
      return;
    }

    // Drop redo branch when a new edit occurs after undo
    if (this.pointer < this.stack.length - 1) {
      this.stack = this.stack.slice(0, this.pointer + 1);
    }

    this.stack.push(html);
    if (this.stack.length > this.maxEntries) {
      this.stack.shift();
    } else {
      this.pointer++;
    }
  }

  canUndo(): boolean {
    return this.pointer > 0;
  }

  canRedo(): boolean {
    return this.pointer < this.stack.length - 1;
  }

  undo(): string | null {
    if (!this.canUndo()) {
      return null;
    }
    this.pointer--;
    return this.stack[this.pointer];
  }

  redo(): string | null {
    if (!this.canRedo()) {
      return null;
    }
    this.pointer++;
    return this.stack[this.pointer];
  }
}
