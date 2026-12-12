import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import basicInformationApi from '../../../api/basicInformationApi';
import type { SubjectOverview } from '../../../types/medicine';
import LoadStatus from '../shared/LoadStatus';
import useLoad from '../shared/useLoad';

const Row = ({ label, value, testId }: { label: string; value: string | null; testId?: string }) => (
  <>
    <dt className="text-slate-500">{label}</dt>
    <dd data-testid={testId} className="whitespace-pre-wrap wrap-break-word text-slate-900">
      {value ?? '—'}
    </dd>
  </>
);

// Thông tin cơ bản của người tham gia đang chọn
const BasicInformationCard = ({ subject }: { subject: SubjectOverview }) => {
  const load = useCallback((signal: AbortSignal) => basicInformationApi.get(subject.subjectRef, signal), [subject.subjectRef]);
  const { state, retry } = useLoad(load);

  const grid = 'grid grid-cols-2 gap-x-6 gap-y-3';

  return (
    <section aria-labelledby="basic-info-heading" className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 id="basic-info-heading" className="mb-4 text-lg font-semibold text-slate-900">
        Thông tin người tham gia
      </h2>

      <dl className={grid}>
        <Row label="PTID" value={subject.ptid} testId="selected-ptid" />
      </dl>

      {state.kind === 'loaded' && state.data.items.length === 0 && (
        <p role="status" className="mt-4 text-slate-500">
          Chưa có thông tin cư trú (DEM-02a) của người tham gia này.
        </p>
      )}

      {/* PTID trùng: hiện từng dòng, không gộp */}
      {state.kind === 'loaded' && state.data.items.length > 1 && (
        <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          PTID này có {state.data.items.length} dòng thông tin cư trú (DEM-02a). Hiển thị tất cả, không gộp.
        </p>
      )}

      {state.kind === 'loaded' &&
        state.data.items.map((item, index) => (
          <dl key={index} aria-label={`Dòng ${index + 1}`} className={`${grid} mt-3`}>
            <Row label="Họ tên" value={item.ten} />
          </dl>
        ))}

      <LoadStatus
        state={state}
        loading="Đang tải thông tin cơ bản…"
        denied="Tài khoản của bạn không có quyền xem thông tin cơ bản."
        onRetry={retry}
        className="mt-4"
      />

      <Link
        to="/medicine/subjects"
        className="mt-6 inline-block rounded-lg border border-slate-200 bg-white px-4 py-2 text-blue-600 transition hover:bg-blue-50"
      >
        ← Quay lại danh sách
      </Link>
    </section>
  );
};

export default BasicInformationCard;
