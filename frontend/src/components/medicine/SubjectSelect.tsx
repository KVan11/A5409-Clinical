import type { SubjectCandidate } from '../../types/medicine';

// Ô chọn PTID, giống combo qryUsingPTIDs của Access
const SubjectSelect = ({
  subjects,
  value,
  onChange,
}: {
  subjects: SubjectCandidate[];
  value: string;
  onChange: (subjectRef: string) => void;
}) => (
  <select
    id="ptid-select"
    value={value}
    onChange={(event) => onChange(event.target.value)}
    className="w-full max-w-md rounded-lg border border-slate-200 bg-white px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100"
  >
    <option value="" disabled>
      — Chọn PTID —
    </option>
    {subjects.map((item, index) => (
      // subjectRef có thể trùng (một PTID nhiều dòng)
      <option key={`${item.subjectRef}-${index}`} value={item.subjectRef}>
        {item.ptid ?? '—'} – {item.ten ?? '—'}
      </option>
    ))}
  </select>
);

export default SubjectSelect;
