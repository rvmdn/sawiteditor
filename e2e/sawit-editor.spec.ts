import { expect, test } from '@playwright/test';

test.describe('sawit-editor E2E', () => {
  test('mengetik, format teks, custom button, dark mode, dan source mode', async ({ page }) => {
    await page.goto('/');

    const surface = page.locator('.sawit-wysiwyg');
    const output = page.locator('pre');

    // 1. Pastikan editor tampil dengan konten awal
    await expect(surface).toBeVisible();
    await expect(surface).toContainText('Halo Sawit!');

    // 2. Ketik paragraf baru & format Bold + Italic
    await surface.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Temuan Audit Sawit');

    // Blok kata "Sawit" (5 karakter terakhir) lalu klik Bold & Italic
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Shift+ArrowLeft');
    }
    await page.locator('button[title*="Bold"]').click();
    await page.locator('button[title*="Italic"]').click();

    await expect(output).toContainText('Temuan Audit');
    await expect(surface.locator('b, strong').last()).toContainText('Sawit');

    // 3. Klik custom button "+ Tgl"
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' - ');
    await page.locator('button[title="Sisipkan tanggal hari ini"]').click();
    await expect(output).toContainText('2026');

    // 4. Toggle Dark Mode
    await page.getByRole('button', { name: 'Dark Mode' }).click();
    await expect(page.locator('.sawit-editor')).toHaveClass(/sawit-editor--dark/);
    await page.getByRole('button', { name: 'Light Mode' }).click();
    await expect(page.locator('.sawit-editor')).not.toHaveClass(/sawit-editor--dark/);

    // 5. Toggle Source Mode lalu kembali ke WYSIWYG
    await page.locator('button[title="source"]').click();
    const sourceArea = page.locator('textarea.sawit-source');
    await expect(sourceArea).toBeVisible();
    await expect(sourceArea).toHaveValue(/Temuan Audit/);
    await page.locator('button[title="source"]').click();
    await expect(surface).toBeVisible();
  });

  test('upload gambar dan drag-resize mengompresi ukuran dataUrl', async ({ page }) => {
    await page.goto('/');

    const surface = page.locator('.sawit-wysiwyg');
    await expect(surface).toBeVisible();

    // Buat PNG 400x400 dengan gradient di browser sebagai file upload
    const pngBase64 = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 400;
      c.height = 400;
      const ctx = c.getContext('2d')!;
      const g = ctx.createLinearGradient(0, 0, 400, 400);
      g.addColorStop(0, '#10b981');
      g.addColorStop(0.5, '#3b82f6');
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 400, 400);
      return c.toDataURL('image/png').split(',')[1];
    });

    const fileInput = page.locator('sawit-editor input[type="file"]');
    await fileInput.setInputFiles({
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: Buffer.from(pngBase64, 'base64'),
    });

    const insertedImg = surface.locator('img').last();
    await expect(insertedImg).toBeVisible();

    const initialSrcLen = await insertedImg.evaluate((el: HTMLImageElement) => el.src.length);

    // Klik gambar untuk memunculkan handle resize, lalu drag ke kiri (-200px => ~50%)
    await insertedImg.click();
    const handle = page.locator('.sawit-img-resizer__handle');
    await expect(handle).toBeVisible();

    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 200, box.y - 200, { steps: 10 });
    await page.mouse.up();

    // Tunggu kompresi canvas selesai & cek badge persentase + ukuran src mengecil
    await expect(page.locator('.sawit-img-resizer__badge')).toContainText('%');
    await expect
      .poll(async () => insertedImg.evaluate((el: HTMLImageElement) => el.src.length))
      .toBeLessThan(initialSrcLen);
  });

  test('insert table lewat grid picker dan tambah baris/kolom', async ({ page }) => {
    await page.goto('/');

    const surface = page.locator('.sawit-wysiwyg');
    await surface.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');

    // Buka Table Grid Picker dan pilih 3x3
    await page.locator('button[title="table"]').click();
    const cell3x3 = page.locator('button[aria-label="Insert 3x3 table"]');
    await cell3x3.hover();
    await cell3x3.click();

    const table = surface.locator('table').last();
    await expect(table).toBeVisible();
    await expect(table).toHaveCSS('border-collapse', 'collapse');
    await expect(table.locator('td').first()).not.toHaveCSS('border-top-width', '0px');
    await expect(table.locator('tr')).toHaveCount(3);

    // Klik cell lalu pakai contextual Table Bar (+ Row & + Col)
    await table.locator('td').first().click();
    await expect(page.locator('.sawit-table-bar')).toBeVisible();

    await page.getByRole('button', { name: '+ Row' }).click();
    await expect(table.locator('tr')).toHaveCount(4);

    await page.getByRole('button', { name: '+ Col' }).click();
    await expect(table.locator('tr').first().locator('th, td')).toHaveCount(4);
  });

  test('font size, warna teks, indent, dan code block', async ({ page }) => {
    await page.goto('/');

    const surface = page.locator('.sawit-wysiwyg');
    const output = page.locator('pre');

    await surface.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Catatan Penting');

    // Blok "Penting" (7 huruf) lalu ubah Font Size -> 18pt & Text Color
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press('Shift+ArrowLeft');
    }
    await page.locator('select[aria-label="Font Size"]').selectOption('18');
    await expect(surface.locator('span[style*="18pt"]')).toContainText('Penting');
    await page.locator('input[aria-label="Text Color"]').fill('#ef4444');
    await expect(output).toContainText('Penting');

    // Indent paragraf
    await page.locator('button[title="Increase Indent"]').click();
    await expect(surface.locator('blockquote')).toBeVisible();

    // Heading dropdown & List Style dropdown (Upper Roman)
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Judul Sub');
    await page.locator('select[aria-label="Heading"]').selectOption('h2');
    await expect(surface.locator('h2').last()).toContainText('Judul Sub');

    await page.keyboard.press('Enter');
    await page.keyboard.type('Poin Romawi');
    await page.locator('select[aria-label="Numbering style"]').selectOption('upper-roman');
    await expect(surface.locator('ol[style*="upper-roman"]')).toContainText('Poin Romawi');

    // Tambah Code Block
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('const sawit = true;');
    await page.locator('button[title="Code Block"]').click();
    await expect(surface.locator('pre')).toContainText('const sawit = true;');
  });

  test('merge/split cell tabel dan find & replace', async ({ page }) => {
    await page.goto('/');

    const surface = page.locator('.sawit-wysiwyg');
    const output = page.locator('pre');

    // 1. Insert table 2x2 lalu Merge Right & Split
    await surface.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.locator('button[title="table"]').click();
    await page.locator('button[aria-label="Insert 2x2 table"]').click();

    const firstCell = surface.locator('table').last().locator('td').first();
    await firstCell.click();
    await page.getByRole('button', { name: 'Merge →' }).click();
    await expect(firstCell).toHaveAttribute('colspan', '2');

    await page.getByRole('button', { name: 'Split' }).click();
    await expect(firstCell).toHaveAttribute('colspan', '1');

    // 2. Find & Replace
    await page.locator('button[title="findReplace"]').click();
    await page.locator('input[placeholder="Find..."]').fill('Halo');
    await expect(page.locator('.sawit-find-bar__count')).toContainText('1 matches');
    await page.locator('input[placeholder="Replace with..."]').fill('Selamat Datang');
    await page.getByRole('button', { name: 'Replace All' }).click();

    await expect(surface).toContainText('Selamat Datang Sawit!');
    await expect(output).toContainText('Selamat Datang Sawit!');
  });

  test('drag handle bawah untuk memperpanjang tinggi editor', async ({ page }) => {
    await page.goto('/');

    const workplace = page.locator('.sawit-workplace');
    const resizer = page.locator('.sawit-statusbar__resizer');
    await expect(resizer).toBeVisible();

    const initialH = (await workplace.boundingBox())!.height;
    const box = (await resizer.boundingBox())!;

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 120, { steps: 8 });
    await page.mouse.up();

    const resizedH = (await workplace.boundingBox())!.height;
    expect(resizedH).toBeGreaterThan(initialH + 80);
  });

  test('auto-detect bullet/numbering dan sub-list Tab tetap melanjutkan nomor', async ({ page }) => {
    await page.goto('/');

    const surface = page.locator('.sawit-wysiwyg');
    await surface.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');

    // 1. Auto-detect bullet dari "- "
    await page.keyboard.type('- Item Bullet');
    await expect(surface.locator('ul > li').last()).toContainText('Item Bullet');

    // Keluar dari bullet list (Enter 2x)
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    // 2. Auto-detect numbering dari "1. ", lalu Tab untuk sub-list (a.), lalu Shift+Tab lanjut ke (2.)
    await page.keyboard.type('1. Utama Satu');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Sub Poin A');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.type('Utama Dua');

    const topOl = surface.locator(':scope > ol').last();
    // Parent <ol> tetap punya 2 direct child <li> (Utama Satu & Utama Dua) -> nomor tetap 1 & 2
    await expect(topOl.locator(':scope > li')).toHaveCount(2);
    await expect(topOl.locator(':scope > li > ol[style*="lower-alpha"] > li')).toContainText('Sub Poin A');

    // 3. Auto-detect start number "5. "
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('5. Mulai Lima');
    await expect(surface.locator('ol[start="5"]')).toContainText('Mulai Lima');

    // 4. Keluar dari list, tulis paragraf pemisah, lalu klik Numbered List -> otomatis lanjut ke start="6"
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Paragraf pemisah');
    await page.keyboard.press('Enter');
    await page.locator('button[title="Numbered List"]').click();
    await page.keyboard.type('Lanjut Enam');
    await expect(surface.locator('ol[start="6"]')).toContainText('Lanjut Enam');

    // 5. Hapus satu item dari ol[start="5"] -> tidak, uji hapus item dari list 3 item sebelum list terpisah
    // Klik "Utama Dua" lalu hapus dengan Backspace sampai keluar dari <li> -> Lanjut Enam tetap menyesuaikan urutan
    const listAwal = surface.locator(':scope > ol').first();
    await listAwal.locator(':scope > li').nth(1).click();
    await page.keyboard.press('End');
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Backspace');
    }
    // Setelah item ke-2 dihapus, listAwal tinggal 1 item (Utama Satu), dan list berikutnya tetap terekonsiliasi
    await expect(listAwal.locator(':scope > li')).toHaveCount(1);
  });
});
