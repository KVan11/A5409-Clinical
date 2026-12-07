import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { describeMedicineError, isMedicineForbidden } from '../../api/medicineApi';
import searchApi from '../../api/searchApi';
import MeasurementsCard from '../../components/medicine/MeasurementsCard';
import MedicineLayout, { PageTitle } from '../../components/medicine/MedicineLayout';
import SubjectContext from '../../components/medicine/SubjectContext';
import type { SubjectCandidate } from '../../types/medicine';

type ListState =
  | { kind: 'loading' }
  | { kind: 'loaded'; items: SubjectCandidate[] }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

// Form Dấu hiệu sống (frmCLI06): chọn PTID rồi xem bảng
const Measurements = () => {
  const { subjectRef = '' } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState<ListState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // Danh sách PTID để chọn, giống combo qryUsingPTIDs của Access
  useEffect(() => {
    const controller = new AbortController();
    searchApi.listSubjects(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setList({ kind: 'loaded', items });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setList(isMedicineForbidden(error) ? { kind: 'denied' } : { kind: 'failure', message: describeMedicineError(error) });
      }
    );
    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setList({ kind: 'loading' });
    setAttempt((value) => value + 1);
  };

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Dấu hiệu sống (CLI-06)" description="Chọn PTID để xem bảng dấu hiệu sống." />

      {/* Nút giống frmCLI06 */}
      <Link
        to="/medicine/measurements/all"
        className="mb-6 inline-block rounded-lg border border-slate-200 bg-white px-4 py-2 text-blue-600 transition hover:bg-blue-50"
      >
        Xem toàn bộ các dòng của tất cả Dấu hiệu sống
      </Link>

      <div className="mb-6">
        <label htmlFor="ptid-select" className="mb-2 block font-semibold text-slate-900">
          PTID:
        </label>

        {list.kind === 'loading' && (
          <p role="status" className="text-slate-500">
            Đang tải danh sách PTID…
          </p>
        )}

        {list.kind === 'denied' && (
          <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-800">
            Tài khoản của bạn không có quyền xem danh sách người tham gia.
          </p>
        )}

        {list.kind === 'failure' && (
          <div role="alert" className="flex items-center justify-between gap-4 rounded-lg bg-red-50 p-3 text-red-700">
            <span>{list.message}</span>
            <button
              type="button"
              onClick={retry}
              className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700"
            >
              Thử lại
            </button>
          </div>
        )}

        {list.kind === 'loaded' && (
          <select
            id="ptid-select"
            value={subjectRef}
            onChange={(event) => navigate(`/medicine/measurements/${event.target.value}`)}
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100"
          >
            <option value="" disabled>
              — Chọn PTID —
            </option>
            {list.items.map((item, index) => (
              // subjectRef có thể trùng (một PTID nhiều dòng)
              <option key={`${item.subjectRef}-${index}`} value={item.subjectRef}>
                {item.ptid ?? '—'} – {item.ten ?? '—'}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Mở thẳng đường dẫn vẫn hỏi lại server người tham gia này */}
      {subjectRef !== '' && (
        <SubjectContext subjectRef={subjectRef}>
          {(subject) => <MeasurementsCard key={subject.subjectRef} subjectRef={subject.subjectRef} />}
        </SubjectContext>
      )}
    </MedicineLayout>
  );
};

export default Measurements;
