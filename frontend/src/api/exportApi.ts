import { isAxiosError } from 'axios';
import { InvalidMedicineResponse, protectedGet } from './medicineApi';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const DEFAULT_NAME = 'A5409_VS_01_VisitSchedule.xlsx';

// Lỗi trả về dạng Blob: đọc lại thành JSON để hiện đúng thông báo của server
const decodeBlobError = async (error: unknown) => {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      error.response.data = JSON.parse(await error.response.data.text());
    } catch {
      error.response.data = undefined;
    }
  }
  return error;
};

const fileNameOf = (header: unknown, defaultName: string) => {
  const match = typeof header === 'string' ? /filename="([^"]+)"/.exec(header) : null;
  return match?.[1] ?? defaultName;
};

const downloadXlsx = async (url: string, defaultName: string, signal?: AbortSignal) => {
  let res;
  try {
    res = await protectedGet(url, signal, 'blob');
  } catch (error) {
    throw await decodeBlobError(error);
  }
  const blob = res.data;
  if (!(blob instanceof Blob) || !String(res.headers['content-type']).startsWith(XLSX)) throw new InvalidMedicineResponse();
  return { blob, fileName: fileNameOf(res.headers['content-disposition'], defaultName) };
};

const exportApi = {
  // Tải file Excel lịch hẹn của bệnh nhân
  downloadVisitSchedule: (subjectRef: string, signal?: AbortSignal) =>
    downloadXlsx(`/subjects/${encodeURIComponent(subjectRef)}/exports/visit-schedule`, DEFAULT_NAME, signal),

  // Tải đơn thuốc CLI-18 của tuần đã chọn
  downloadPrescription: (subjectRef: string, weekId: number, signal?: AbortSignal) =>
    downloadXlsx(`/subjects/${encodeURIComponent(subjectRef)}/exports/prescription?week=${weekId}`, 'A5409_CLI_18.xlsx', signal),
};

export default exportApi;
