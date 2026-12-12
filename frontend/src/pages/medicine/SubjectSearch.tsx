import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import searchApi from '../../api/searchApi';
import LoadStatus from '../../components/medicine/shared/LoadStatus';
import SearchBox from '../../components/medicine/shared/SearchBox';
import { containsText } from '../../components/medicine/shared/textMatch';
import useLoad from '../../components/medicine/shared/useLoad';
import MedicineLayout, { PageTitle } from '../../components/medicine/layout/MedicineLayout';
import type { SubjectCandidate } from '../../types/medicine';

// Danh sách người tham gia
const SubjectSearch = () => {
  const navigate = useNavigate();
  const { state, retry } = useLoad(searchApi.listSubjects);
  const [filterText, setFilterText] = useState('');

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Người tham gia" />

      <LoadStatus
        state={state}
        loading="Đang tải danh sách người tham gia…"
        denied="Tài khoản của bạn không có quyền xem danh sách người tham gia."
        onRetry={retry}
      />

      {state.kind === 'loaded' && state.data.length === 0 && (
        <p role="status" className="rounded-xl bg-white p-4 text-slate-600">
          Chưa có người tham gia nào.
        </p>
      )}

      {state.kind === 'loaded' && state.data.length > 0 && (
        <SubjectTable
          items={state.data}
          filterText={filterText}
          onFilterChange={setFilterText}
          // PTID hoặc tên chứa phần đã gõ
          visible={state.data.filter(
            (item) => filterText.trim() === '' || containsText(item.ptid, filterText) || containsText(item.ten, filterText)
          )}
          onSelect={(subjectRef) => navigate(`/medicine/subjects/${subjectRef}`)}
        />
      )}
    </MedicineLayout>
  );
};

interface SubjectTableProps {
  items: SubjectCandidate[];
  visible: SubjectCandidate[];
  filterText: string;
  onFilterChange: (value: string) => void;
  onSelect: (subjectRef: string) => void;
}

const SubjectTable = ({ items, visible, filterText, onFilterChange, onSelect }: SubjectTableProps) => (
  <>
    <SearchBox
      label="Tìm kiếm"
      value={filterText}
      onChange={onFilterChange}
      placeholder="Gõ PTID hoặc tên"
      noMatch={visible.length === 0 && 'Không có người tham gia nào khớp.'}
    />

    {visible.length > 0 && (
      <>
        {/* table-fixed: cột không co giãn theo nội dung khi lọc */}
        <table className="w-full table-fixed text-left text-slate-800">
          <thead className="bg-white text-slate-600">
            <tr>
              <th scope="col" className="w-2/5 px-4 py-3 font-medium">PTID</th>
              <th scope="col" className="px-4 py-3 font-medium">Họ tên</th>
              <th scope="col" className="w-40 px-4 py-3 font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 border-b border-slate-200">
            {visible.map((item, index) => (
              // subjectRef có thể trùng (một PTID nhiều dòng)
              <tr key={`${item.subjectRef}-${index}`}>
                {/* Giữ nguyên khoảng trắng của PTID */}
                <td className="whitespace-pre px-4 py-4">{item.ptid ?? '—'}</td>
                <td className="px-4 py-4">{item.ten ?? '—'}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onSelect(item.subjectRef)}
                    aria-label={`Xem ${item.ptid ?? 'người tham gia không có PTID'}`}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-blue-600 transition hover:bg-blue-50"
                  >
                    Xem
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p role="status" className="mt-4 text-sm text-slate-500">
          Hiển thị {visible.length} / {items.length} người tham gia.
        </p>
      </>
    )}
  </>
);

export default SubjectSearch;
