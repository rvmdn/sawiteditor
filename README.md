# sawitNg (`sawit`)

**sawitNg** adalah Angular 19 UI Component Library & Playground workspace yang dimulai dari komponen Rich Text Editor mandiri (**`sawit/editor`**) tanpa dependency editor pihak ketiga (pure TypeScript + Angular + DOMPurify, terinspirasi arsitektur modular Jodit).

---

## Struktur Workspace

```text
sawitNg/
├── projects/sawit/              # Source library yang di-build & dipaketkan (ng-packagr)
│   ├── src/                     # Root entry point (`sawit`: provideSawit, theme tokens)
│   └── editor/                  # Secondary entry point (`sawit/editor`: SawitEditorComponent)
├── src/                         # Playground / demo app lokal (http://localhost:4200)
├── e2e/                         # Playwright E2E tests (foreground Chrome)
└── dist/sawit/                  # Output package library siap install/publish
```

---

## Fitur `sawit/editor`

* **Formatting Teks**: Bold, Italic, Underline, Strikethrough, Subscript, Superscript, Clear Formatting.
* **Struktur & Gaya**: Dropdown Heading (`Paragraph`, `H1`–`H4`, `Quote`), Code Block (`<pre>`), Font Size standar MS Word (`8`–`72 pt`), Text Color, Highlight Color, Indent/Outdent, Align (Left/Center/Right/Justify), Horizontal Rule.
* **Smart Lists**:
  * Split button + dropdown style untuk Bullet List (`disc`, `circle`, `square`) dan Numbered List (`decimal`, `lower-alpha`, `upper-alpha`, `lower-roman`, `upper-roman`).
  * Auto-detect saat mengetik `- `, `* `, `1. `, `5. `, `a. `, `i. ` + Spasi.
  * `Tab` / `Shift+Tab` untuk sub-list bersarang tanpa memutus penomoran induk.
  * Rekonsiliasi nomor otomatis saat item list dihapus atau dipisahkan paragraf.
* **Image Upload, Paste & Canvas Auto-Compression**:
  * Upload via toolbar, drag-and-drop file gambar, atau paste screenshot dari clipboard.
  * Drag-resize di pojok gambar dengan badge ukuran & persentase real-time (`W×Hpx (XX%)`).
  * Otomatis me-resample & mengompresi gambar via HTML5 `<canvas>` saat diperkecil, dengan cache sumber asli di memori untuk mencegah *double compression*.
* **Table**:
  * Grid picker interaktif (`6×6`).
  * Contextual Table Bar (`+ Row`, `- Row`, `+ Col`, `- Col`, `Merge →`, `Merge ↓`, `Split`, `Delete Table`).
* **Produktivitas & Keamanan**:
  * Undo / Redo stack (`Ctrl+Z`, `Ctrl+Y` / `Ctrl+Shift+Z`).
  * Find & Replace (`Ctrl+F` atau tombol toolbar) dengan opsi Match Case (`Aa`).
  * Inline Link Popover & Unlink.
  * HTML Source Code mode, Fullscreen mode, Word/Char counter, dan grip resize tinggi editor (`allowResizeY`).
  * Paste Sanitizer berbasis `DOMPurify` (membersihkan tag MS Word `mso-*` & mencegah XSS).
  * Light & Dark Mode (`[dark]` input atau `.dark` / `.app-dark` CSS class).
* **Integrasi Angular**:
  * Standalone Component (`<sawit-editor>`), `ChangeDetectionStrategy.OnPush`, `ControlValueAccessor` (`[(ngModel)]` & `formControlName`), serta dukungan `customButtons` dan `plugins`.

---

## Cara Menggunakan di Aplikasi Angular Lain

1. Build package library:
   ```powershell
   npx ng build sawit
   ```
2. Bungkus menjadi tarball (atau publish ke npm registry):
   ```powershell
   cd dist/sawit
   npm pack
   ```
3. Install `sawit-0.0.1.tgz` di proyek Angular target, lalu import:
   ```ts
   import { Component } from '@angular/core';
   import { FormsModule } from '@angular/forms';
   import { SawitEditorComponent, SawitEditorOptions } from 'sawit/editor';

   @Component({
     selector: 'app-example',
     standalone: true,
     imports: [FormsModule, SawitEditorComponent],
     template: `<sawit-editor [(ngModel)]="content" [options]="options" [dark]="false"></sawit-editor>`,
   })
   export class ExampleComponent {
     content = '<p>Halo Sawit!</p>';
     options: SawitEditorOptions = {
       placeholder: 'Tulis di sini...',
       minHeight: 240,
       allowResizeY: true,
       customButtons: [
         {
           id: 'insertStamp',
           label: 'Stamp',
           text: '+ Stamp',
           exec: (ctx) => ctx.insertHtml('<strong>[APPROVED]</strong>'),
         },
       ],
     };
   }
   ```

---

## Development, Build & Testing

```powershell
# Install dependencies
npm install

# Jalankan playground demo (http://localhost:4200, langsung membaca source projects/sawit)
npm start

# Build library ke dist/sawit
npx ng build sawit

# Unit test (Jasmine + Karma)
npx ng test sawit

# E2E test di Chrome foreground (otomatis menjalankan dev server)
npm run e2e
```
