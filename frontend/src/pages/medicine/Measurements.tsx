import { Link, useNavigate, useParams } from 'react-router-dom';
import searchApi from '../../api/searchApi';
import LoadStatus from '../../components/medicine/LoadStatus';
import MeasurementsCard from '../../components/medicine/MeasurementsCard';
import MedicineLayout, { PageTitle } from '../../components/medicine/MedicineLayout';
import SubjectContext from '../../components/medicine/SubjectContext';
import SubjectSelect from '../../components/medicine/SubjectSelect';
import useLoad from '../../components/medicine/useLoad';

// Form Dấu hiệu sống (frmCLI06): chọn PTID rồi xem bảng
const Measurements = () => {
  const { subjectRef = '' } = useParams();
  const navigate = useNavigate();
  // Danh sách PTID để chọn
  const { state, retry } = useLoad(searchApi.listSubjects);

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

        <LoadStatus
          state={state}
          loading="Đang tải danh sách PTID…"
          denied="Tài khoản của bạn không có quyền xem danh sách người tham gia."
          onRetry={retry}
        />

        {state.kind === 'loaded' && (
          <SubjectSelect subjects={state.data} value={subjectRef} onChange={(ref) => navigate(`/medicine/measurements/${ref}`)} />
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
