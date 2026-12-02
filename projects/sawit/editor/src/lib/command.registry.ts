import { SawitCommandContext, SawitCustomButton } from './editor.types';

export interface SawitCommandDefinition {
  id: string;
  tooltip: string;
  exec: (ctx: SawitCommandContext, value?: string) => void;
}

/**
 * Extensible command registry inspired by Jodit's modular command architecture.
 * Uses Selection/Range restoration + browser editing commands for MVP formatting,
 * and allows registering custom commands/plugins without touching core.
 */
export class SawitCommandRegistry {
  private readonly commands = new Map<string, SawitCommandDefinition>();

  constructor() {
    this.registerDefaults();
  }

  register(def: SawitCommandDefinition): void {
    this.commands.set(def.id, def);
  }

  registerCustomButton(button: SawitCustomButton): void {
    this.register({
      id: button.id,
      tooltip: button.tooltip || button.label,
      exec: (ctx) => button.exec(ctx),
    });
  }

  get(id: string): SawitCommandDefinition | undefined {
    return this.commands.get(id);
  }

  execute(id: string, ctx: SawitCommandContext, value?: string): boolean {
    const cmd = this.commands.get(id);
    if (!cmd) {
      return false;
    }
    ctx.focus();
    ctx.restoreSelection();
    cmd.exec(ctx, value);
    ctx.saveSelection();
    ctx.recordHistory();
    return true;
  }

  private execDoc(command: string, value?: string): void {
    // Use defaultParagraphSeparator so Enter creates <p> instead of <div>
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.execCommand(command, false, value);
  }

  private registerDefaults(): void {
    const simpleExec: Array<[string, string, string, string?]> = [
      ['bold', 'Bold (Ctrl+B)', 'bold'],
      ['italic', 'Italic (Ctrl+I)', 'italic'],
      ['underline', 'Underline (Ctrl+U)', 'underline'],
      ['strike', 'Strikethrough', 'strikeThrough'],
      ['subscript', 'Subscript', 'subscript'],
      ['superscript', 'Superscript', 'superscript'],
      ['ul', 'Bullet List', 'insertUnorderedList'],
      ['ol', 'Numbered List', 'insertOrderedList'],
      ['indent', 'Increase Indent', 'indent'],
      ['outdent', 'Decrease Indent', 'outdent'],
      ['alignLeft', 'Align Left', 'justifyLeft'],
      ['alignCenter', 'Align Center', 'justifyCenter'],
      ['alignRight', 'Align Right', 'justifyRight'],
      ['alignJustify', 'Justify', 'justifyFull'],
      ['unlink', 'Remove Link', 'unlink'],
      ['hr', 'Horizontal Line', 'insertHorizontalRule'],
      ['removeFormat', 'Clear Formatting', 'removeFormat'],
      ['p', 'Paragraph', 'formatBlock', 'p'],
      ['h1', 'Heading 1', 'formatBlock', 'h1'],
      ['h2', 'Heading 2', 'formatBlock', 'h2'],
      ['h3', 'Heading 3', 'formatBlock', 'h3'],
      ['h4', 'Heading 4', 'formatBlock', 'h4'],
      ['blockquote', 'Quote', 'formatBlock', 'blockquote'],
      ['codeBlock', 'Code Block', 'formatBlock', 'pre'],
    ];

    for (const [id, tooltip, docCmd, arg] of simpleExec) {
      this.register({
        id,
        tooltip,
        exec: () => this.execDoc(docCmd, arg),
      });
    }

    this.register({
      id: 'link',
      tooltip: 'Insert Link',
      exec: (ctx, url) => {
        if (!url) return;
        const safeUrl = /^(https?:\/\/|mailto:|tel:|\/)/i.test(url.trim())
          ? url.trim()
          : `https://${url.trim()}`;
        const sel = window.getSelection();
        if (sel && sel.toString().trim().length > 0) {
          this.execDoc('createLink', safeUrl);
        } else {
          ctx.insertHtml(`<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl}</a>`);
        }
      },
    });

    this.register({
      id: 'foreColor',
      tooltip: 'Text Color',
      exec: (_ctx, color) => {
        if (color) this.execDoc('foreColor', color);
      },
    });

    this.register({
      id: 'hiliteColor',
      tooltip: 'Highlight Color',
      exec: (_ctx, color) => {
        if (color) this.execDoc('hiliteColor', color);
      },
    });

    this.register({
      id: 'fontSize',
      tooltip: 'Font Size',
      exec: (ctx, sizePt) => {
        if (!sizePt) return;
        // Apply temporary font size marker, then replace <font size="7"> with clean <span style="font-size: Xpt">
        this.execDoc('fontSize', '7');
        const fonts = ctx.editorEl.querySelectorAll('font[size="7"]');
        for (const fontEl of Array.from(fonts)) {
          const span = document.createElement('span');
          span.style.fontSize = `${sizePt}pt`;
          span.innerHTML = fontEl.innerHTML;
          fontEl.replaceWith(span);
        }
      },
    });

    this.register({
      id: 'clear',
      tooltip: 'Clear All Content',
      exec: (ctx) => {
        ctx.setHtml('', true);
      },
    });
  }
}
