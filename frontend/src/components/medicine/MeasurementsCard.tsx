import { useCallback, useState } from 'react';
import measurementsApi from '../../api/measurementsApi';
import measurementsEditApi, { type FieldValue } from '../../api/measurementsEditApi';
import type { Measurement } from '../../types/medicine';
import { primaryButton } from './buttons';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';
import EditableCell from './EditableCell';
import { formatDate } from './format';
import { moveBetweenCells, selectOnFocus } from './gridKeys';
import LoadStatus from './LoadStatus';
import NewMeasurementRow from './NewMeasurementRow';
import useLoad from './useLoad';
import usePermissions from './usePermissions';

// Nhãn tiêu đề chép đúng frmCLI06subform (giữ chỗ xuống dòng); span = số ô bên dưới
const HEADERS = [
  { label: 'Tuần', span: 1 },
  { label: 'Ngày', span: 1 },
  { label: 'Cân nặng\n(kg)', span: 1 },
  { label: 'Chiều cao/\nChiều dài (cm)', span: 1 },
  { label: 'Nhịp tim\n(nhịp/phút)', span: 1 },
  { label: 'Huyết áp (mmHg)\nPhương pháp đo: Một lần', span: 3 },
  { label: 'Nhịp thở (nhịp/phút)', span: 1 },
  { label: 'Nhiệt độ ở trán (°C)', span: 1 },
  { label: 'Ghi chú\n(ví dụ: chẩn đoán, phân độ)', span: 1 },
  { label: 'Ký và Ghi ngày', span: 2 },
];

// Độ rộng 13 ô trên form Access (twip, 15 twip = 1px)
const WIDTHS = [1545, 1620, 960, 1656, 1452, 1320, 168, 1620, 1320, 1440, 3216, 1452, 2100];
// Đặt đủ bề rộng để cột không bị co, màn hình hẹp thì kéo ngang
const TABLE_WIDTH = WIDTHS.reduce((sum, width) => sum + width, 0) / 15;

const cell = 'border border-slate-300 px-2 py-1';

// Giữ nguyên giá trị đã lưu, không làm tròn
const show = (value: string | number | null) => (value === null ? '—' : String(value));

type EditField = 'tuan' | 'ngay' | 'canNang' | 'chieuCao' | 'nhipTim' | 'huyetAp' | 'phuongPhap' | 'nhipTho' | 'nhietDo' | 'ghiChu';

interface Editing {
  ids: Set<number>;
  canEdit: boolean;
  remove: ((row: Measurement) => void) | undefined;
  save: (rowId: number, field: EditField, value: FieldValue) => Promise<void>;
  onError: (message: string) => void;
}

type Add = (values: Record<string, FieldValue>) => Promise<void>;

