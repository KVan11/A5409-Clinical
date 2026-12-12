import { useCallback, useState } from 'react';
import demographicsApi from '../../../api/demographicsApi';
import demographicsEditApi from '../../../api/demographicsEditApi';
import ConfirmDeleteDialog from '../shared/ConfirmDeleteDialog';
import DemographicsAutoSave from './DemographicsAutoSave';
import DemographicsEditor from './DemographicsEditor';
import DemographicsForm from './DemographicsForm';
import EditToggle from '../shared/EditToggle';
import LoadStatus from '../shared/LoadStatus';
import useLoad from '../shared/useLoad';
import usePermissions from '../shared/usePermissions';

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

  // Nút của một phiếu: Sửa/Xóa, đang sửa thì là Xong
  const actions = (index: number) => {
    const id = editable?.ids[index];
    if (id === undefined) return null;
    if (editing === index) return <EditToggle editing onClick={() => setEditing(null)} />;
    if (editing !== null) return null;
    return (
      <div className="flex shrink-0 items-center gap-2 text-sm font-medium">
        {canEdit && <EditToggle editing={false} onClick={() => setEditing(index)} />}
        {canDelete && (
          <button type="button" onClick={() => setPendingDelete(id)} className="rounded-lg px-3 py-1.5 text-red-600 hover:bg-red-50">
            Xóa
          </button>
        )}
      </div>
    );
  };
  // Một phiếu thì nút nằm ở đầu thẻ; nhiều phiếu thì mỗi phiếu một bộ nút
  const single = state.kind === 'loaded' && state.data.items.length === 1;

  return (
    <section aria-labelledby="demographics-heading" className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="demographics-heading" className="text-lg font-semibold text-slate-900">
            A5409 – Thông tin nhân khẩu học
          </h2>
          <p className="text-sm text-slate-500">DEM-01 · Phiên bản 1.0, 20/11/2025{editable ? '' : ' · Chỉ xem'}</p>
        </div>
        {single && actions(0)}
      </div>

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
              <>
                {!single && <div className="mb-2 flex justify-end">{actions(index)}</div>}
                <DemographicsAutoSave
                  item={item}
                  onSave={async (changes) => {
                    await demographicsEditApi.update(subjectRef, editable.ids[index]!, changes);
                    // Tải lại cán bộ và ngày, vẫn ở chế độ sửa
                    reload();
                    if ('Ten' in changes) onSaved?.();
                  }}
                />
              </>
            ) : (
              <>
                {!single && <div className="mb-2 flex justify-end">{actions(index)}</div>}
                <DemographicsForm item={item} />
              </>
            )}
          </div>
        ))}

      {/* Chưa có phiếu thì hiện sẵn phiếu trống */}
      {state.kind === 'loaded' && state.data.items.length === 0 && editable && canAdd && (
        <DemographicsEditor
          key={subjectRef}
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
