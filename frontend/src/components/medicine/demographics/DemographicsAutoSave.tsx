import { useRef, useState } from 'react';
import type { FormValues } from '../../../api/demographicsEditApi';
import { describeMedicineError } from '../../../api/medicineApi';
import type { DemographicsItem } from '../../../types/medicine';
import DemographicsForm from './DemographicsForm';
import { missingFields } from './demographicsQuestions';

// Sửa thẳng trên phiếu: tick là lưu, ô chữ thì Enter hoặc rời ô mới lưu
const DemographicsAutoSave = ({ item, onSave }: { item: DemographicsItem; onSave: (changes: FormValues) => Promise<void> }) => {
  const [draft, setDraft] = useState<DemographicsItem>(item);
  const saved = useRef<DemographicsItem>(item);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const commit = async (next: DemographicsItem) => {
    const changes: FormValues = Object.fromEntries(
      Object.entries(next)
        .filter(([field, value]) => value !== saved.current[field])
        .map(([field, value]) => [field, value === '' ? null : value])
    );
    if (Object.keys(changes).length === 0) return;
    setError('');
    // Đang thiếu (vd. vừa bỏ tick để chọn ô khác) thì chờ đủ rồi mới lưu
    const missing = missingFields(next);
    if (missing.length > 0) return setStatus(`Chưa lưu, còn thiếu: ${missing.join(', ')}.`);

    const previous = saved.current;
    saved.current = next; // tránh gửi hai lần
    setStatus('Đang lưu…');
    try {
      await onSave(changes);
      setStatus('Đã lưu');
    } catch (failure) {
      saved.current = previous;
      setStatus('');
      setError(describeMedicineError(failure));
    }
  };

  return (
    <div
      onBlur={() => commit(draft)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.target.blur();
      }}
    >
      <DemographicsForm
        // Cán bộ và ngày lấy từ server, không giữ trong bản nháp
        item={{ ...draft, Q_CB: item.Q_CB ?? null, Q_Ngay: item.Q_Ngay ?? null }}
        onChange={(field, value) => {
          const next = { ...draft, [field]: value };
          setDraft(next);
          if (typeof value === 'boolean') void commit(next);
        }}
      />
      <p role="status" className="mt-2 text-sm text-slate-500">
        {status}
      </p>
      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
    </div>
  );
};

export default DemographicsAutoSave;
