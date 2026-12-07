import { useEffect, useState } from 'react';
import measurementsApi from '../../api/measurementsApi';
import { describeMedicineError, isMedicineForbidden } from '../../api/medicineApi';
import type { Measurement } from '../../types/medicine';

type State =
  | { kind: 'loading' }
  | { kind: 'loaded'; sheets: { rows: Measurement[] }[] }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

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
const WIDTHS = [1545, 1620, 960, 1656, 1452, 1320, 168, 1176, 1320, 1440, 3216, 1452, 2100];

const cell = 'border border-slate-300 px-2 py-1';

// Giữ nguyên giá trị đã lưu, không làm tròn
const show = (value: string | number | null) => (value === null ? '—' : String(value));

// 'YYYY-MM-DD' → 'dd/mm/yyyy'
const formatDate = (value: string | null) => {
  if (value === null) return '—';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
};

const Sheet = ({ rows }: { rows: Measurement[] }) => {
  if (rows.length === 0) return <p className="text-slate-500">Chưa có lần đo nào.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="table-fixed border-collapse text-left text-sm text-slate-800">
        <colgroup>
          {WIDTHS.map((width, index) => (
            <col key={index} style={{ width: width / 15 }} />
          ))}
        </colgroup>
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            {HEADERS.map((header) => (
              <th key={header.label} scope="col" colSpan={header.span} className={`${cell} whitespace-pre-line font-medium`}>
                {header.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              <td className={cell}>{show(row.tuan)}</td>
              <td className={cell}>{formatDate(row.ngay)}</td>
              <td className={cell}>{show(row.canNang)}</td>
              <td className={cell}>{show(row.chieuCao)}</td>
              <td className={cell}>{show(row.nhipTim)}</td>
              <td className={cell}>{show(row.huyetAp)}</td>
              <td className={`${cell} text-center`}>:</td>
              <td className={cell}>{show(row.phuongPhap)}</td>
              <td className={cell}>{show(row.nhipTho)}</td>
              <td className={cell}>{show(row.nhietDo)}</td>
              <td className={`${cell} whitespace-pre-wrap`}>{show(row.ghiChu)}</td>
              <td className={cell}>{show(row.canBo)}</td>
              <td className={cell}>{formatDate(row.ngayKy)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// Bảng dấu hiệu sống CLI-06 của người tham gia đang chọn (chỉ xem)
const MeasurementsCard = ({ subjectRef }: { subjectRef: string }) => {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    measurementsApi.get(subjectRef, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ kind: 'loaded', sheets: data.sheets });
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

      {state.kind === 'loading' && (
        <p role="status" className="text-slate-500">
          Đang tải bảng dấu hiệu sống…
        </p>
      )}

      {state.kind === 'loaded' && state.sheets.length === 0 && (
        <p role="status" className="text-slate-500">
          Chưa có bảng dấu hiệu sống (CLI-06) của người tham gia này.
        </p>
      )}

      {/* PTID trùng: hiện từng phiếu, không gộp */}
      {state.kind === 'loaded' && state.sheets.length > 1 && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          PTID này có {state.sheets.length} bảng CLI-06. Hiển thị tất cả, không gộp.
        </p>
      )}

      {state.kind === 'loaded' &&
        state.sheets.map((sheet, index) => (
          <div key={index} aria-label={`Bảng ${index + 1}`} className={index > 0 ? 'mt-6 border-t border-slate-200 pt-6' : ''}>
            <Sheet rows={sheet.rows} />
          </div>
        ))}

      {state.kind === 'denied' && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-800">
          Tài khoản của bạn không có quyền xem bảng dấu hiệu sống.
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

export default MeasurementsCard;
