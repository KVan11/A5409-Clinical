import { useCallback, useState } from 'react';
import demographicsApi from '../../api/demographicsApi';
import demographicsEditApi from '../../api/demographicsEditApi';
import { dangerButton, primaryButton } from './buttons';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';
import DemographicsEditor from './DemographicsEditor';
import DemographicsForm from './DemographicsForm';
import LoadStatus from './LoadStatus';
import useLoad from './useLoad';
import usePermissions from './usePermissions';

// Phiếu nhân khẩu học DEM-01 của người tham gia đang chọn
const DemographicsCard = ({ subjectRef, onSaved }: { subjectRef: string; onSaved?: () => void }) => {
  // Số thứ tự phiếu đang sửa
  const [editing, setEditing] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const can = usePermissions();
  const canAdd = can('demographics.add');
  const canEdit = can('demographics.edit');
  const canDelete = can('demographics.delete');

  const load = useCallback((signal: AbortSignal) => demographicsApi.get(subjectRef, signal), [subjectRef]);
  const { state, reload, retry } = useLoad(load);

  // Server quyết định người này có được sửa không; lỗi thì chỉ xem
  const mayWrite = canAdd || canEdit || canDelete;
  const loadEditable = useCallback(
    async (signal: AbortSignal) => (mayWrite ? demographicsEditApi.list(subjectRef, signal) : null),
    [mayWrite, subjectRef]
  );
  const edit = useLoad(loadEditable);
  const editable = edit.state.kind === 'loaded' && edit.state.data?.editable ? edit.state.data : null;

  // Lưu hoặc xóa xong thì tải lại
  const saved = () => {
    setEditing(null);
    reload();
    edit.reload();
    onSaved?.();
  };

  return (
    <section aria-labelledby="demographics-heading" className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 id="demographics-heading" className="text-lg font-semibold text-slate-900">
        A5409 – Thông tin nhân khẩu học
      </h2>
      <p className="mb-5 text-sm text-slate-500">DEM-01 · Phiên bản 1.0, 20/11/2025{editable ? '' : ' · Chỉ xem'}</p>

      {state.kind === 'loaded' && state.data.items.length === 0 && !(editable && canAdd) && (
        <p role="status" className="text-slate-500">
          Chưa có phiếu nhân khẩu học (DEM-01) của người tham gia này.
        </p>
      )}

      {/* PTID trùng: hiện từng phiếu, không gộp */}
      {state.kind === 'loaded' && state.data.items.length > 1 && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          PTID này có {state.data.items.length} phiếu DEM-01. Hiển thị tất cả, không gộp.
        </p>
      )}

      {state.kind === 'loaded' &&
        state.data.items.map((item, index) => (
          <div key={index} aria-label={`Phiếu ${index + 1}`} className={index > 0 ? 'mt-6 border-t border-slate-200 pt-6' : ''}>
            {editing === index && editable?.ids[index] !== undefined ? (
              <DemographicsEditor
                item={item}
                onSave={async (changes) => {
                  await demographicsEditApi.update(subjectRef, editable.ids[index]!, changes);
                  saved();
                }}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <>
                <DemographicsForm item={item} />
                {editable?.ids[index] !== undefined && editing === null && (
                  <div className="mt-4 flex gap-3">
                    {canEdit && (
                      <button type="button" onClick={() => setEditing(index)} className={primaryButton}>
                        Sửa phiếu
                      </button>
                    )}
                    {canDelete && (
                      <button type="button" onClick={() => setPendingDelete(editable.ids[index]!)} className={dangerButton}>
                        Xóa phiếu
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ))}

      {/* Chưa có phiếu thì hiện sẵn phiếu trống */}
      {state.kind === 'loaded' && state.data.items.length === 0 && editable && canAdd && (
        <DemographicsEditor
          key={subjectRef}
          item={{}}
          onSave={async (values) => {
            await demographicsEditApi.add(subjectRef, values);
            saved();
          }}
        />
      )}

      {pendingDelete !== null && (
        <ConfirmDeleteDialog
          onConfirm={async () => {
            await demographicsEditApi.remove(subjectRef, pendingDelete);
            saved();
          }}
          onClose={() => setPendingDelete(null)}
        />
      )}

      <LoadStatus
        state={state}
        loading="Đang tải phiếu nhân khẩu học…"
        denied="Tài khoản của bạn không có quyền xem phiếu nhân khẩu học."
        onRetry={() => {
          retry();
          edit.reload();
        }}
      />
    </section>
  );
};

export default DemographicsCard;
