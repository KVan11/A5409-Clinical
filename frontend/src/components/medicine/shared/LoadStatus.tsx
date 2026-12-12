import type { LoadState } from './useLoad';

// Ô đỏ báo lỗi có nút Thử lại
export const ErrorRetry = ({ message, onRetry, className = '' }: { message: string; onRetry: () => void; className?: string }) => (
  <div role="alert" className={`flex items-center justify-between gap-4 rounded-lg bg-red-50 p-3 text-red-700 ${className}`}>
    <span>{message}</span>
    <button type="button" onClick={onRetry} className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700">
      Thử lại
    </button>
  </div>
);

// Đang tải, không có quyền hoặc lỗi; tải xong thì không hiện gì
const LoadStatus = ({
  state,
  loading,
  denied,
  onRetry,
  className = '',
}: {
  state: LoadState<unknown>;
  loading: string;
  denied: string;
  onRetry: () => void;
  className?: string;
}) => {
  if (state.kind === 'loading') {
    return (
      <p role="status" className={`text-slate-500 ${className}`}>
        {loading}
      </p>
    );
  }
  if (state.kind === 'denied') {
    return (
      <p role="alert" className={`rounded-lg bg-amber-50 p-3 text-amber-800 ${className}`}>
        {denied}
      </p>
    );
  }
  if (state.kind === 'failure') return <ErrorRetry message={state.message} onRetry={onRetry} className={className} />;
  return null;
};

export default LoadStatus;
