import { SawitSelectionState } from './editor.types';

export class SawitSelectionManager {
  private savedRange: Range | null = null;

  constructor(private readonly editorEl: HTMLElement) {}

  save(): void {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return;
    }
    const range = selection.getRangeAt(0);
    if (this.editorEl.contains(range.commonAncestorContainer)) {
      this.savedRange = range.cloneRange();
    }
  }

  restore(): void {
    if (!this.savedRange) {
      return;
    }
    const selection = window.getSelection();
    if (!selection) {
      return;
    }
    selection.removeAllRanges();
    selection.addRange(this.savedRange);
  }

  hasSavedSelection(): boolean {
    return this.savedRange !== null;
  }

  getSelectedText(): string {
    const selection = window.getSelection();
    return selection ? selection.toString() : '';
  }

  insertHtmlAtCaret(html: string): void {
    this.editorEl.focus();
    this.restore();

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      this.editorEl.insertAdjacentHTML('beforeend', html);
      return;
    }

    const range = selection.getRangeAt(0);
    if (!this.editorEl.contains(range.commonAncestorContainer)) {
      this.editorEl.insertAdjacentHTML('beforeend', html);
      return;
    }

    range.deleteContents();
    const template = document.createElement('template');
    template.innerHTML = html;
    const fragment = template.content;
    const lastNode = fragment.lastChild;
    range.insertNode(fragment);

    if (lastNode) {
      const nextRange = document.createRange();
      nextRange.setStartAfter(lastNode);
      nextRange.collapse(true);
      selection.removeAllRanges();
      selection.addRange(nextRange);
      this.savedRange = nextRange.cloneRange();
    }
  }

  getState(): SawitSelectionState {
    const empty: SawitSelectionState = {
      bold: false,
      italic: false,
      underline: false,
      strike: false,
      ul: false,
      ol: false,
      blockquote: false,
      link: false,
      blockTag: 'p',
      align: '',
    };

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return empty;
    }

    const anchor = selection.anchorNode;
    if (!anchor || !this.editorEl.contains(anchor)) {
      return empty;
    }

    let current: Node | null = anchor.nodeType === Node.TEXT_NODE ? anchor.parentElement : anchor;
    const state: SawitSelectionState = { ...empty };

    while (current && current !== this.editorEl) {
      if (current instanceof HTMLElement) {
        const tag = current.tagName.toLowerCase();
        if (tag === 'b' || tag === 'strong') state.bold = true;
        if (tag === 'i' || tag === 'em') state.italic = true;
        if (tag === 'u') state.underline = true;
        if (tag === 's' || tag === 'strike' || tag === 'del') state.strike = true;
        if (tag === 'ul') state.ul = true;
        if (tag === 'ol') state.ol = true;
        if (tag === 'blockquote') {
          state.blockquote = true;
          state.blockTag = 'blockquote';
        }
        if (tag === 'a') state.link = true;
        if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'p') {
          if (state.blockTag === 'p') {
            state.blockTag = tag;
          }
        }
        if (!state.align && current.style.textAlign) {
          const align = current.style.textAlign.toLowerCase();
          if (align === 'left' || align === 'center' || align === 'right' || align === 'justify') {
            state.align = align;
          }
        }
      }
      current = current.parentElement;
    }

    return state;
  }
}
