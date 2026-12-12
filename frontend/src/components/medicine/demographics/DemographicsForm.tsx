import type { DemographicsItem } from '../../../types/medicine';
import Checkbox from '../shared/Checkbox';
import { QUESTIONS } from './demographicsQuestions';
import { formatDate } from '../shared/format';
import TextField from '../shared/TextField';

type Change = (field: string, value: string | boolean) => void;

// Phiếu DEM-01; có onChange thì sửa được, không thì chỉ xem
const DemographicsForm = ({ item, onChange }: { item: DemographicsItem; onChange?: Change | undefined }) => {
  const set = (field: string) => onChange && ((value: string | boolean) => onChange(field, value));

  return (
    <div className="space-y-5 text-slate-700">
      <p>
        <span className="text-slate-500">1. Tên:</span> <TextField label="Tên" value={item.Ten} onChange={set('Ten')} />
      </p>

      {QUESTIONS.map((question) => (
        <fieldset key={question.title}>
          <legend className="mb-2 font-semibold text-slate-900">{question.title}</legend>
          <div className={`ml-6 grid gap-2 ${question.columns === 2 ? 'sm:grid-cols-2' : ''}`}>
            {question.options.map(({ field, label, detail }) => (
              <div key={field} className="flex flex-wrap items-start gap-2">
                <Checkbox label={label} value={item[field]} onChange={set(field)} />
                {detail && <TextField label={`${label} (ghi rõ)`} value={item[detail]} onChange={set(detail)} />}
              </div>
            ))}
          </div>
        </fieldset>
      ))}

      <p className="flex flex-wrap gap-x-10 border-t border-slate-200 pt-4">
        <span>
          <span className="text-slate-500">Cán bộ:</span> {typeof item.Q_CB === 'string' ? item.Q_CB : '—'}
        </span>
        <span>
          <span className="text-slate-500">Ngày:</span> {formatDate(item.Q_Ngay) ?? '—'}
        </span>
      </p>
    </div>
  );
};

export default DemographicsForm;
