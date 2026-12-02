import { CommonModule } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SawitEditorComponent, SawitEditorOptions } from 'sawit/editor';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, SawitEditorComponent],
  template: `
    <main style="max-width: 960px; margin: 2rem auto; padding: 0 1rem; font-family: system-ui, sans-serif;">
      <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
        <div>
          <h1 style="margin: 0; font-size: 1.5rem;">sawitNg — Sawit UI Library</h1>
          <p style="margin: 0.25rem 0 0; color: #64748b; font-size: 0.9rem;">
            Custom Rich Text Editor (pure TypeScript + Angular 19, terinspirasi arsitektur Jodit)
          </p>
        </div>
        <button
          type="button"
          (click)="darkMode.set(!darkMode())"
          style="padding: 0.5rem 0.875rem; border-radius: 0.375rem; border: 1px solid #cbd5e1; cursor: pointer;"
        >
          {{ darkMode() ? 'Light Mode' : 'Dark Mode' }}
        </button>
      </header>

      <sawit-editor
        [(ngModel)]="content"
        [dark]="darkMode()"
        [options]="editorOptions"
      ></sawit-editor>

      <section style="margin-top: 1.5rem;">
        <h2 style="font-size: 1rem; margin-bottom: 0.5rem;">Live HTML Output</h2>
        <pre style="padding: 1rem; background: #0f172a; color: #e2e8f0; border-radius: 0.5rem; overflow-x: auto; font-size: 0.85rem;">{{ content }}</pre>
      </section>
    </main>
  `,
})
export class AppComponent {
  readonly darkMode = signal(false);
  content = '<h2>Halo Sawit!</h2><p>Ini editor <strong>sawit-editor</strong> versi mandiri tanpa dependency Jodit.</p>';

  editorOptions: SawitEditorOptions = {
    placeholder: 'Tulis dokumen audit di sini...',
    minHeight: 260,
    customButtons: [
      {
        id: 'insertDate',
        label: 'Tanggal',
        text: '+ Tgl',
        tooltip: 'Sisipkan tanggal hari ini',
        exec: (ctx) => {
          const today = new Date().toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          });
          ctx.insertHtml(`<span>${today}</span>`);
        },
      },
    ],
  };
}
