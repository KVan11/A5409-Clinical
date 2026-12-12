import { useRef, useState } from 'react';
import type { FieldValue } from '../../../api/measurementsEditApi';
import { describeMedicineError } from '../../../api/medicineApi';

const toText = (value: FieldValue) => (value === null ? '' : String(value));

const COLORS = { idle: '', saving: 'bg-amber-50', saved: 'bg-green-50', error: 'bg-red-100' };

// Ô gõ trực tiếp như Excel: Enter hoặc rời ô thì lưu, Esc thì hủy
const EditableCell = ({
  label,
  value,
  numeric,
  date,
  required,
  onSave,
  onError,
}: {
  label: string;
  value: FieldValue;
  numeric: boolean;
  date?: boolean;
  required?: boolean;
  onSave: (value: FieldValue) => Promise<void>;
  onError: (message: string) => void;
}) => {
  const [text, setText] = useState(toText(value));
  const [status, setStatus] = useState<keyof typeof COLORS>('idle');
  const saved = useRef(toText(value));

  const commit = async () => {
    const next = text.trim();
    if (next === saved.current) return setText(next);
    // Xóa trống ô bắt buộc thì trả lại giá trị cũ
    if (next === '' && required) {
      setText(saved.current);
      setStatus('error');
      return onError(`${label}: không được để trống.`);
    }

    const parsed = next === '' ? null : numeric ? Number(next.replace(',', '.')) : next;
    if (Number.isNaN(parsed)) {
      setStatus('error');
      return onError(`${label}: chỉ được nhập số.`);
    }

    const previous = saved.current;
    saved.current = next; // tránh gửi hai lần
    setStatus('saving');
    onError('');
    try {
      await onSave(parsed);
      setStatus('saved');
    } catch (error) {
      saved.current = previous;
      setStatus('error');
      onError(`${label}: ${describeMedicineError(error)}`);
    }
  };

  return (
    <input
      aria-label={label}
      type={date ? 'date' : 'text'}
      value={text}
      inputMode={numeric ? 'decimal' : 'text'}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        // Chờ bảng chuyển ô trước; không còn ô dưới thì tự rời ô để lưu
        if (event.key === 'Enter') {
          const input = event.currentTarget;
          setTimeout(() => input.blur());
        }
        if (event.key === 'Escape') {
          setText(saved.current);
          setStatus('idle');
          onError('');
        }
      }}
      className={`w-full px-2 py-1 focus:outline-2 focus:outline-blue-500 ${COLORS[status]}`}
    />
  );
};

export default EditableCell;
