# Changelog

All notable changes to **sawitNg** (`sawit`) will be documented in this file.

## [0.1.0] - 2026-12-02

### Added
- **Workspace & Library Foundation**:
  - Angular 19 workspace (`sawitNg`) with `ng-packagr` library `sawit` and secondary entry point `sawit/editor`.
  - Root theming configuration via `provideSawit()` and `SAWIT_CONFIG` (`sawit`).
  - Playground demo app (`src/app/app.component.ts`) with Light/Dark mode toggle and live HTML output preview.
- **Core Editor (`sawit/editor`)**:
  - Standalone `<sawit-editor>` component with `ControlValueAccessor` (`ngModel` / Reactive Forms) and `ChangeDetectionStrategy.OnPush`.
  - `SawitSelectionManager` for caret/range save & restore and active format detection.
  - `SawitHistoryManager` for Undo/Redo stack (`Ctrl+Z`, `Ctrl+Y`, `Ctrl+Shift+Z`).
  - `SawitCommandRegistry` with extensible `customButtons` and `plugins` API.
  - `sanitizeSawitHtml` powered by `DOMPurify` with MS Word (`mso-*`, `<o:p>`) artifact cleanup.
- **Formatting & Blocks**:
  - Combined `Heading` dropdown (`Paragraph`, `H1`–`H4`, `Quote`), `Code Block`, `Font Size` (`8`–`72 pt` MS Word scale), `Text Color`, `Highlight Color`, `Subscript`, `Superscript`, `Indent`/`Outdent`, `Align`, `HR`, `Inline Link Popover`, `Source Mode`, `Fullscreen`, and vertical editor height resizer (`allowResizeY`).
- **Smart Lists**:
  - Split dropdowns for Bullet List (`disc`, `circle`, `square`) and Numbered List (`decimal`, `lower-alpha`, `upper-alpha`, `lower-roman`, `upper-roman`).
  - Markdown/Word auto-detection on Space (`- `, `* `, `1. `, `5. `, `a. `, `i. `).
  - `Tab` / `Shift+Tab` sub-list nesting and automatic `reconcileOlContinuation` so numbering continues across separated lists and updates when items are deleted.
- **Images & Tables**:
  - `SawitImageManager` supporting toolbar upload, clipboard screenshot paste, drag-and-drop, and corner drag-resize with HTML5 `<canvas>` auto-compression based on resize percentage.
  - `SawitTableManager` supporting interactive `6×6` grid picker and contextual Table Bar (`+ Row`, `- Row`, `+ Col`, `- Col`, `Merge →`, `Merge ↓`, `Split`, `Delete Table`).
- **Testing**:
  - Unit tests (`projects/sawit/editor/src/lib/sawit-editor.component.spec.ts`) and 7 Playwright foreground E2E tests (`e2e/sawit-editor.spec.ts`).
