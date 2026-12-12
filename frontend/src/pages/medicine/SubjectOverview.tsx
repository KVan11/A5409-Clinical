import { useState } from 'react';
import { useParams } from 'react-router-dom';
import BasicInformationCard from '../../components/medicine/subject/BasicInformationCard';
import DemographicsCard from '../../components/medicine/demographics/DemographicsCard';
import MedicineLayout, { PageTitle } from '../../components/medicine/layout/MedicineLayout';
import SubjectContext from '../../components/medicine/subject/SubjectContext';
import VisitScheduleExportButton from '../../components/medicine/subject/VisitScheduleExportButton';
import usePermissions from '../../components/medicine/shared/usePermissions';

// Chi tiết một người tham gia
const SubjectOverview = () => {
  const { subjectRef = '' } = useParams();
  const can = usePermissions();
  // Tăng lên khi lưu phiếu để thẻ thông tin tải lại tên
  const [version, setVersion] = useState(0);

  return (
    <MedicineLayout>
      <PageTitle section="Lâm sàng" title="Người tham gia" />

      <SubjectContext subjectRef={subjectRef}>
        {(subject) => (
          <div className="space-y-6">
            {/* key: đổi người thì tải lại từ đầu */}
            {can('basicInformation.view') && <BasicInformationCard key={`${subject.subjectRef}-${version}`} subject={subject} />}
            {can('demographics.view') && <DemographicsCard key={`dem01-${subject.subjectRef}`} subjectRef={subject.subjectRef} onSaved={() => setVersion((value) => value + 1)} />}
            {can('export.visitSchedule') && (
              <section aria-labelledby="forms-heading" className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 id="forms-heading" className="mb-4 text-lg font-semibold text-slate-900">
                  Biểu mẫu
                </h2>
                <VisitScheduleExportButton subjectRef={subject.subjectRef} />
              </section>
            )}
          </div>
        )}
      </SubjectContext>
    </MedicineLayout>
  );
};

export default SubjectOverview;
