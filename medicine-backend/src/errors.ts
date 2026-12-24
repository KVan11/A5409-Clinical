// Lỗi trả cho trình duyệt dạng { error: { code, message } }. Lỗi gốc chỉ giữ trong `cause`, không gửi đi.

export interface ErrorBody {
  error: { code: string; message: string; log?: string };
}

export class AppError extends Error {
  status: number;
  code: string;
  log: string | undefined; // output của tiến trình xuất file, gửi kèm để hiện trên giao diện

  constructor(status: number, code: string, message: string, options?: { cause?: unknown; log?: string | undefined }) {
    super(message, options);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.log = options?.log;
  }
}

// Chưa đăng nhập hoặc token sai/hết hạn
export const unauthenticated = () =>
  new AppError(401, 'MEDICINE_UNAUTHENTICATED', 'Bạn cần đăng nhập để dùng chức năng này.');

export const forbidden = () => new AppError(403, 'MEDICINE_FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');

export const notFound = () => new AppError(404, 'NOT_FOUND', 'Không tìm thấy API.');

// subjectRef sai dạng hoặc không tồn tại đều trả như nhau
export const subjectNotFound = () => new AppError(404, 'MEDICINE_SUBJECT_NOT_FOUND', 'Không tìm thấy bệnh nhân.');

export const invalidRequest = (message: string) => new AppError(400, 'MEDICINE_INVALID_REQUEST', message);

// Thiếu dữ liệu để in, giống thông báo của Access (vd. "PTID ... chưa có SID!")
export const exportNotReady = (message: string) => new AppError(422, 'MEDICINE_EXPORT_NOT_READY', message);

export const exportFailed = (cause?: unknown, log?: string) =>
  new AppError(500, 'MEDICINE_EXPORT_FAILED', 'Không tạo được file Excel.', { cause, log });

export const databaseUnavailable = (cause?: unknown) =>
  new AppError(503, 'MEDICINE_DB_UNAVAILABLE', 'Không kết nối được cơ sở dữ liệu Medicine.', { cause });

// Lỗi không phải AppError → 500 chung chung
export const toErrorResponse = (error: unknown): { status: number; body: ErrorBody } => {
  if (error instanceof AppError) {
    const log = error.log === undefined ? {} : { log: error.log };
    return { status: error.status, body: { error: { code: error.code, message: error.message, ...log } } };
  }
  return {
    status: 500,
    body: { error: { code: 'INTERNAL_ERROR', message: 'Đã xảy ra lỗi hệ thống.' } },
  };
};

// Chỉ lấy mã lỗi (vd. ECONNREFUSED) để ghi log; thông báo có thể chứa mật khẩu
export const errorCode = (error: unknown): string | undefined => {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
};
