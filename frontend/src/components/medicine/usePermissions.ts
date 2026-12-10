import { useEffect, useState } from 'react';
import medicineApi from '../../api/medicineApi';

const usePermissions = () => {
  const [allowed, setAllowed] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    medicineApi.checkAccess(controller.signal).then(
      (list) => {
        if (!controller.signal.aborted) setAllowed(list);
      },
      () => {} // lỗi thì cứ ẩn
    );
    return () => controller.abort();
  }, []);

  return (operation: string) => allowed.includes(operation);
};

export default usePermissions;
