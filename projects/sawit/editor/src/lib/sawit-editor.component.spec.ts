import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SawitHistoryManager } from './history.manager';
import { SawitImageManager } from './image.manager';
import { sanitizeSawitHtml } from './sanitizer.util';
import { SawitEditorComponent } from './sawit-editor.component';
import { SawitTableManager } from './table.manager';

describe('SawitEditorComponent', () => {
  let component: SawitEditorComponent;
  let fixture: ComponentFixture<SawitEditorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SawitEditorComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SawitEditorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should sanitize script tags on writeValue', () => {
    component.writeValue('<p>Hello</p><script>alert(1)</script>');
    expect(component.getHtml()).toBe('<p>Hello</p>');
  });

  it('should register custom buttons from options', () => {
    let clicked = false;
    component.options = {
      customButtons: [
        {
          id: 'insertStamp',
          label: 'Stamp',
          text: 'STAMP',
          exec: (ctx) => {
            clicked = true;
            ctx.insertHtml('<strong>[APPROVED]</strong>');
          },
        },
      ],
    };
    fixture.detectChanges();

    expect(component.toolbarItems()).toContain('insertStamp');
    component.onToolbarClick('insertStamp');
    expect(clicked).toBeTrue();
    expect(component.getHtml()).toContain('<strong>[APPROVED]</strong>');
  });
});

describe('SawitHistoryManager', () => {
  it('should track undo and redo and drop redo branch on new edit', () => {
    const history = new SawitHistoryManager();
    history.reset('<p>v0</p>');
    history.record('<p>v1</p>');
    history.record('<p>v2</p>');

    expect(history.canUndo()).toBeTrue();
    expect(history.undo()).toBe('<p>v1</p>');
    expect(history.canRedo()).toBeTrue();

    history.record('<p>v3</p>');
    expect(history.canRedo()).toBeFalse();
    expect(history.undo()).toBe('<p>v1</p>');
  });
});

describe('sanitizeSawitHtml', () => {
  it('should strip MS Word artifacts and dangerous attributes', () => {
    const dirty =
      '<!--[if gte mso 9]><xml>test</xml><![endif]--><p class="MsoNormal">Clean<o:p></o:p></p><img src="x" onerror="alert(1)">';
    const clean = sanitizeSawitHtml(dirty);
    expect(clean).toContain('<p>Clean</p>');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('MsoNormal');
    expect(clean).not.toContain('mso');
  });
});

describe('SawitImageManager', () => {
  it('should compress and report scalePercent when shrinking an image', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 400, 400);
    grad.addColorStop(0, '#10b981');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 400, 400);
    const largeDataUrl = canvas.toDataURL('image/png');

    const img = document.createElement('img');
    img.src = largeDataUrl;
    const manager = new SawitImageManager();
    manager.registerOriginal(img, largeDataUrl, 400, 400);

    const result = await manager.compressToSize(img, 200, 200, 0.8);
    expect(result.compressed).toBeTrue();
    expect(result.scalePercent).toBe(50);
    expect(result.width).toBe(200);
    expect(result.height).toBe(200);
    expect(result.dataUrl.length).toBeLessThan(largeDataUrl.length);
  });
});

describe('SawitTableManager', () => {
  it('should build table html and add/remove rows and columns', () => {
    const manager = new SawitTableManager();
    const container = document.createElement('div');
    container.innerHTML = manager.buildTableHtml(2, 2);

    const table = container.querySelector('table')!;
    expect(table.querySelectorAll('tr').length).toBe(2);

    const td = table.querySelector('td')!;
    manager.addRowAfter(td);
    expect(table.querySelectorAll('tr').length).toBe(3);

    manager.addColumnAfter(td);
    expect(table.querySelector('tr')!.cells.length).toBe(3);

    manager.removeColumn(td);
    expect(table.querySelector('tr')!.cells.length).toBe(2);

    // Merge right & split
    const firstTd = table.querySelector('td')!;
    expect(manager.mergeRight(firstTd)).toBeTrue();
    expect(firstTd.colSpan).toBe(2);
    expect(manager.splitCell(firstTd)).toBeTrue();
    expect(firstTd.colSpan).toBe(1);
    expect(table.querySelectorAll('tbody td').length).toBe(2);
  });
});
