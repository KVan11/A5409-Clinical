import { Link } from 'react-router-dom';
import measurementsApi from '../../api/measurementsApi';
import { formatDate } from '../../components/medicine/shared/format';
import LoadStatus from '../../components/medicine/shared/LoadStatus';
import MedicineLayout, { PageTitle } from '../../components/medicine/layout/MedicineLayout';
import useLoad from '../../components/medicine/shared/useLoad';
import type { AllMeasurementRow } from '../../types/medicine';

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

const cell = 'border border-slate-300 px-2 py-1';

// Nút "Xem toàn bộ các dòng của tất cả Dấu hiệu sống" của frmCLI06: bảng CLI-06, chỉ đọc
const AllMeasurements = () => {
  const { state, retry } = useLoad(measurementsApi.getAll);

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Toàn bộ dấu hiệu sống (CLI-06)" description="Tất cả các dòng của bảng CLI-06, chỉ đọc." />

      <Link
        to="/medicine/measurements"
        className="mb-6 inline-block rounded-lg border border-slate-200 bg-white px-4 py-2 text-blue-600 transition hover:bg-blue-50"
      >
        ← Quay lại Dấu hiệu sống
      </Link>

      {state.kind === 'loaded' && state.data.length === 0 && (
        <p role="status" className="text-slate-500">
          Bảng CLI-06 chưa có dòng nào.
        </p>
      )}

      {state.kind === 'loaded' && state.data.length > 0 && (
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
                {state.data.map((row) => (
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
            {state.data.length} dòng.
          </p>
        </>
      )}

      <LoadStatus
        state={state}
        loading="Đang tải bảng CLI-06…"
        denied="Tài khoản của bạn không có quyền xem bảng dấu hiệu sống."
        onRetry={retry}
      />
    </MedicineLayout>
  );
};

export default AllMeasurements;