const Sheet = ({ rows, editing, onAdd }: { rows: Measurement[]; editing: Editing; onAdd: Add | undefined }) => {
  const [adding, setAdding] = useState(false);
  const [actions, setActions] = useState<HTMLDivElement | null>(null);

  // Ô sửa được thì thành ô nhập, còn lại chỉ hiện chữ
  const field = (row: Measurement, name: EditField, label: string, numeric: boolean, extra = '') => {
    const { id } = row;
    if (id === undefined || !editing.canEdit || !editing.ids.has(id)) return <td className={`${cell} ${extra}`}>{show(row[name])}</td>;
    return (
      <td className={`border border-slate-300 p-0 ${extra}`}>
        <EditableCell
          label={`${label} ${row.tuan ?? ''}`.trim()}
          value={row[name]}
          numeric={numeric}
          date={name === 'ngay'}
          required={name !== 'ghiChu'}
          onSave={(value) => editing.save(id, name, value)}
          onError={editing.onError}
        />
      </td>
    );
  };

  const addButton = onAdd && !adding && (
    <button type="button" onClick={() => setAdding(true)} className={`mt-3 ${primaryButton}`}>
      + Thêm lần đo
    </button>
  );

  if (rows.length === 0 && !adding) {
    return (
      <>
        <p className="text-slate-500">Chưa có lần đo nào.</p>
        {addButton}
      </>
    );
  }

  const canRemove = editing.remove !== undefined && rows.some((row) => row.id !== undefined && editing.ids.has(row.id));

  return (
    <>
    <div className="overflow-x-auto">
      <table onKeyDown={moveBetweenCells} onFocus={selectOnFocus} className="table-fixed border-collapse text-left text-sm text-slate-800" style={{ width: TABLE_WIDTH + (canRemove ? 56 : 0) }}>
        <colgroup>
          {WIDTHS.map((width, index) => (
            <col key={index} style={{ width: width / 15 }} />
          ))}
          {canRemove && <col style={{ width: 56 }} />}
        </colgroup>
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            {HEADERS.map((header) => (
              <th key={header.label} scope="col" colSpan={header.span} className={`${cell} whitespace-pre-line text-center font-medium`}>
                {header.label}
              </th>
            ))}
            {canRemove && (
              <th scope="col" className={`${cell} text-center font-medium`}>
                Xóa
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id ?? index}>
              {field(row, 'tuan', 'Tuần', false)}
              {row.id !== undefined && editing.canEdit && editing.ids.has(row.id) ? field(row, 'ngay', 'Ngày', false) : <td className={cell}>{formatDate(row.ngay) ?? '—'}</td>}
              {field(row, 'canNang', 'Cân nặng', true)}
              {field(row, 'chieuCao', 'Chiều cao', true)}
              {field(row, 'nhipTim', 'Nhịp tim', true)}
              {field(row, 'huyetAp', 'Huyết áp', false, 'border-r-0')}
              <td className="border-y border-slate-300 text-center">:</td>
              {field(row, 'phuongPhap', 'Phương pháp đo', false, 'border-l-0')}
              {field(row, 'nhipTho', 'Nhịp thở', true)}
              {field(row, 'nhietDo', 'Nhiệt độ', true)}
              {field(row, 'ghiChu', 'Ghi chú', false, 'whitespace-pre-wrap')}
              <td className={cell}>{show(row.canBo)}</td>
              <td className={cell}>{formatDate(row.ngayKy) ?? '—'}</td>
              {canRemove && (
                <td className={`${cell} text-center`}>
                  {row.id !== undefined && editing.ids.has(row.id) && (
                    <button
                      type="button"
                      aria-label={`Xóa dòng ${row.tuan ?? ''}`.trim()}
                      onClick={() => editing.remove?.(row)}
                      className="rounded px-2 text-red-600 hover:bg-red-100"
                    >
                      ✕
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
          {adding && onAdd && (
            <NewMeasurementRow onAdd={onAdd} onClose={() => setAdding(false)} onError={editing.onError} extraCell={canRemove} actions={actions} />
          )}
        </tbody>
      </table>
    </div>
    {addButton}
    {adding && <div ref={setActions} className="mt-3 flex gap-3" />}
    </>
  );
};

// Bảng dấu hiệu sống CLI-06 của người tham gia đang chọn (sửa tại ô nếu có quyền)
const MeasurementsCard = ({ subjectRef }: { subjectRef: string }) => {
  const [saveError, setSaveError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Measurement | null>(null);
  const can = usePermissions();
  const canEdit = can('measurements.edit');
  const canDelete = can('measurements.delete');
  const canAdd = can('measurements.add');

  const load = useCallback((signal: AbortSignal) => measurementsApi.get(subjectRef, signal), [subjectRef]);
  const { state, reload, retry } = useLoad(load);

  // Server quyết định dòng nào được sửa; lỗi thì chỉ xem
  const mayWrite = canEdit || canDelete || canAdd;
  const loadEditable = useCallback(
    async (signal: AbortSignal) => (mayWrite ? measurementsEditApi.list(subjectRef, signal) : null),
    [mayWrite, subjectRef]
  );
  const edit = useLoad(loadEditable);
  const editable = edit.state.kind === 'loaded' && edit.state.data?.editable ? edit.state.data : null;
  const editableIds = new Set(editable?.rows.map((row) => row.id));
  const sheetIds = editable?.sheetIds ?? [];

  const reloadAll = () => {
    reload();
    edit.reload();
  };

  const removeRow = async (rowId: number) => {
    await measurementsEditApi.remove(subjectRef, rowId);
    reloadAll();
  };

  const editing: Editing = {
    ids: editableIds,
    canEdit,
    remove: canDelete ? setPendingDelete : undefined,
    // Tải lại để cột cán bộ và ngày ký hiện giá trị mới
    save: async (rowId, field, value) => {
      await measurementsEditApi.update(subjectRef, rowId, { [field]: value });
      reloadAll();
    },
    onError: setSaveError,
  };

  // Thêm xong thì tải lại để thấy dòng mới
  const addTo = (sheetId: number | undefined): Add | undefined =>
    canAdd && sheetId !== undefined
      ? async (values) => {
          await measurementsEditApi.add(subjectRef, sheetId, values);
          reloadAll();
        }
      : undefined;

  return (
    <section aria-labelledby="measurements-heading" className="rounded-xl border border-slate-200 bg-white p-6">
      {/* Nhãn chép đúng frmCLI06 */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <h2 id="measurements-heading" className="text-lg font-semibold text-slate-900">
          A5409 - BẢNG DẤU HIỆU SỐNG
        </h2>
        <p className="whitespace-pre-line text-right text-sm text-slate-500">
          {'A5409 – CLI – 06\nPhiên bản/Ngày: 1.0, 09/09/2025'}
        </p>
      </div>

      {state.kind === 'loaded' && state.data.sheets.length === 0 && (
        <p role="status" className="text-slate-500">
          Chưa có bảng dấu hiệu sống (CLI-06) của người tham gia này.
        </p>
      )}

      {/* PTID trùng: hiện từng phiếu, không gộp */}
      {state.kind === 'loaded' && state.data.sheets.length > 1 && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          PTID này có {state.data.sheets.length} bảng CLI-06. Hiển thị tất cả, không gộp.
        </p>
      )}

      {state.kind === 'loaded' &&
        state.data.sheets.map((sheet, index) => (
          <div key={index} aria-label={`Bảng ${index + 1}`} className={index > 0 ? 'mt-6 border-t border-slate-200 pt-6' : ''}>
            <Sheet rows={sheet.rows} editing={editing} onAdd={addTo(sheetIds[index])} />
          </div>
        ))}

      {canEdit && editableIds.size > 0 && (
        <p className="mt-3 text-sm text-slate-500">Bấm vào ô để sửa. Mũi tên để chuyển ô, Enter để lưu, Esc để hủy.</p>
      )}

      {saveError && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-red-700">
          {saveError}
        </p>
      )}

      {pendingDelete?.id !== undefined && (
        <ConfirmDeleteDialog
          onConfirm={() => removeRow(pendingDelete.id!)}
          onClose={() => setPendingDelete(null)}
        />
      )}

      <LoadStatus
        state={state}
        loading="Đang tải bảng dấu hiệu sống…"
        denied="Tài khoản của bạn không có quyền xem bảng dấu hiệu sống."
        onRetry={() => {
          retry();
          edit.reload();
        }}
      />
    </section>
  );
};

export default MeasurementsCard;
