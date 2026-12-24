import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import exportApi, { exportLogOf } from '../../api/exportApi';
import { describeMedicineError, isMedicineNotFound } from '../../api/medicineApi';
import prescriptionApi, { type PrescriptionPreview, type PrescriptionWeek } from '../../api/prescriptionApi';
import searchApi from '../../api/searchApi';
import ExportLog from '../../components/medicine/shared/ExportLog';
import LoadStatus, { ErrorRetry } from '../../components/medicine/shared/LoadStatus';
import MedicineLayout, { PageTitle } from '../../components/medicine/layout/MedicineLayout';
import { saveFile } from '../../components/medicine/shared/saveFile';
import SubjectSelect from '../../components/medicine/subject/SubjectSelect';
import useLoad from '../../components/medicine/shared/useLoad';
import usePermissions from '../../components/medicine/shared/usePermissions';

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
  const [log, setLog] = useState('');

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
    setLog('');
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
    setLog('');
    try {
      const { blob, fileName, log: processLog } = await exportApi.downloadPrescription(subjectRef, weekId);
      saveFile(blob, fileName);
      setLog(processLog);
      setPrint({ kind: 'idle' });
    } catch (error) {
      setLog(exportLogOf(error));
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
        <label htmlFor="week-select" className="mb-2 block w-fit font-semibold text-slate-900">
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
          <label htmlFor="nhom" className="mb-2 block w-fit font-semibold text-slate-900">
            Nhóm
          </label>
          <input id="nhom" readOnly disabled value={loaded?.nhom ?? ''} className={readOnlyClass} />
        </div>
        <div>
          <label htmlFor="can-nang" className="mb-2 block w-fit font-semibold text-slate-900">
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

      {preview.kind === 'failure' && <ErrorRetry message={preview.message} onRetry={retry} />}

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
      <ExportLog log={log} />
    </div>
  );
};

// Form CLI-18: Đơn thuốc (frmCLI18)
const Prescription = () => {
  const { subjectRef = '' } = useParams();
  const navigate = useNavigate();
  const load = useCallback(async (signal: AbortSignal) => {
    const [subjects, weeks] = await Promise.all([searchApi.listSubjects(signal), prescriptionApi.listWeeks(signal)]);
    return { subjects, weeks };
  }, []);
  const { state, retry } = useLoad(load);

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Đơn thuốc (CLI-18)" description="Chọn PTID và tuần rồi in đơn thuốc nghiên cứu lâm sàng." />

      <LoadStatus
        state={state}
        loading="Đang tải danh sách…"
        denied="Tài khoản của bạn không có quyền dùng form đơn thuốc."
        onRetry={retry}
      />

      {state.kind === 'loaded' && (
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">CLI-18: ĐƠN THUỐC</h2>
          <div>
            <SubjectSelect subjects={state.data.subjects} value={subjectRef} onChange={(ref) => navigate(`/medicine/prescription/${ref}`)} />
          </div>

          {subjectRef !== '' && <PrescriptionForm key={subjectRef} subjectRef={subjectRef} weeks={state.data.weeks} />}
        </section>
      )}
    </MedicineLayout>
  );
};

export default Prescription;
