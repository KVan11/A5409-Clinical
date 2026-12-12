import medicineApi from '../../api/medicineApi';
import LoadStatus from '../../components/medicine/shared/LoadStatus';
import MedicineLayout from '../../components/medicine/layout/MedicineLayout';
import useLoad from '../../components/medicine/shared/useLoad';

// Khu vực Medicine: chỉ hiện khi có quyền
const MedicineWorkspace = () => {
  const { state, retry } = useLoad(medicineApi.checkAccess);

  return (
    <MedicineLayout>
      <h1 className="mb-4 text-3xl font-bold text-slate-900">Khu vực làm việc</h1>

      <LoadStatus
        state={state}
        loading="Đang kiểm tra quyền truy cập…"
        denied="Tài khoản của bạn không có quyền vào khu vực Medicine."
        onRetry={retry}
      />
    </MedicineLayout>
  );
};

export default MedicineWorkspace;
