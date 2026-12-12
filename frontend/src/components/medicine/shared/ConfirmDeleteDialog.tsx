import { useEffect, useState } from 'react';
import { describeMedicineError } from '../../../api/medicineApi';

// Pop-up xác nhận xóa; chỉ đóng khi xóa xong hoặc bấm Hủy
const ConfirmDeleteDialog = ({
  onConfirm,
  onClose,
}: {
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) => {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [deleting, onClose]);

  const confirm = async () => {
    setDeleting(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (failure) {
      setError(describeMedicineError(failure));
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="delete-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 id="delete-title" className="text-lg font-semibold text-slate-900">
          Bạn có chắc chắn muốn xóa không?
        </h3>

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-3">
          {/* Con trỏ đặt sẵn ở Hủy để Enter không xóa nhầm */}
          <button
            type="button"
            autoFocus
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={deleting}
            className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? 'Đang xóa…' : 'Xóa'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDeleteDialog;
