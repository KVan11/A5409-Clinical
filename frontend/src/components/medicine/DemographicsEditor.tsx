import { useState } from 'react';
import type { FormValues } from '../../api/demographicsEditApi';
import { describeMedicineError } from '../../api/medicineApi';
import type { DemographicsItem } from '../../types/medicine';
import { primaryButton, secondaryButton } from './buttons';
import DemographicsForm from './DemographicsForm';

// Phiếu đang sửa hoặc phiếu trống; chỉ gửi các ô đã đổi
const DemographicsEditor = ({
  item,
  onSave,
  onCancel,
}: {
  item: DemographicsItem;
  onSave: (changes: FormValues) => Promise<void>;
  onCancel?: () => void;
}) => {
  const [draft, setDraft] = useState<DemographicsItem>(item);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    // Ô trống gửi null
    const changes = Object.fromEntries(
      Object.entries(draft)
        .filter(([field, value]) => value !== item[field])
        .map(([field, value]) => [field, value === '' ? null : value])
    );
    if (Object.keys(changes).length === 0) return setError('Chưa có ô nào thay đổi.');

    setSaving(true);
    setError('');
    try {
      await onSave(changes);
    } catch (failure) {
      setError(describeMedicineError(failure));
      setSaving(false);
    }
  };

  return (
    <div>
      <DemographicsForm item={draft} onChange={(field, value) => setDraft((current) => ({ ...current, [field]: value }))} />
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={save} disabled={saving} className={primaryButton}>
          {saving ? 'Đang lưu…' : 'Lưu'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={saving} className={secondaryButton}>
            Hủy
          </button>
        )}
      </div>
    </div>
  );
};

export default DemographicsEditor;
