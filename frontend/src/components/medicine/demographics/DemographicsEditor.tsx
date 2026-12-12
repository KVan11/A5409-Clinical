import { useState } from 'react';
import type { FormValues } from '../../../api/demographicsEditApi';
import { describeMedicineError } from '../../../api/medicineApi';
import type { DemographicsItem } from '../../../types/medicine';
import { primaryButton } from '../shared/buttons';
import DemographicsForm from './DemographicsForm';

// Phiếu trống: điền đủ rồi bấm Lưu
const DemographicsEditor = ({ onSave }: { onSave: (values: FormValues) => Promise<void> }) => {
  const [draft, setDraft] = useState<DemographicsItem>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    // Ô trống gửi null
    const values = Object.fromEntries(Object.entries(draft).map(([field, value]) => [field, value === '' ? null : value]));
    if (Object.keys(values).length === 0) return setError('Chưa điền ô nào.');

    setSaving(true);
    setError('');
    try {
      await onSave(values);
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
      </div>
    </div>
  );
};

export default DemographicsEditor;
