import type { FocusEvent, KeyboardEvent } from 'react';

const inputOf = (cell: Element | undefined) => cell?.querySelector('input') ?? null;

// Vào ô thì bôi đen sẵn, để gõ là ghi đè như Excel
export const selectOnFocus = (event: FocusEvent) => {
  if (event.target instanceof HTMLInputElement && event.target.type === 'text') event.target.select();
};

// Mũi tên chuyển ô; đang sửa giữa chữ thì mũi tên trái/phải vẫn di chuyển con trỏ
export const moveBetweenCells = (event: KeyboardEvent<HTMLTableElement>) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || event.shiftKey || event.ctrlKey || event.altKey) return;

  const cell = input.closest('td');
  const row = cell?.closest('tr');
  if (!cell || !row) return;

  const isDate = input.type === 'date';
  const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
  const atStart = allSelected || input.selectionEnd === 0;
  const atEnd = allSelected || input.selectionStart === input.value.length;
  // Enter ở dòng cũ thì xuống dòng dưới; dòng mới dùng Enter để lưu
  const enterDown = event.key === 'Enter' && !row.dataset.newRow;

  let next: HTMLInputElement | null = null;
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || enterDown) {
    const step = event.key === 'ArrowUp' ? 'previousElementSibling' : 'nextElementSibling';
    for (let other = row[step]; other && !next; other = other[step]) {
      next = inputOf((other as HTMLTableRowElement).cells[cell.cellIndex]);
    }
    // Ô ngày: không để mũi tên lên/xuống tự đổi ngày
    if (isDate) event.preventDefault();
  } else if (!isDate && ((event.key === 'ArrowLeft' && atStart) || (event.key === 'ArrowRight' && atEnd))) {
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    const cells = (row as HTMLTableRowElement).cells;
    for (let i = cell.cellIndex + step; i >= 0 && i < cells.length && !next; i += step) next = inputOf(cells[i]);
  }

  if (!next) return;
  event.preventDefault();
  next.focus();
};
