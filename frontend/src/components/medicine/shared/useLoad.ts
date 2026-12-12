import { useCallback, useEffect, useState } from 'react';
import { describeMedicineError, isMedicineForbidden } from '../../../api/medicineApi';

export type LoadState<T> =
  | { kind: 'loading' }
  | { kind: 'loaded'; data: T }
  | { kind: 'denied' }
  | { kind: 'failure'; message: string };

// Tải dữ liệu từ server. `load` phải giữ nguyên giữa các lần vẽ (dùng useCallback)
const useLoad = <T,>(load: (signal: AbortSignal) => Promise<T>) => {
  const [state, setState] = useState<LoadState<T>>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ kind: 'loaded', data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState(isMedicineForbidden(error) ? { kind: 'denied' } : { kind: 'failure', message: describeMedicineError(error) });
      }
    );
    return () => controller.abort();
  }, [load, attempt]);

  // reload giữ dữ liệu cũ trong lúc tải; retry hiện lại "Đang tải"
  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const retry = () => {
    setState({ kind: 'loading' });
    reload();
  };

  return { state, reload, retry };
};

export default useLoad;
