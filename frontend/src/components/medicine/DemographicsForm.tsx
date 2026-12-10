import type { DemographicsItem } from '../../types/medicine';
import Checkbox from './Checkbox';
import { formatDate } from './format';
import TextField from './TextField';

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
