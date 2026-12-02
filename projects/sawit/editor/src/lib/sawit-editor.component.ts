import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  computed,
  forwardRef,
  inject,
  signal,
} from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { SawitCommandRegistry } from './command.registry';
import { SAWIT_EDITOR_ICONS, SAWIT_TEXT_LABELS } from './editor-icons';
import {
  DEFAULT_SAWIT_TOOLBAR,
  SawitCommandContext,
  SawitCustomButton,
  SawitEditorOptions,
  SawitSelectionState,
  SawitToolbarToken,
} from './editor.types';
import { SawitHistoryManager } from './history.manager';
import { SawitImageManager } from './image.manager';
import { escapeHtml, sanitizeSawitHtml } from './sanitizer.util';
import { SawitSelectionManager } from './selection.manager';
import { SawitTableManager } from './table.manager';

@Component({
  selector: 'sawit-editor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './sawit-editor.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SawitEditorComponent),
      multi: true,
    },
  ],
  template: `
    <div
      class="sawit-editor"
      [class.sawit-editor--dark]="dark"
      [class.sawit-editor--fullscreen]="isFullscreen()"
      [class.sawit-editor--disabled]="isDisabled()"
    >
      <!-- Toolbar -->
      <div class="sawit-toolbar" role="toolbar" aria-label="Editor toolbar">
        @for (token of toolbarItems(); track $index) {
          @if (token === '|') {
            <span class="sawit-toolbar__separator" aria-hidden="true"></span>
          } @else if (token === 'heading') {
            <select
              class="sawit-toolbar__select"
              aria-label="Heading"
              title="Heading / Paragraph"
              [value]="selectionState().blockTag"
              [disabled]="isButtonDisabled(token)"
              (mousedown)="saveSelectionOnly()"
              (change)="onHeadingChange($event)"
            >
              <option value="p">Paragraph</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
              <option value="h4">Heading 4</option>
              <option value="blockquote">Quote</option>
            </select>
          } @else if (token === 'fontSize') {
            <select
              class="sawit-toolbar__select"
              aria-label="Font Size"
              title="Font Size (pt)"
              [disabled]="isButtonDisabled(token)"
              (mousedown)="saveSelectionOnly()"
              (change)="onFontSizeChange($event)"
            >
              <option value="">Size</option>
              @for (sz of wordFontSizes; track sz) {
                <option [value]="sz">{{ sz }}</option>
              }
            </select>
          } @else if (token === 'ul' || token === 'ol') {
            <span class="sawit-toolbar__split">
              <button
                type="button"
                class="sawit-toolbar__btn"
                [class.is-active]="isButtonActive(token)"
                [disabled]="isButtonDisabled(token)"
                [title]="getTooltip(token)"
                (mousedown)="onToolbarMouseDown($event)"
                (click)="onToolbarClick(token)"
              >
                @if (getIconHtml(token); as iconHtml) {
                  <span class="sawit-toolbar__icon" [innerHTML]="iconHtml"></span>
                }
              </button>
              <select
                class="sawit-toolbar__split-select"
                [attr.aria-label]="token === 'ul' ? 'Bullet style' : 'Numbering style'"
                [title]="token === 'ul' ? 'Bullet List Style' : 'Numbered List Style'"
                [disabled]="isButtonDisabled(token)"
                (mousedown)="saveSelectionOnly()"
                (change)="onListStyleChange(token, $event)"
              >
                <option value="">▾</option>
                @if (token === 'ul') {
                  <option value="disc">• Disc</option>
                  <option value="circle">◦ Circle</option>
                  <option value="square">▪ Square</option>
                } @else {
                  <option value="decimal">1, 2, 3</option>
                  <option value="lower-alpha">a, b, c</option>
                  <option value="upper-alpha">A, B, C</option>
                  <option value="lower-roman">i, ii, iii</option>
                  <option value="upper-roman">I, II, III</option>
                }
              </select>
            </span>
          } @else if (token === 'foreColor' || token === 'hiliteColor') {
            <label
              class="sawit-toolbar__btn sawit-toolbar__color-wrap"
              [title]="getTooltip(token)"
              (mousedown)="saveSelectionOnly()"
            >
              @if (getIconHtml(token); as iconHtml) {
                <span class="sawit-toolbar__icon" [innerHTML]="iconHtml"></span>
              }
              <input
                type="color"
                class="sawit-toolbar__color-input"
                [attr.aria-label]="getTooltip(token)"
                [disabled]="isButtonDisabled(token)"
                (input)="onColorChange(token, $event)"
              />
            </label>
          } @else {
            <button
              type="button"
              class="sawit-toolbar__btn"
              [class.is-active]="isButtonActive(token)"
              [disabled]="isButtonDisabled(token)"
              [title]="getTooltip(token)"
              (mousedown)="onToolbarMouseDown($event)"
              (click)="onToolbarClick(token)"
            >
              @if (getIconHtml(token); as iconHtml) {
                <span class="sawit-toolbar__icon" [innerHTML]="iconHtml"></span>
              } @else {
                <span class="sawit-toolbar__label">{{ getTextLabel(token) }}</span>
              }
            </button>
          }
        }
      </div>

      <!-- Inline Link Popover -->
      @if (linkPopoverOpen()) {
        <div class="sawit-link-bar">
          <input
            type="url"
            class="sawit-link-bar__input"
            placeholder="https://example.com"
            [(ngModel)]="linkUrlInput"
            (keydown.enter)="applyLink($event)"
            (keydown.escape)="closeLinkPopover()"
          />
          <button type="button" class="sawit-link-bar__apply" (click)="applyLink($event)">Apply</button>
          <button type="button" class="sawit-link-bar__cancel" (click)="closeLinkPopover()">Cancel</button>
        </div>
      }

      <!-- Inline Table Grid Picker -->
      @if (tablePickerOpen()) {
        <div class="sawit-table-picker">
          <div class="sawit-table-picker__header">
            <span>Insert Table: {{ tableHover().rows }} × {{ tableHover().cols }}</span>
            <button type="button" class="sawit-link-bar__cancel" (click)="tablePickerOpen.set(false)">Close</button>
          </div>
          <div class="sawit-table-picker__grid">
            @for (r of tableGridIndices; track r) {
              <div class="sawit-table-picker__row">
                @for (c of tableGridIndices; track c) {
                  <button
                    type="button"
                    class="sawit-table-picker__cell"
                    [class.is-highlighted]="r <= tableHover().rows && c <= tableHover().cols"
                    [attr.aria-label]="'Insert ' + r + 'x' + c + ' table'"
                    (mouseenter)="tableHover.set({ rows: r, cols: c })"
                    (click)="insertTable(r, c)"
                  ></button>
                }
              </div>
            }
          </div>
        </div>
      }

      <!-- Inline Find & Replace Bar -->
      @if (findReplaceOpen()) {
        <div class="sawit-find-bar">
          <input
            type="text"
            class="sawit-find-bar__input"
            placeholder="Find..."
            [(ngModel)]="findQuery"
            (input)="updateFindCount()"
            (keydown.enter)="findNext($event)"
            (keydown.escape)="closeFindReplace()"
          />
          <input
            type="text"
            class="sawit-find-bar__input"
            placeholder="Replace with..."
            [(ngModel)]="replaceQuery"
            (keydown.escape)="closeFindReplace()"
          />
          <label class="sawit-find-bar__check">
            <input type="checkbox" [(ngModel)]="findMatchCase" (change)="updateFindCount()" />
            Aa
          </label>
          <span class="sawit-find-bar__count">{{ findMatchCount() }} matches</span>
          <button type="button" class="sawit-table-bar__btn" (click)="findNext($event)">Find Next</button>
          <button type="button" class="sawit-table-bar__btn" (click)="replaceCurrent()">Replace</button>
          <button type="button" class="sawit-link-bar__apply" (click)="replaceAll()">Replace All</button>
          <button type="button" class="sawit-link-bar__cancel" (click)="closeFindReplace()">Close</button>
        </div>
      }

      <!-- Contextual Table Actions Bar -->
      @if (activeTableCell() && !isSourceMode()) {
        <div class="sawit-table-bar">
          <span class="sawit-table-bar__label">Table:</span>
          <button type="button" class="sawit-table-bar__btn" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('addRow')">+ Row</button>
          <button type="button" class="sawit-table-bar__btn" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('delRow')">- Row</button>
          <button type="button" class="sawit-table-bar__btn" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('addCol')">+ Col</button>
          <button type="button" class="sawit-table-bar__btn" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('delCol')">- Col</button>
          <button type="button" class="sawit-table-bar__btn" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('mergeRight')">Merge →</button>
          <button type="button" class="sawit-table-bar__btn" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('mergeDown')">Merge ↓</button>
          <button type="button" class="sawit-table-bar__btn" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('splitCell')">Split</button>
          <button type="button" class="sawit-table-bar__btn sawit-table-bar__btn--danger" (mousedown)="onToolbarMouseDown($event)" (click)="tableAction('delTable')">Delete Table</button>
        </div>
      }

      <!-- Hidden File Input for Image Upload -->
      <input
        #imageInput
        type="file"
        accept="image/*"
        hidden
        (change)="onImageFileSelected($event)"
      />

      <!-- Editable Surface / Source Mode -->
      <div
        #workplaceRef
        class="sawit-workplace"
        [style.height.px]="editorHeight()"
        [style.flex]="editorHeight() ? '0 0 auto' : null"
        (scroll)="updateResizerBox()"
      >
        @if (isSourceMode()) {
          <textarea
            class="sawit-source"
            [style.min-height.px]="mergedOptions().minHeight"
            [style.max-height.px]="mergedOptions().maxHeight || null"
            [readonly]="isDisabled()"
            [value]="sourceValue()"
            (input)="onSourceInput($event)"
            (blur)="onEditorBlur()"
          ></textarea>
        }

        <div
          #editorSurface
          class="sawit-wysiwyg"
          [class.is-hidden]="isSourceMode()"
          [attr.contenteditable]="!isDisabled()"
          [attr.data-placeholder]="mergedOptions().placeholder"
          [style.min-height.px]="mergedOptions().minHeight"
          [style.max-height.px]="mergedOptions().maxHeight || null"
          (input)="onSurfaceInput()"
          (click)="onSurfaceClick($event)"
          (keyup)="syncSelectionState()"
          (mouseup)="syncSelectionState()"
          (paste)="onPaste($event)"
          (dragover)="onDragOver($event)"
          (drop)="onDrop($event)"
          (keydown)="onKeyDown($event)"
          (blur)="onEditorBlur()"
        ></div>

        @if (resizerBox(); as box) {
          <div
            class="sawit-img-resizer"
            [style.left.px]="box.left"
            [style.top.px]="box.top"
            [style.width.px]="box.width"
            [style.height.px]="box.height"
          >
            <span class="sawit-img-resizer__badge">
              {{ box.width }}×{{ box.height }}px ({{ box.percent }}%)
            </span>
            <span
              class="sawit-img-resizer__handle"
              title="Drag to resize & compress"
              (mousedown)="onResizeStart($event)"
            ></span>
          </div>
        }
      </div>

      <!-- Status Bar -->
      @if (mergedOptions().showStatusBar) {
        <div class="sawit-statusbar">
          <span class="sawit-statusbar__brand">sawit-editor</span>
          <div class="sawit-statusbar__right">
            <span class="sawit-statusbar__stats">
              {{ stats().words }} words &middot; {{ stats().chars }} chars
            </span>
            @if (mergedOptions().allowResizeY && !isFullscreen()) {
              <span
                class="sawit-statusbar__resizer"
                title="Drag to resize editor height"
                (mousedown)="onEditorResizeStart($event)"
              >&#x22F1;</span>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class SawitEditorComponent implements ControlValueAccessor, AfterViewInit, OnDestroy {
  @ViewChild('editorSurface') private editorSurface?: ElementRef<HTMLDivElement>;
  @ViewChild('workplaceRef') private workplaceRef?: ElementRef<HTMLDivElement>;
  @ViewChild('imageInput') private imageInput?: ElementRef<HTMLInputElement>;

  private readonly domSanitizer = inject(DomSanitizer);
  private readonly registry = new SawitCommandRegistry();
  private readonly history = new SawitHistoryManager();
  private readonly imageManager = new SawitImageManager();
  private readonly tableManager = new SawitTableManager();
  private selectionManager?: SawitSelectionManager;

  private readonly iconCache = new Map<string, SafeHtml>();
  private readonly customButtonsMap = new Map<string, SawitCustomButton>();

  private currentHtml = '';
  private historyTimer: ReturnType<typeof setTimeout> | null = null;
  private selectedImgEl: HTMLImageElement | null = null;
  private removeResizeListeners: (() => void) | null = null;
  private removeEditorResizeListeners: (() => void) | null = null;
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  @Input() dark = false;

  @Input()
  set options(value: SawitEditorOptions | undefined) {
    this._options.set(value || {});
    this.registerPluginsAndCustomButtons();
  }
  get options(): SawitEditorOptions {
    return this._options();
  }

  @Output() htmlChange = new EventEmitter<string>();

  private readonly _options = signal<SawitEditorOptions>({});
  private readonly _disabled = signal(false);

  readonly isSourceMode = signal(false);
  readonly isFullscreen = signal(false);
  readonly linkPopoverOpen = signal(false);
  readonly tablePickerOpen = signal(false);
  readonly findReplaceOpen = signal(false);
  readonly findMatchCount = signal(0);
  readonly tableHover = signal({ rows: 3, cols: 3 });
  readonly activeTableCell = signal<HTMLTableCellElement | null>(null);
  readonly tableGridIndices = [1, 2, 3, 4, 5, 6];
  readonly wordFontSizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
  readonly sourceValue = signal('');
  readonly selectionState = signal<SawitSelectionState>({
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
  });
  readonly stats = signal({ words: 0, chars: 0 });
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  readonly editorHeight = signal<number | null>(null);
  readonly resizerBox = signal<{ left: number; top: number; width: number; height: number; percent: number } | null>(null);

  linkUrlInput = '';
  findQuery = '';
  replaceQuery = '';
  findMatchCase = false;
  private findCursorIndex = 0;

  readonly mergedOptions = computed(() => {
    const opt = this._options();
    return {
      placeholder: opt.placeholder ?? 'Tulis di sini...',
      minHeight: opt.minHeight ?? 220,
      maxHeight: opt.maxHeight,
      readonly: opt.readonly ?? false,
      showStatusBar: opt.showStatusBar ?? true,
      sanitizePaste: opt.sanitizePaste ?? true,
      allowResizeY: opt.allowResizeY ?? true,
      image: {
        maxWidth: opt.image?.maxWidth ?? 1600,
        quality: opt.image?.quality ?? 0.85,
        minResizeWidth: opt.image?.minResizeWidth ?? 40,
      },
      toolbar: opt.toolbar ?? DEFAULT_SAWIT_TOOLBAR,
    };
  });

  readonly isDisabled = computed(() => this._disabled() || this.mergedOptions().readonly);

  readonly toolbarItems = computed<SawitToolbarToken[]>(() => {
    const base = this.mergedOptions().toolbar;
    const customIds = Array.from(this.customButtonsMap.keys()).filter((id) => !base.includes(id));
    return customIds.length > 0 ? [...base, '|', ...customIds] : base;
  });

  ngAfterViewInit(): void {
    const el = this.editorSurface?.nativeElement;
    if (!el) return;

    this.selectionManager = new SawitSelectionManager(el);
    el.innerHTML = this.currentHtml;
    this.history.reset(this.currentHtml);
    this.updateStatsAndHistoryFlags();
    this.initPlugins();
  }

  ngOnDestroy(): void {
    if (this.historyTimer) {
      clearTimeout(this.historyTimer);
    }
    this.removeResizeListeners?.();
    this.removeEditorResizeListeners?.();
    this.imageManager.clearCache();
    for (const plugin of this._options().plugins ?? []) {
      plugin.onDestroy?.();
    }
  }

  // --- ControlValueAccessor ---
  writeValue(value: string | null): void {
    const sanitized = sanitizeSawitHtml(value || '');
    this.currentHtml = sanitized;
    this.sourceValue.set(sanitized);
    if (this.editorSurface?.nativeElement) {
      this.editorSurface.nativeElement.innerHTML = sanitized;
      this.history.reset(sanitized);
      this.updateStatsAndHistoryFlags();
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this._disabled.set(isDisabled);
  }

  // --- Public API ---
  clear(): void {
    this.setHtml('', true);
  }

  setHtml(html: string, recordHistory = true): void {
    const clean = sanitizeSawitHtml(html);
    this.currentHtml = clean;
    this.sourceValue.set(clean);
    if (this.editorSurface?.nativeElement) {
      this.editorSurface.nativeElement.innerHTML = clean;
    }
    if (recordHistory) {
      this.history.record(clean);
    }
    this.emitChange(clean);
  }

  getHtml(): string {
    return this.currentHtml;
  }

  // --- Event Handlers ---
  onToolbarMouseDown(event: MouseEvent): void {
    // Prevent button focus from stealing selection inside contenteditable
    event.preventDefault();
    this.selectionManager?.save();
  }

  onToolbarClick(token: SawitToolbarToken): void {
    if (this.isDisabled()) return;

    if (token === 'undo') {
      this.performUndo();
      return;
    }
    if (token === 'redo') {
      this.performRedo();
      return;
    }
    if (token === 'source') {
      this.toggleSourceMode();
      return;
    }
    if (token === 'fullscreen') {
      this.isFullscreen.update((v) => !v);
      return;
    }
    if (token === 'link') {
      this.selectionManager?.save();
      this.linkUrlInput = '';
      this.linkPopoverOpen.set(true);
      return;
    }
    if (token === 'image') {
      this.selectionManager?.save();
      this.imageInput?.nativeElement.click();
      return;
    }
    if (token === 'table') {
      this.selectionManager?.save();
      this.tablePickerOpen.update((v) => !v);
      return;
    }
    if (token === 'findReplace') {
      this.findReplaceOpen.update((v) => !v);
      this.updateFindCount();
      return;
    }

    const ctx = this.createContext();
    if (!ctx) return;

    if (token === 'ol') {
      const wasInOl = this.selectionManager?.getState().ol;
      this.registry.execute('ol', ctx);
      if (!wasInOl) {
        this.applyContinuedOlStart(ctx.editorEl);
      }
      this.syncFromSurface(false);
      this.syncSelectionState();
      return;
    }

    this.registry.execute(token, ctx);
    this.syncFromSurface(false);
    this.syncSelectionState();
  }

  saveSelectionOnly(): void {
    this.selectionManager?.save();
  }

  onHeadingChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const tag = select.value;
    if (!tag || this.isDisabled()) return;

    const ctx = this.createContext();
    if (!ctx) return;

    this.registry.execute(tag, ctx);
    this.syncFromSurface(false);
    this.syncSelectionState();
  }

  onListStyleChange(listType: string, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const listStyleType = select.value;
    select.value = '';
    if ((listType !== 'ul' && listType !== 'ol') || !listStyleType || this.isDisabled()) return;

    const ctx = this.createContext();
    if (!ctx) return;

    // Ensure selection is inside the requested list type first
    const state = this.selectionManager?.getState();
    const alreadyInList = listType === 'ul' ? state?.ul : state?.ol;
    if (!alreadyInList) {
      this.registry.execute(listType, ctx);
    } else {
      ctx.focus();
      ctx.restoreSelection();
    }

    const sel = window.getSelection();
    let node: Node | null = sel?.anchorNode ?? null;
    let currentLi: HTMLLIElement | null = null;
    while (node && node !== ctx.editorEl) {
      if (!currentLi && node instanceof HTMLLIElement) {
        currentLi = node;
      }
      if (node instanceof HTMLElement && node.tagName.toLowerCase() === listType) {
        const listEl = node;
        // If user is on a 2nd+ item in a decimal <ol> and picks alpha/roman, nest it as a sub-list so parent numbering continues
        if (
          listType === 'ol' &&
          alreadyInList &&
          currentLi &&
          currentLi.previousElementSibling instanceof HTMLLIElement &&
          (!listEl.style.listStyleType || listEl.style.listStyleType === 'decimal') &&
          (listStyleType === 'lower-alpha' || listStyleType === 'lower-roman')
        ) {
          const prevLi = currentLi.previousElementSibling;
          let subList = Array.from(prevLi.children).find(
            (c): c is HTMLOListElement => c instanceof HTMLOListElement
          );
          if (!subList) {
            subList = document.createElement('ol');
            subList.style.listStyleType = listStyleType;
            prevLi.appendChild(subList);
          } else {
            subList.style.listStyleType = listStyleType;
          }
          subList.appendChild(currentLi);
          const nextRange = document.createRange();
          nextRange.selectNodeContents(currentLi);
          nextRange.collapse(false);
          sel?.removeAllRanges();
          sel?.addRange(nextRange);
        } else {
          listEl.style.listStyleType = listStyleType;
          if (listType === 'ol' && !alreadyInList) {
            this.applyContinuedOlStart(ctx.editorEl, listStyleType);
          }
        }
        break;
      }
      node = node.parentNode;
    }

    this.syncFromSurface(false);
    this.syncSelectionState();
  }

  onFontSizeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const value = select.value;
    select.value = '';
    if (!value || this.isDisabled()) return;

    const ctx = this.createContext();
    if (!ctx) return;

    this.registry.execute('fontSize', ctx, value);
    this.syncFromSurface(false);
  }

  onColorChange(token: string, event: Event): void {
    const color = (event.target as HTMLInputElement).value;
    if (!color || this.isDisabled()) return;

    const ctx = this.createContext();
    if (!ctx) return;

    this.registry.execute(token, ctx, color);
    this.syncFromSurface(false);
  }

  applyLink(event: Event): void {
    event.preventDefault();
    const url = this.linkUrlInput.trim();
    this.linkPopoverOpen.set(false);
    if (!url) return;

    const ctx = this.createContext();
    if (!ctx) return;

    this.registry.execute('link', ctx, url);
    this.syncFromSurface(false);
    this.syncSelectionState();
  }

  closeLinkPopover(): void {
    this.linkPopoverOpen.set(false);
    this.editorSurface?.nativeElement.focus();
    this.selectionManager?.restore();
  }

  onSurfaceInput(): void {
    this.updateResizerBox();
    this.syncFromSurface(true);
  }

  onSurfaceClick(event: MouseEvent): void {
    if (this.isDisabled()) return;
    const target = event.target as HTMLElement | null;
    if (target instanceof HTMLImageElement) {
      this.selectedImgEl = target;
      if (target.naturalWidth > 0) {
        this.imageManager.registerOriginal(target, target.src, target.naturalWidth, target.naturalHeight);
      }
      this.updateResizerBox();
    } else {
      this.clearImageSelection();
    }

    const surface = this.editorSurface?.nativeElement;
    this.activeTableCell.set(surface ? this.tableManager.findParentCell(target, surface) : null);
  }

  insertTable(rows: number, cols: number): void {
    this.tablePickerOpen.set(false);
    const html = this.tableManager.buildTableHtml(rows, cols);
    this.selectionManager?.insertHtmlAtCaret(html);
    this.syncFromSurface(false);
  }

  tableAction(action: 'addRow' | 'delRow' | 'addCol' | 'delCol' | 'mergeRight' | 'mergeDown' | 'splitCell' | 'delTable'): void {
    const cell = this.activeTableCell();
    if (!cell) return;

    switch (action) {
      case 'addRow':
        this.tableManager.addRowAfter(cell);
        break;
      case 'delRow':
        this.tableManager.removeRow(cell);
        break;
      case 'addCol':
        this.tableManager.addColumnAfter(cell);
        break;
      case 'delCol':
        this.tableManager.removeColumn(cell);
        break;
      case 'mergeRight':
        this.tableManager.mergeRight(cell);
        break;
      case 'mergeDown':
        this.tableManager.mergeDown(cell);
        break;
      case 'splitCell':
        this.tableManager.splitCell(cell);
        break;
      case 'delTable':
        this.tableManager.deleteTable(cell);
        break;
    }

    const surface = this.editorSurface?.nativeElement;
    if (!surface || !surface.contains(cell)) {
      this.activeTableCell.set(null);
    }
    this.syncFromSurface(false);
  }

  // --- Find & Replace ---
  closeFindReplace(): void {
    this.findReplaceOpen.set(false);
    this.editorSurface?.nativeElement.focus();
  }

  updateFindCount(): void {
    const matches = this.collectTextMatches();
    this.findMatchCount.set(matches.length);
    this.findCursorIndex = 0;
  }

  findNext(event?: Event): void {
    event?.preventDefault();
    const matches = this.collectTextMatches();
    this.findMatchCount.set(matches.length);
    if (matches.length === 0) return;

    const idx = this.findCursorIndex % matches.length;
    const match = matches[idx];
    this.findCursorIndex = (idx + 1) % matches.length;

    const range = document.createRange();
    range.setStart(match.node, match.start);
    range.setEnd(match.node, match.end);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    this.selectionManager?.save();
  }

  replaceCurrent(): void {
    const matches = this.collectTextMatches();
    if (matches.length === 0) return;

    const idx = (this.findCursorIndex - 1 + matches.length) % matches.length;
    const match = matches[idx];
    const text = match.node.nodeValue || '';
    match.node.nodeValue = text.slice(0, match.start) + this.replaceQuery + text.slice(match.end);

    this.syncFromSurface(false);
    this.updateFindCount();
    this.findNext();
  }

  replaceAll(): void {
    const query = this.findQuery;
    if (!query) return;

    const matches = this.collectTextMatches();
    if (matches.length === 0) return;

    // Replace from end to start so earlier offsets remain valid
    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i];
      const text = m.node.nodeValue || '';
      m.node.nodeValue = text.slice(0, m.start) + this.replaceQuery + text.slice(m.end);
    }

    this.syncFromSurface(false);
    this.updateFindCount();
  }

  private collectTextMatches(): Array<{ node: Text; start: number; end: number }> {
    const surface = this.editorSurface?.nativeElement;
    const query = this.findQuery;
    if (!surface || !query) return [];

    const results: Array<{ node: Text; start: number; end: number }> = [];
    const needle = this.findMatchCase ? query : query.toLowerCase();
    const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);

    let current = walker.nextNode();
    while (current) {
      if (current instanceof Text && current.nodeValue) {
        const haystack = this.findMatchCase ? current.nodeValue : current.nodeValue.toLowerCase();
        let pos = 0;
        while (pos <= haystack.length - needle.length) {
          const found = haystack.indexOf(needle, pos);
          if (found === -1) break;
          results.push({ node: current, start: found, end: found + needle.length });
          pos = found + Math.max(1, needle.length);
        }
      }
      current = walker.nextNode();
    }
    return results;
  }

  async onImageFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    await this.insertImageBlob(file);
  }

  onDragOver(event: DragEvent): void {
    if (this.isDisabled()) return;
    if (event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
    }
  }

  async onDrop(event: DragEvent): Promise<void> {
    if (this.isDisabled()) return;
    const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;

    event.preventDefault();
    for (const file of files) {
      await this.insertImageBlob(file);
    }
  }

  onResizeStart(event: MouseEvent): void {
    if (!this.selectedImgEl || this.isDisabled()) return;
    event.preventDefault();
    event.stopPropagation();

    const img = this.selectedImgEl;
    const startX = event.clientX;
    const startRect = img.getBoundingClientRect();
    const startW = startRect.width || img.naturalWidth || 200;
    const startH = startRect.height || img.naturalHeight || 200;
    const aspect = startH / Math.max(1, startW);
    const minW = this.mergedOptions().image.minResizeWidth;
    const orig = this.imageManager.getOriginal(img);
    const origW = orig?.width || img.naturalWidth || startW;

    let latestW = Math.round(startW);
    let latestH = Math.round(startH);

    const onMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      latestW = Math.max(minW, Math.round(startW + deltaX));
      latestH = Math.max(Math.round(minW * aspect), Math.round(latestW * aspect));
      img.style.width = `${latestW}px`;
      img.style.height = `${latestH}px`;
      img.setAttribute('width', String(latestW));
      img.setAttribute('height', String(latestH));
      this.updateResizerBox(origW);
    };

    const onUp = async () => {
      this.removeResizeListeners?.();
      this.removeResizeListeners = null;

      const quality = this.mergedOptions().image.quality;
      const result = await this.imageManager.compressToSize(img, latestW, latestH, quality);
      if (result.compressed) {
        img.src = result.dataUrl;
      }
      img.style.width = `${result.width}px`;
      img.style.height = 'auto';
      img.setAttribute('width', String(result.width));
      img.setAttribute('height', String(result.height));

      this.updateResizerBox(origW);
      this.syncFromSurface(false);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    this.removeResizeListeners = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }

  onEditorResizeStart(event: MouseEvent): void {
    const workplace = this.workplaceRef?.nativeElement;
    if (!workplace || !this.mergedOptions().allowResizeY || this.isFullscreen()) return;

    event.preventDefault();
    const startY = event.clientY;
    const startHeight = workplace.getBoundingClientRect().height;
    const minH = this.mergedOptions().minHeight;
    const maxH = this.mergedOptions().maxHeight;

    const onMove = (moveEvent: MouseEvent) => {
      let nextH = Math.round(startHeight + (moveEvent.clientY - startY));
      nextH = Math.max(minH, nextH);
      if (maxH) {
        nextH = Math.min(maxH, nextH);
      }
      this.editorHeight.set(nextH);
      this.updateResizerBox();
    };

    const onUp = () => {
      this.removeEditorResizeListeners?.();
      this.removeEditorResizeListeners = null;
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    this.removeEditorResizeListeners = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }

  updateResizerBox(overrideOrigW?: number): void {
    const img = this.selectedImgEl;
    const workplace = this.workplaceRef?.nativeElement;
    if (!img || !workplace || !this.editorSurface?.nativeElement.contains(img) || this.isSourceMode()) {
      this.resizerBox.set(null);
      return;
    }

    const wpRect = workplace.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    const origW = overrideOrigW ?? this.imageManager.getOriginal(img)?.width ?? (img.naturalWidth || imgRect.width);
    const percent = Math.max(1, Math.round((imgRect.width / Math.max(1, origW)) * 100));

    this.resizerBox.set({
      left: Math.round(imgRect.left - wpRect.left + workplace.scrollLeft),
      top: Math.round(imgRect.top - wpRect.top + workplace.scrollTop),
      width: Math.round(imgRect.width),
      height: Math.round(imgRect.height),
      percent,
    });
  }

  private clearImageSelection(): void {
    this.selectedImgEl = null;
    this.resizerBox.set(null);
  }

  private async insertImageBlob(file: Blob): Promise<void> {
    const imgOpt = this.mergedOptions().image;
    const { dataUrl, width, height } = await this.imageManager.readFileAsImage(file, {
      maxWidth: imgOpt.maxWidth,
      quality: imgOpt.quality,
    });

    const el = this.editorSurface?.nativeElement;
    if (!el) return;

    this.selectionManager?.insertHtmlAtCaret(
      `<img src="${dataUrl}" width="${width}" height="${height}" style="width: ${width}px; height: auto;" alt="image" />`
    );

    const imgs = el.querySelectorAll('img');
    const inserted = imgs[imgs.length - 1];
    if (inserted) {
      this.imageManager.registerOriginal(inserted, dataUrl, width, height);
    }

    this.syncFromSurface(false);
  }

  onSourceInput(event: Event): void {
    const raw = (event.target as HTMLTextAreaElement).value;
    this.sourceValue.set(raw);
    const clean = sanitizeSawitHtml(raw);
    this.currentHtml = clean;
    if (this.editorSurface?.nativeElement) {
      this.editorSurface.nativeElement.innerHTML = clean;
    }
    this.emitChange(clean);
  }

  async onPaste(event: ClipboardEvent): Promise<void> {
    const clipboard = event.clipboardData;
    if (!clipboard) return;

    // Intercept pasted image files (e.g. screenshots)
    const imageItem = Array.from(clipboard.items).find((item) => item.type.startsWith('image/'));
    if (imageItem) {
      const file = imageItem.getAsFile();
      if (file) {
        event.preventDefault();
        await this.insertImageBlob(file);
        return;
      }
    }

    if (!this.mergedOptions().sanitizePaste) return;

    event.preventDefault();
    const html = clipboard.getData('text/html');
    const text = clipboard.getData('text/plain');

    const safeContent = html ? sanitizeSawitHtml(html) : escapeHtml(text).replace(/\n/g, '<br>');
    this.selectionManager?.insertHtmlAtCaret(safeContent);
    this.syncFromSurface(false);
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Tab') {
      if (this.handleListTab(event.shiftKey)) {
        event.preventDefault();
        return;
      }
    }

    if (event.key === ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (this.tryAutoListOnSpace()) {
        event.preventDefault();
        return;
      }
    }

    const mod = event.ctrlKey || event.metaKey;
    if (!mod) return;

    const key = event.key.toLowerCase();
    if (key === 'f') {
      event.preventDefault();
      this.findReplaceOpen.set(true);
      this.updateFindCount();
    } else if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      this.performUndo();
    } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
      event.preventDefault();
      this.performRedo();
    }
  }

  private tryAutoListOnSpace(): boolean {
    const surface = this.editorSurface?.nativeElement;
    const sel = window.getSelection();
    if (!surface || !sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;

    const range = sel.getRangeAt(0);
    if (!surface.contains(range.startContainer)) return false;

    // Do not trigger if already inside a list item
    let cur: Node | null = range.startContainer;
    let blockEl: HTMLElement | null = null;
    while (cur && cur !== surface) {
      if (cur instanceof HTMLLIElement) return false;
      if (!blockEl && cur instanceof HTMLElement && /^(P|DIV|H[1-6])$/.test(cur.tagName)) {
        blockEl = cur;
      }
      cur = cur.parentNode;
    }

    // Extract text before caret within the block (or text node)
    const preRange = document.createRange();
    preRange.selectNodeContents(blockEl ?? range.startContainer);
    preRange.setEnd(range.startContainer, range.startOffset);
    const prefix = preRange.toString().replace(/\u00A0/g, ' ');

    let tag: 'ul' | 'ol' | null = null;
    let listStyleType = '';
    let startNum = 1;

    if (/^[-*•]$/.test(prefix)) {
      tag = 'ul';
    } else {
      const numMatch = prefix.match(/^(\d+)[.)]$/);
      if (numMatch) {
        tag = 'ol';
        startNum = Math.max(1, parseInt(numMatch[1], 10));
      } else if (/^[ivx]+[.)]$/.test(prefix) && prefix.startsWith('i')) {
        tag = 'ol';
        listStyleType = 'lower-roman';
      } else if (/^[IVX]+[.)]$/.test(prefix) && prefix.startsWith('I')) {
        tag = 'ol';
        listStyleType = 'upper-roman';
      } else if (/^[a-z][.)]$/.test(prefix)) {
        tag = 'ol';
        listStyleType = 'lower-alpha';
        startNum = prefix.charCodeAt(0) - 96;
      } else if (/^[A-Z][.)]$/.test(prefix)) {
        tag = 'ol';
        listStyleType = 'upper-alpha';
        startNum = prefix.charCodeAt(0) - 64;
      }
    }

    if (!tag) return false;

    // Remove the prefix text before caret
    preRange.deleteContents();

    const listEl = document.createElement(tag);
    if (tag === 'ol' && startNum > 1) {
      listEl.setAttribute('start', String(startNum));
      listEl.setAttribute('data-sawit-manual-start', '1');
    }
    if (listStyleType) {
      listEl.style.listStyleType = listStyleType;
    }

    const li = document.createElement('li');
    if (blockEl) {
      while (blockEl.firstChild) {
        li.appendChild(blockEl.firstChild);
      }
      if (!li.textContent && li.children.length === 0) {
        li.innerHTML = '<br>';
      }
      listEl.appendChild(li);
      blockEl.replaceWith(listEl);
    } else {
      li.innerHTML = '<br>';
      listEl.appendChild(li);
      const targetNode = range.startContainer;
      if (targetNode.parentNode === surface) {
        surface.replaceChild(listEl, targetNode);
      } else {
        surface.appendChild(listEl);
      }
    }

    const nextRange = document.createRange();
    nextRange.setStart(li, 0);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);

    this.syncFromSurface(false);
    this.syncSelectionState();
    return true;
  }

  private handleListTab(shiftKey: boolean): boolean {
    const surface = this.editorSurface?.nativeElement;
    const sel = window.getSelection();
    if (!surface || !sel || sel.rangeCount === 0) return false;

    let node: Node | null = sel.anchorNode;
    let li: HTMLLIElement | null = null;
    while (node && node !== surface) {
      if (node instanceof HTMLLIElement) {
        li = node;
        break;
      }
      node = node.parentNode;
    }
    if (!li) return false;

    const currentList = li.parentElement;
    if (!(currentList instanceof HTMLUListElement || currentList instanceof HTMLOListElement)) {
      return false;
    }

    if (!shiftKey) {
      // Indent into nested sub-list inside previous <li> so parent numbering continues
      const prevLi = li.previousElementSibling;
      if (!(prevLi instanceof HTMLLIElement)) return true;

      const listTag = currentList.tagName.toLowerCase() as 'ul' | 'ol';
      let subList = Array.from(prevLi.children).find(
        (c): c is HTMLUListElement | HTMLOListElement =>
          c instanceof HTMLUListElement || c instanceof HTMLOListElement
      );

      if (!subList) {
        subList = document.createElement(listTag);
        if (listTag === 'ol') {
          const parentStyle = currentList.style.listStyleType;
          subList.style.listStyleType =
            parentStyle === 'lower-alpha' ? 'lower-roman' : 'lower-alpha';
        }
        prevLi.appendChild(subList);
      }

      subList.appendChild(li);
    } else {
      // Outdent back to outer list (if nested) so parent numbering continues seamlessly
      const outerLi = currentList.parentElement;
      const outerList = outerLi?.parentElement;
      if (
        outerLi instanceof HTMLLIElement &&
        (outerList instanceof HTMLUListElement || outerList instanceof HTMLOListElement)
      ) {
        outerList.insertBefore(li, outerLi.nextSibling);
        if (currentList.children.length === 0) {
          currentList.remove();
        }
      } else {
        document.execCommand('outdent');
      }
    }

    const nextRange = document.createRange();
    nextRange.selectNodeContents(li);
    nextRange.collapse(false);
    sel.removeAllRanges();
    sel.addRange(nextRange);

    this.syncFromSurface(false);
    this.syncSelectionState();
    return true;
  }

  private applyContinuedOlStart(surface: HTMLElement, targetStyle = ''): void {
    const sel = window.getSelection();
    let node: Node | null = sel?.anchorNode ?? null;
    let currentOl: HTMLOListElement | null = null;
    while (node && node !== surface) {
      if (node instanceof HTMLOListElement) {
        currentOl = node;
        break;
      }
      node = node.parentNode;
    }
    if (!currentOl) return;
    // Do not overwrite an existing list's start attribute if execCommand merged into it
    if (currentOl.hasAttribute('start') || currentOl.children.length > 1) return;

    const currentStyle = targetStyle || currentOl.style.listStyleType || '';
    const allTopOls = (Array.from(surface.querySelectorAll('ol')) as HTMLOListElement[]).filter(
      (ol) => !ol.parentElement?.closest('ol, ul')
    );
    const idx = allTopOls.indexOf(currentOl);
    if (idx <= 0) return;

    for (let i = idx - 1; i >= 0; i--) {
      const prevOl = allTopOls[i];
      const prevStyle = prevOl.style.listStyleType || '';
      if (prevStyle === currentStyle) {
        const prevStart = parseInt(prevOl.getAttribute('start') || '1', 10) || 1;
        const directItems = Array.from(prevOl.children).filter((c) => c.tagName === 'LI').length;
        const nextStart = prevStart + directItems;
        if (nextStart > 1) {
          currentOl.setAttribute('start', String(nextStart));
        }
        return;
      }
    }
  }

  private reconcileOlContinuation(surface: HTMLElement): void {
    const allTopOls = (Array.from(surface.querySelectorAll('ol')) as HTMLOListElement[]).filter(
      (ol) => !ol.parentElement?.closest('ol, ul')
    );
    if (allTopOls.length < 2) return;

    const lastNextByStyle = new Map<string, number>();
    for (const ol of allTopOls) {
      const style = ol.style.listStyleType || '';
      const isManual = ol.hasAttribute('data-sawit-manual-start');
      const expectedNext = lastNextByStyle.get(style);

      if (!isManual && expectedNext !== undefined && expectedNext > 1) {
        if (ol.getAttribute('start') !== String(expectedNext)) {
          ol.setAttribute('start', String(expectedNext));
        }
      }

      const start = parseInt(ol.getAttribute('start') || '1', 10) || 1;
      const directItems = Array.from(ol.children).filter((c) => c.tagName === 'LI').length;
      lastNextByStyle.set(style, start + directItems);
    }
  }

  onEditorBlur(): void {
    this.onTouched();
  }

  syncSelectionState(): void {
    if (!this.selectionManager) return;
    this.selectionManager.save();
    this.selectionState.set(this.selectionManager.getState());
  }

  // --- UI Helpers ---
  getIconHtml(token: string): SafeHtml | null {
    const custom = this.customButtonsMap.get(token);
    const svg = custom?.iconSvg ?? SAWIT_EDITOR_ICONS[token];
    if (!svg) return null;

    let cached = this.iconCache.get(token);
    if (!cached) {
      cached = this.domSanitizer.bypassSecurityTrustHtml(svg);
      this.iconCache.set(token, cached);
    }
    return cached;
  }

  getTextLabel(token: string): string {
    return this.customButtonsMap.get(token)?.text ?? SAWIT_TEXT_LABELS[token] ?? token.toUpperCase();
  }

  getTooltip(token: string): string {
    return this.customButtonsMap.get(token)?.tooltip ?? this.registry.get(token)?.tooltip ?? token;
  }

  isButtonActive(token: string): boolean {
    if (token === 'source') return this.isSourceMode();
    if (token === 'fullscreen') return this.isFullscreen();

    const custom = this.customButtonsMap.get(token);
    if (custom?.isActive) {
      const ctx = this.createContext();
      return ctx ? custom.isActive(ctx) : false;
    }

    const s = this.selectionState();
    switch (token) {
      case 'bold':
        return s.bold;
      case 'italic':
        return s.italic;
      case 'underline':
        return s.underline;
      case 'strike':
        return s.strike;
      case 'ul':
        return s.ul;
      case 'ol':
        return s.ol;
      case 'blockquote':
        return s.blockquote;
      case 'link':
        return s.link;
      case 'p':
      case 'h1':
      case 'h2':
      case 'h3':
        return s.blockTag === token;
      case 'alignLeft':
        return s.align === 'left';
      case 'alignCenter':
        return s.align === 'center';
      case 'alignRight':
        return s.align === 'right';
      case 'alignJustify':
        return s.align === 'justify';
      default:
        return false;
    }
  }

  isButtonDisabled(token: string): boolean {
    if (this.isDisabled()) return true;
    if (this.isSourceMode() && token !== 'source' && token !== 'fullscreen') return true;
    if (token === 'undo') return !this.canUndo();
    if (token === 'redo') return !this.canRedo();
    return false;
  }

  // --- Internal Helpers ---
  private toggleSourceMode(): void {
    const next = !this.isSourceMode();
    if (next) {
      this.sourceValue.set(this.currentHtml);
    } else if (this.editorSurface?.nativeElement) {
      this.editorSurface.nativeElement.innerHTML = this.currentHtml;
      this.history.record(this.currentHtml);
    }
    this.isSourceMode.set(next);
  }

  private performUndo(): void {
    const prev = this.history.undo();
    if (prev === null) return;
    this.applyHistorySnapshot(prev);
  }

  private performRedo(): void {
    const next = this.history.redo();
    if (next === null) return;
    this.applyHistorySnapshot(next);
  }

  private applyHistorySnapshot(html: string): void {
    this.currentHtml = html;
    this.sourceValue.set(html);
    if (this.editorSurface?.nativeElement) {
      this.editorSurface.nativeElement.innerHTML = html;
    }
    this.emitChange(html);
  }

  private syncFromSurface(debouncedHistory: boolean): void {
    const el = this.editorSurface?.nativeElement;
    if (!el) return;

    this.reconcileOlContinuation(el);

    const raw = el.innerHTML
      .replace(/\sdata-sawit-img-id="[^"]*"/g, '')
      .replace(/\sdata-sawit-manual-start="[^"]*"/g, '');
    const normalized = raw === '<br>' ? '' : raw;
    this.currentHtml = normalized;
    this.sourceValue.set(normalized);

    if (debouncedHistory) {
      if (this.historyTimer) clearTimeout(this.historyTimer);
      this.historyTimer = setTimeout(() => {
        this.history.record(this.currentHtml);
        this.updateStatsAndHistoryFlags();
      }, 300);
    } else {
      this.history.record(normalized);
    }

    this.emitChange(normalized);
  }

  private emitChange(html: string): void {
    this.updateStatsAndHistoryFlags();
    this.onChange(html);
    this.htmlChange.emit(html);
  }

  private updateStatsAndHistoryFlags(): void {
    const text = (this.editorSurface?.nativeElement.innerText || '').trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = text.length;
    this.stats.set({ words, chars });
    this.canUndo.set(this.history.canUndo());
    this.canRedo.set(this.history.canRedo());
  }

  private createContext(): SawitCommandContext | null {
    const el = this.editorSurface?.nativeElement;
    if (!el) return null;

    return {
      editorEl: el,
      getHtml: () => this.currentHtml,
      setHtml: (html: string, record = true) => this.setHtml(html, record),
      insertHtml: (html: string) => {
        this.selectionManager?.insertHtmlAtCaret(html);
        this.syncFromSurface(false);
      },
      focus: () => el.focus(),
      saveSelection: () => this.selectionManager?.save(),
      restoreSelection: () => this.selectionManager?.restore(),
      recordHistory: () => {
        this.history.record(el.innerHTML);
        this.updateStatsAndHistoryFlags();
      },
    };
  }

  private registerPluginsAndCustomButtons(): void {
    this.customButtonsMap.clear();
    this.iconCache.clear();

    const opt = this._options();
    for (const btn of opt.customButtons ?? []) {
      this.customButtonsMap.set(btn.id, btn);
      this.registry.registerCustomButton(btn);
    }
    for (const plugin of opt.plugins ?? []) {
      for (const btn of plugin.buttons ?? []) {
        this.customButtonsMap.set(btn.id, btn);
        this.registry.registerCustomButton(btn);
      }
    }
  }

  private initPlugins(): void {
    const ctx = this.createContext();
    if (!ctx) return;
    for (const plugin of this._options().plugins ?? []) {
      plugin.onInit?.(ctx);
    }
  }
}
