import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { FieldValue } from '../../api/measurementsEditApi';
import { describeMedicineError } from '../../api/medicineApi';
import { primaryButton } from './buttons';

// Theo đúng thứ tự cột của bảng; null là ô ":" không nhập
const COLUMNS = [
  { name: 'tuan', label: 'Tuần', type: 'text' },
  { name: 'ngay', label: 'Ngày', type: 'date' },
  { name: 'canNang', label: 'Cân nặng', type: 'number' },
  { name: 'chieuCao', label: 'Chiều cao', type: 'number' },
  { name: 'nhipTim', label: 'Nhịp tim', type: 'number' },
  { name: 'huyetAp', label: 'Huyết áp', type: 'text' },
  null,
  { name: 'phuongPhap', label: 'Phương pháp đo', type: 'text' },
  { name: 'nhipTho', label: 'Nhịp thở', type: 'number' },
  { name: 'nhietDo', label: 'Nhiệt độ', type: 'number' },
  { name: 'ghiChu', label: 'Ghi chú', type: 'text' },
];

// Huyết áp, dấu ":" và phương pháp đo nhìn như một ô giống mẫu Access
const cellBorder = (index: number) =>
  ['border border-r-0', 'border-y text-center', 'border border-l-0'][index - COLUMNS.indexOf(null) + 1] ?? 'border';

// Dòng nhập lần đo mới ở cuối bảng: Enter hoặc Lưu thì ghi, Esc hoặc Hủy thì bỏ
const NewMeasurementRow = ({
  onAdd,
  onClose,
  onError,
  extraCell,
  actions,
}: {
  onAdd: (values: Record<string, FieldValue>) => Promise<void>;
  onClose: () => void;
  onError: (message: string) => void;
  extraCell: boolean;
  actions: HTMLElement | null; // chỗ đặt nút Lưu/Hủy, ngoài bảng để cột không bị co
}) => {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);

  const close = () => {
    onError('');
    onClose();
  };

  const save = async () => {
    const values: Record<string, FieldValue> = {};
    for (const column of COLUMNS) {
      const text = column ? (draft[column.name] ?? '').trim() : '';
      if (!column || text === '') continue;
      values[column.name] = column.type === 'number' ? Number(text.replace(',', '.')) : text;
    }
    // Mọi ô đều bắt buộc, trừ Ghi chú
    const empty = COLUMNS.flatMap((column) => (column && column.name !== 'ghiChu' && values[column.name] === undefined ? [column] : []));
    setMissing(empty.map((column) => column.name));
    if (empty.length > 0) return onError(`Chưa điền: ${empty.map((column) => column.label).join(', ')}.`);
    if (Object.values(values).some((value) => Number.isNaN(value))) return onError('Ô số chỉ được nhập số.');

    setSaving(true);
    onError('');
    try {
      await onAdd(values);
      onClose();
    } catch (error) {
      onError(describeMedicineError(error));
      setSaving(false);
    }
  };

  return (
    <tr data-new-row="true" className="bg-blue-50">
      {COLUMNS.map((column, index) => (
        <td key={index} className={`${cellBorder(index)} border-slate-300 p-0`}>
          {!column && ':'}
          {column && (
            <input
              aria-label={`${column.label} mới`}
              aria-invalid={missing.includes(column.name)}
              autoFocus={index === 0}
              size={1}
              type={column.type === 'date' ? 'date' : 'text'}
              inputMode={column.type === 'number' ? 'decimal' : 'text'}
              value={draft[column.name] ?? ''}
              onChange={(event) => setDraft({ ...draft, [column.name]: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !saving) save();
                if (event.key === 'Escape' && !saving) close();
              }}
              className={`w-full px-2 py-1 focus:outline-2 focus:outline-blue-500 ${missing.includes(column.name) ? 'bg-red-100' : 'bg-white'}`}
            />
          )}
        </td>
      ))}
      <td colSpan={2} className="border border-slate-300" />
      {extraCell && <td className="border border-slate-300" />}
      {actions &&
        createPortal(
          <>
            <button type="button" onClick={save} disabled={saving} className={primaryButton}>
              {saving ? 'Đang lưu…' : 'Lưu'}
            </button>
            <button type="button" onClick={close} disabled={saving} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60">
              Hủy
            </button>
          </>,
          actions
        )}
    </tr>
  );
};

export default NewMeasurementRow;
