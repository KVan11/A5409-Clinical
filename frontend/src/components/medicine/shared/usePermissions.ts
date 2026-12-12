import { useEffect, useState } from 'react';
import { getAccessToken } from '../../../api/authStorage';
import medicineApi from '../../../api/medicineApi';

// Nhớ quyền theo token để mọi nơi dùng chung; đăng nhập lại thì token đổi, hỏi lại
let cache: { token: string; request: Promise<string[]>; list?: string[] } | null = null;

const loadPermissions = () => {
  const token = getAccessToken();
  if (token && cache?.token === token) return cache.request;

  const request = medicineApi.checkAccess();
  if (token) {
    const entry: NonNullable<typeof cache> = { token, request };
    cache = entry;
    request.then(
      (list) => (entry.list = list),
      () => {
        if (cache === entry) cache = null; // lỗi thì lần sau hỏi lại
      }
    );
  }
  return request;
};

const usePermissions = () => {
  // Đã hỏi rồi thì có ngay, menu không bị trống
  const [allowed, setAllowed] = useState<string[]>(() => (cache?.token === getAccessToken() ? (cache?.list ?? []) : []));

  useEffect(() => {
    let active = true;
    loadPermissions().then(
      (list) => {
        if (active) setAllowed(list);
      },
      () => {} // lỗi thì cứ ẩn
    );
    return () => {
      active = false;
    };
  }, []);

  return (operation: string) => allowed.includes(operation);
};

export default usePermissions;
