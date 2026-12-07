import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import measurementsApi from '../../api/measurementsApi';
import { describeMedicineError, isMedicineForbidden } from '../../api/medicineApi';
import MedicineLayout, { PageTitle } from '../../components/medicine/MedicineLayout';
import type { AllMeasurementRow } from '../../types/medicine';

type State =
  | { kind: 'loading' }
  | { kind: 'loaded'; rows: AllMeasurementRow[] }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

// Tiêu đề là tên cột của bảng CLI-06, như khi Access mở bảng
const COLUMNS: { label: string; value: (row: AllMeasurementRow) => string | number | null }[] = [
  { label: 'ID', value: (row) => row.id },
  { label: 'AID', value: (row) => row.aid },
  { label: 'PTID', value: (row) => row.ptid },
  { label: 'Tuan', value: (row) => row.tuan },
  { label: 'Ngay', value: (row) => formatDate(row.ngay) },
  { label: 'CanNang', value: (row) => row.canNang },
  { label: 'ChieuCao', value: (row) => row.chieuCao },
  { label: 'NhipTim', value: (row) => row.nhipTim },
  { label: 'HuyetAp', value: (row) => row.huyetAp },
  { label: 'PhuongPhap', value: (row) => row.phuongPhap },
  { label: 'NhipTho', value: (row) => row.nhipTho },
  { label: 'NhietDo', value: (row) => row.nhietDo },
  { label: 'GhiChu', value: (row) => row.ghiChu },
  { label: 'CanBo', value: (row) => row.canBo },
  { label: 'NgayKy', value: (row) => formatDate(row.ngayKy) },
];

// 'YYYY-MM-DD' → 'dd/mm/yyyy'
function formatDate(value: string | null) {
  if (value === null) return null;
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

const cell = 'border border-slate-300 px-2 py-1';

// Nút "Xem toàn bộ các dòng của tất cả Dấu hiệu sống" của frmCLI06: bảng CLI-06, chỉ đọc
const AllMeasurements = () => {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    measurementsApi.getAll(controller.signal).then(
      (rows) => {
        if (!controller.signal.aborted) setState({ kind: 'loaded', rows });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState(isMedicineForbidden(error) ? { kind: 'denied' } : { kind: 'failure', message: describeMedicineError(error) });
      }
    );
    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setState({ kind: 'loading' });
    setAttempt((value) => value + 1);
  };

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Toàn bộ dấu hiệu sống (CLI-06)" description="Tất cả các dòng của bảng CLI-06, chỉ đọc." />

      <Link
        to="/medicine/measurements"
        className="mb-6 inline-block rounded-lg border border-slate-200 bg-white px-4 py-2 text-blue-600 transition hover:bg-blue-50"
      >
        ← Quay lại Dấu hiệu sống
      </Link>

      {state.kind === 'loading' && (
        <p role="status" className="text-slate-500">
          Đang tải bảng CLI-06…
        </p>
      )}

      {state.kind === 'loaded' && state.rows.length === 0 && (
        <p role="status" className="text-slate-500">
          Bảng CLI-06 chưa có dòng nào.
        </p>
      )}

      {state.kind === 'loaded' && state.rows.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="border-collapse text-left text-sm text-slate-800">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  {COLUMNS.map((column) => (
                    <th key={column.label} scope="col" className={`${cell} font-medium`}>
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.rows.map((row) => (
                  <tr key={row.id}>
                    {COLUMNS.map((column) => (
                      <td key={column.label} className={`${cell} whitespace-pre-wrap`}>
                        {column.value(row) ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p role="status" className="mt-4 text-sm text-slate-500">
            {state.rows.length} dòng.
          </p>
        </>
      )}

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
    </MedicineLayout>
  );
};

export default AllMeasurements;
