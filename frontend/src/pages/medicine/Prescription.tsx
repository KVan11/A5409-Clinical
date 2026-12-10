import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import exportApi from '../../api/exportApi';
import { describeMedicineError, isMedicineForbidden, isMedicineNotFound } from '../../api/medicineApi';
import prescriptionApi, { type PrescriptionPreview, type PrescriptionWeek } from '../../api/prescriptionApi';
import searchApi from '../../api/searchApi';
import MedicineLayout, { PageTitle } from '../../components/medicine/MedicineLayout';
import { saveFile } from '../../components/medicine/saveFile';
import usePermissions from '../../components/medicine/usePermissions';
import type { SubjectCandidate } from '../../types/medicine';

type ListState =
  | { kind: 'loading' }
  | { kind: 'loaded'; subjects: SubjectCandidate[]; weeks: PrescriptionWeek[] }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

type PreviewState =
  | { kind: 'loading' }
  | { kind: 'loaded'; preview: PrescriptionPreview }
  | { kind: 'notFound' }
  | { kind: 'failure'; message: string };

type PrintState = { kind: 'idle' } | { kind: 'pending' } | { kind: 'failure'; message: string };

const fieldClass =
  'w-full max-w-md rounded-lg border border-slate-200 bg-white px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100';
const readOnlyClass = 'w-40 rounded-lg border border-slate-200 bg-slate-100 px-4 py-3 text-slate-700';

// Combo Tuần của Access hiện cột TUAN và MoTa
const weekLabel = (week: PrescriptionWeek) =>
  week.moTa && week.moTa !== week.tuan ? `${week.tuan ?? '—'} – ${week.moTa}` : (week.tuan ?? '—');

// Phần form của một người tham gia; đổi PTID thì tạo lại (ô Tuần về trống như Access)
const PrescriptionForm = ({ subjectRef, weeks }: { subjectRef: string; weeks: PrescriptionWeek[] }) => {
  const [weekId, setWeekId] = useState<number | null>(null);
  const [preview, setPreview] = useState<PreviewState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [print, setPrint] = useState<PrintState>({ kind: 'idle' });

  useEffect(() => {
    const controller = new AbortController();
    prescriptionApi.preview(subjectRef, weekId, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setPreview({ kind: 'loaded', preview: data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setPreview(isMedicineNotFound(error) ? { kind: 'notFound' } : { kind: 'failure', message: describeMedicineError(error) });
      }
    );
    return () => controller.abort();
  }, [subjectRef, weekId, attempt]);

  const chooseWeek = (value: string) => {
    setPreview({ kind: 'loading' });
    setPrint({ kind: 'idle' });
    setWeekId(value === '' ? null : Number(value));
  };

  const retry = () => {
    setPreview({ kind: 'loading' });
    setAttempt((value) => value + 1);
  };

  const can = usePermissions();

  const printPrescription = async () => {
    if (weekId === null) return;
    setPrint({ kind: 'pending' });
    try {
      const { blob, fileName } = await exportApi.downloadPrescription(subjectRef, weekId);
      saveFile(blob, fileName);
      setPrint({ kind: 'idle' });
    } catch (error) {
      setPrint({ kind: 'failure', message: describeMedicineError(error) });
    }
  };

  if (preview.kind === 'notFound') {
    return (
      <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-800">
        Không tìm thấy người tham gia.
      </p>
    );
  }

  const loaded = preview.kind === 'loaded' ? preview.preview : null;

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="week-select" className="mb-2 block font-semibold text-slate-900">
          Tuần:
        </label>
        <select id="week-select" value={weekId ?? ''} onChange={(event) => chooseWeek(event.target.value)} className={fieldClass}>
          <option value="">— Chọn tuần —</option>
          {weeks.map((week) => (
            <option key={week.id} value={week.id}>
              {weekLabel(week)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-8">
        <div>
          <label htmlFor="nhom" className="mb-2 block font-semibold text-slate-900">
            Nhóm
          </label>
          <input id="nhom" readOnly disabled value={loaded?.nhom ?? ''} className={readOnlyClass} />
        </div>
        <div>
          <label htmlFor="can-nang" className="mb-2 block font-semibold text-slate-900">
            Cân nặng (trong Dấu hiệu sống)
          </label>
          <span className="flex items-center gap-2">
            <input id="can-nang" readOnly disabled value={loaded?.canNang ?? ''} className={readOnlyClass} />
            kg
          </span>
        </div>
      </div>

      {preview.kind === 'loading' && (
        <p role="status" className="text-slate-500">
          Đang tải thông tin…
        </p>
      )}

      {preview.kind === 'failure' && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg bg-red-50 p-3 text-red-700">
          <span>{preview.message}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {can('export.prescription') && (
          <>
            <button
              type="button"
              onClick={printPrescription}
              disabled={weekId === null || print.kind === 'pending'}
              className="rounded-lg bg-green-600 px-4 py-2 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {print.kind === 'pending' ? 'Đang tạo file…' : 'In Đơn thuốc nghiên cứu lâm sàng'}
            </button>
            {weekId === null && <span className="text-sm text-slate-500">Chọn tuần để in.</span>}
          </>
        )}
        {print.kind === 'failure' && (
          <p role="alert" className="text-sm text-red-700">
            {print.message}
          </p>
        )}
      </div>
    </div>
  );
};

// Form CLI-18: Đơn thuốc (frmCLI18)
const Prescription = () => {
  const { subjectRef = '' } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState<ListState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([searchApi.listSubjects(controller.signal), prescriptionApi.listWeeks(controller.signal)]).then(
      ([subjects, weeks]) => {
        if (!controller.signal.aborted) setList({ kind: 'loaded', subjects, weeks });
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
      <PageTitle section="Lâm sàng" title="Đơn thuốc (CLI-18)" description="Chọn PTID và tuần rồi in đơn thuốc nghiên cứu lâm sàng." />

      {list.kind === 'loading' && (
        <p role="status" className="text-slate-500">
          Đang tải danh sách…
        </p>
      )}

      {list.kind === 'denied' && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-800">
          Tài khoản của bạn không có quyền dùng form đơn thuốc.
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
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">CLI-18: ĐƠN THUỐC</h2>
          <div>
            <label htmlFor="ptid-select" className="mb-2 block font-semibold text-slate-900">
              PTID:
            </label>
            <select
              id="ptid-select"
              value={subjectRef}
              onChange={(event) => navigate(`/medicine/prescription/${event.target.value}`)}
              className={fieldClass}
            >
              <option value="" disabled>
                — Chọn PTID —
              </option>
              {list.subjects.map((item, index) => (
                // subjectRef có thể trùng (một PTID nhiều dòng)
                <option key={`${item.subjectRef}-${index}`} value={item.subjectRef}>
                  {item.ptid ?? '—'} – {item.ten ?? '—'}
                </option>
              ))}
            </select>
          </div>

          {subjectRef !== '' && <PrescriptionForm key={subjectRef} subjectRef={subjectRef} weeks={list.weeks} />}
        </section>
      )}
    </MedicineLayout>
  );
};

export default Prescription;
