/**
 * DOM helpers for inserting and editing HTML tables inside SawitEditor.
 */
export class SawitTableManager {
  buildTableHtml(rows: number, cols: number): string {
    const safeRows = Math.max(1, Math.min(20, rows));
    const safeCols = Math.max(1, Math.min(12, cols));

    const headerCells = Array.from({ length: safeCols }, () => '<th>Header</th>').join('');
    const bodyRows = Array.from({ length: Math.max(0, safeRows - 1) }, () => {
      const cells = Array.from({ length: safeCols }, () => '<td><br></td>').join('');
      return `<tr>${cells}</tr>`;
    }).join('');

    return `<table class="sawit-table"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p><br></p>`;
  }

  findParentCell(node: Node | null, boundary: HTMLElement): HTMLTableCellElement | null {
    let cur: Node | null = node;
    while (cur && cur !== boundary) {
      if (cur instanceof HTMLTableCellElement) {
        return cur;
      }
      cur = cur.parentNode;
    }
    return null;
  }

  addRowAfter(cell: HTMLTableCellElement): void {
    const row = cell.parentElement as HTMLTableRowElement | null;
    const table = cell.closest('table');
    if (!row || !table) return;

    const colCount = row.cells.length || 1;
    const newRow = document.createElement('tr');
    for (let i = 0; i < colCount; i++) {
      const td = document.createElement('td');
      td.innerHTML = '<br>';
      newRow.appendChild(td);
    }

    if (row.parentElement?.tagName === 'THEAD') {
      const tbody = table.querySelector('tbody') || table.appendChild(document.createElement('tbody'));
      tbody.insertBefore(newRow, tbody.firstChild);
    } else {
      row.parentElement?.insertBefore(newRow, row.nextSibling);
    }
  }

  removeRow(cell: HTMLTableCellElement): void {
    const row = cell.parentElement as HTMLTableRowElement | null;
    const table = cell.closest('table');
    if (!row || !table) return;

    const totalRows = table.querySelectorAll('tr').length;
    if (totalRows <= 1) {
      table.remove();
      return;
    }
    row.remove();
  }

  addColumnAfter(cell: HTMLTableCellElement): void {
    const table = cell.closest('table');
    if (!table) return;

    const cellIndex = cell.cellIndex;
    const rows = Array.from(table.querySelectorAll('tr'));
    for (const r of rows) {
      const isHeader = r.parentElement?.tagName === 'THEAD';
      const newCell = document.createElement(isHeader ? 'th' : 'td');
      newCell.innerHTML = isHeader ? 'Header' : '<br>';
      const ref = r.cells[cellIndex + 1] ?? null;
      r.insertBefore(newCell, ref);
    }
  }

  removeColumn(cell: HTMLTableCellElement): void {
    const table = cell.closest('table');
    if (!table) return;

    const cellIndex = cell.cellIndex;
    const firstRow = table.querySelector('tr');
    if (firstRow && firstRow.cells.length <= 1) {
      table.remove();
      return;
    }

    const rows = Array.from(table.querySelectorAll('tr'));
    for (const r of rows) {
      if (r.cells[cellIndex]) {
        r.deleteCell(cellIndex);
      }
    }
  }

  deleteTable(cell: HTMLTableCellElement): void {
    cell.closest('table')?.remove();
  }

  mergeRight(cell: HTMLTableCellElement): boolean {
    const next = cell.nextElementSibling;
    if (!(next instanceof HTMLTableCellElement)) return false;
    if (cell.rowSpan !== next.rowSpan) return false;

    const nextHtml = next.innerHTML.trim();
    if (nextHtml && nextHtml !== '<br>') {
      const curHtml = cell.innerHTML.trim();
      cell.innerHTML = curHtml && curHtml !== '<br>' ? `${curHtml} ${nextHtml}` : nextHtml;
    }
    cell.colSpan = (cell.colSpan || 1) + (next.colSpan || 1);
    next.remove();
    return true;
  }

  mergeDown(cell: HTMLTableCellElement): boolean {
    const row = cell.parentElement as HTMLTableRowElement | null;
    const section = row?.parentElement;
    if (!row || !section) return false;

    const rows = Array.from(section.children).filter((el): el is HTMLTableRowElement => el instanceof HTMLTableRowElement);
    const rowIdx = rows.indexOf(row);
    const span = cell.rowSpan || 1;
    const targetRow = rows[rowIdx + span];
    if (!targetRow) return false;

    const colIdx = this.getVisualColumnIndex(row, cell);
    const targetCell = this.getCellAtVisualColumn(targetRow, colIdx);
    if (!targetCell || (targetCell.colSpan || 1) !== (cell.colSpan || 1)) return false;

    const targetHtml = targetCell.innerHTML.trim();
    if (targetHtml && targetHtml !== '<br>') {
      const curHtml = cell.innerHTML.trim();
      cell.innerHTML = curHtml && curHtml !== '<br>' ? `${curHtml}<br>${targetHtml}` : targetHtml;
    }
    cell.rowSpan = span + (targetCell.rowSpan || 1);
    targetCell.remove();
    return true;
  }

  splitCell(cell: HTMLTableCellElement): boolean {
    const colSpan = cell.colSpan || 1;
    const rowSpan = cell.rowSpan || 1;
    if (colSpan <= 1 && rowSpan <= 1) return false;

    const row = cell.parentElement as HTMLTableRowElement | null;
    const section = row?.parentElement;
    if (!row || !section) return false;

    const tagName = cell.tagName.toLowerCase() === 'th' ? 'th' : 'td';
    const colIdx = this.getVisualColumnIndex(row, cell);

    cell.colSpan = 1;
    cell.rowSpan = 1;

    // Insert remaining columns in current row
    for (let c = 1; c < colSpan; c++) {
      const newCell = document.createElement(tagName);
      newCell.innerHTML = '<br>';
      row.insertBefore(newCell, cell.nextSibling);
    }

    // Insert cells in subsequent rows covered by rowSpan
    if (rowSpan > 1) {
      const rows = Array.from(section.children).filter((el): el is HTMLTableRowElement => el instanceof HTMLTableRowElement);
      const startRowIdx = rows.indexOf(row);
      for (let r = 1; r < rowSpan; r++) {
        const nextRow = rows[startRowIdx + r];
        if (!nextRow) continue;
        const refCell = this.getCellAtVisualColumn(nextRow, colIdx) ?? null;
        for (let c = 0; c < colSpan; c++) {
          const newCell = document.createElement(tagName);
          newCell.innerHTML = '<br>';
          nextRow.insertBefore(newCell, refCell);
        }
      }
    }
    return true;
  }

  private getVisualColumnIndex(row: HTMLTableRowElement, target: HTMLTableCellElement): number {
    let col = 0;
    for (const c of Array.from(row.cells)) {
      if (c === target) return col;
      col += c.colSpan || 1;
    }
    return col;
  }

  private getCellAtVisualColumn(row: HTMLTableRowElement, targetCol: number): HTMLTableCellElement | null {
    let col = 0;
    for (const c of Array.from(row.cells)) {
      if (col === targetCol) return c;
      col += c.colSpan || 1;
    }
    return null;
  }
}
