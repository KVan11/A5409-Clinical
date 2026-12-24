// Khung hiện output của tiến trình xuất file, để debug
const ExportLog = ({ log }: { log: string }) =>
  log === '' ? null : (
    <section aria-label="Thông tin quá trình xuất" className="w-full">
      <h3 className="mb-1 text-sm font-semibold text-slate-700">Thông tin quá trình xuất</h3>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs text-slate-100">
        {log}
      </pre>
    </section>
  );

export default ExportLog;
