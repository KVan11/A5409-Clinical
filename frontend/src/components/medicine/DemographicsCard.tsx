import { useEffect, useState } from 'react';
import demographicsApi from '../../api/demographicsApi';
import { describeMedicineError, isMedicineForbidden } from '../../api/medicineApi';
import type { DemographicsItem } from '../../types/medicine';

type State =
  | { kind: 'loading' }
  | { kind: 'loaded'; items: DemographicsItem[] }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

interface Option {
  field: string;
  label: string;
  // Ô "ghi rõ" đi kèm
  detail?: string;
}

// Câu hỏi và ô tick theo đúng thứ tự trên phiếu frmDEM01
const QUESTIONS: { title: string; columns: 1 | 2; options: Option[] }[] = [
  {
    title: '2. Dân tộc:',
    columns: 2,
    options: [
      { field: 'DanToc_Kinh', label: 'Kinh' },
      { field: 'DanToc_KhongBiet', label: 'Không biết' },
      { field: 'DanToc_Khac', label: 'Khác, ghi rõ', detail: 'DanToc_CuThe' },
      { field: 'DanToc_KhongNoi', label: 'Không muốn trả lời' },
    ],
  },
  {
    title: '3. Chủng tộc:',
    columns: 2,
    options: [
      { field: 'ChungToc_ChauA', label: 'Châu Á' },
      { field: 'ChungToc_KhongBiet', label: 'Không biết' },
      { field: 'ChungToc_Khac', label: 'Khác, ghi rõ', detail: 'ChungToc_CuThe' },
      { field: 'ChungToc_KhongNoi', label: 'Không muốn trả lời' },
    ],
  },
  {
    title: '4. Giới tính sinh học',
    columns: 1,
    options: [
      { field: 'GTSinhHoc_Nam', label: 'Nam' },
      { field: 'GTSinhHoc_Nu', label: 'Nữ' },
      { field: 'GTSinhHoc_KhongBiet', label: 'Không rõ' },
    ],
  },
  {
    title: '5. Giới tính tự nhận',
    columns: 1,
    options: [
      { field: 'GTTN_Nam', label: 'Nam' },
      { field: 'GTTN_Nu', label: 'Nữ' },
      { field: 'GTTN_NuChuyenGioi', label: 'Chuyển giới nữ' },
      { field: 'GTTN_NamChuyenGioi', label: 'Chuyển giới nam' },
      { field: 'GTTN_Queer', label: 'Queer' },
      { field: 'GTTN_ThayDoi', label: 'Giới tính thay đổi hoặc giới tính không xác định' },
      { field: 'GTTN_Khac', label: 'Khác, ghi rõ:', detail: 'GTTN_Khac_GhiRo' },
      { field: 'GTTN_KhongNoi', label: 'Không muốn trả lời' },
    ],
  },
];

const text = (value: string | boolean | null | undefined) => (typeof value === 'string' ? value : '—');

// 'YYYY-MM-DD' → 'dd/mm/yyyy'
const formatDate = (value: string | boolean | null | undefined) => {
  if (typeof value !== 'string') return '—';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
};

// Ô tick chỉ xem, không sửa được
const Box = ({ option, item }: { option: Option; item: DemographicsItem }) => {
  const value = item[option.field];
  return (
    <label className="flex items-start gap-2">
      <input
        type="checkbox"
        checked={value === true}
        readOnly
        disabled
        // null hiện dấu – để khác với ô không tick
        ref={(element) => {
          if (element) element.indeterminate = value === null;
        }}
        className="mt-1 size-4 accent-blue-600"
      />
      <span>
        {option.label}
        {option.detail && <span className="ml-2 font-medium text-slate-900">{text(item[option.detail])}</span>}
      </span>
    </label>
  );
};

const Form = ({ item }: { item: DemographicsItem }) => (
  <div className="space-y-5 text-slate-700">
    <p>
      <span className="text-slate-500">1. Tên:</span> <span className="font-medium text-slate-900">{text(item.Ten)}</span>
    </p>

    {QUESTIONS.map((question) => (
      <fieldset key={question.title}>
        <legend className="mb-2 font-semibold text-slate-900">{question.title}</legend>
        <div className={`ml-6 grid gap-2 ${question.columns === 2 ? 'sm:grid-cols-2' : ''}`}>
          {question.options.map((option) => (
            <Box key={option.field} option={option} item={item} />
          ))}
        </div>
      </fieldset>
    ))}

    <p className="flex flex-wrap gap-x-10 border-t border-slate-200 pt-4">
      <span>
        <span className="text-slate-500">Cán bộ:</span> {text(item.Q_CB)}
      </span>
      <span>
        <span className="text-slate-500">Ngày:</span> {formatDate(item.Q_Ngay)}
      </span>
    </p>
  </div>
);

// Phiếu nhân khẩu học DEM-01 của người tham gia đang chọn (chỉ xem)
const DemographicsCard = ({ subjectRef }: { subjectRef: string }) => {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    demographicsApi.get(subjectRef, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ kind: 'loaded', items: data.items });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState(isMedicineForbidden(error) ? { kind: 'denied' } : { kind: 'failure', message: describeMedicineError(error) });
      }
    );
    return () => controller.abort();
  }, [subjectRef, attempt]);

  const retry = () => {
    setState({ kind: 'loading' });
    setAttempt((value) => value + 1);
  };

  return (
    <section aria-labelledby="demographics-heading" className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 id="demographics-heading" className="text-lg font-semibold text-slate-900">
        A5409 – Thông tin nhân khẩu học
      </h2>
      <p className="mb-5 text-sm text-slate-500">DEM-01 · Phiên bản 1.0, 20/11/2025 · Chỉ xem</p>

      {state.kind === 'loading' && (
        <p role="status" className="text-slate-500">
          Đang tải phiếu nhân khẩu học…
        </p>
      )}

      {state.kind === 'loaded' && state.items.length === 0 && (
        <p role="status" className="text-slate-500">
          Chưa có phiếu nhân khẩu học (DEM-01) của người tham gia này.
        </p>
      )}

      {/* PTID trùng: hiện từng phiếu, không gộp */}
      {state.kind === 'loaded' && state.items.length > 1 && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          PTID này có {state.items.length} phiếu DEM-01. Hiển thị tất cả, không gộp.
        </p>
      )}

      {state.kind === 'loaded' &&
        state.items.map((item, index) => (
          <div key={index} aria-label={`Phiếu ${index + 1}`} className={index > 0 ? 'mt-6 border-t border-slate-200 pt-6' : ''}>
            <Form item={item} />
          </div>
        ))}

      {state.kind === 'denied' && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-800">
          Tài khoản của bạn không có quyền xem phiếu nhân khẩu học.
        </p>
      )}

      {state.kind === 'failure' && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg bg-red-50 p-3 text-red-700">
          <span>{state.message}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      )}
    </section>
  );
};

export default DemographicsCard;
