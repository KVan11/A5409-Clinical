import { InvalidMedicineResponse, protectedGet } from './medicineApi';

// Gọi API form đơn thuốc CLI-18

export interface PrescriptionWeek {
  id: number;
  tuan: string | null;
  moTa: string | null;
}

export interface PrescriptionPreview {
  nhom: string | null;
  canNang: number | null;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isStringOrNull = (value: unknown) => value === null || typeof value === 'string';

const isWeek = (value: unknown): value is PrescriptionWeek =>
  isObject(value) && typeof value.id === 'number' && isStringOrNull(value.tuan) && isStringOrNull(value.moTa);

const prescriptionApi = {
  // Danh sách combo Tuần
  listWeeks: async (signal?: AbortSignal): Promise<PrescriptionWeek[]> => {
    const res = await protectedGet('/prescription/weeks', signal);
    const items = isObject(res.data) ? res.data.items : undefined;
    if (!Array.isArray(items) || !items.every(isWeek)) throw new InvalidMedicineResponse();
    return items.map(({ id, tuan, moTa }) => ({ id, tuan, moTa }));
  },

  // Ô Nhóm và Cân nặng của form
  preview: async (subjectRef: string, weekId: number | null, signal?: AbortSignal): Promise<PrescriptionPreview> => {
    const query = weekId === null ? '' : `?week=${weekId}`;
    const res = await protectedGet(`/subjects/${encodeURIComponent(subjectRef)}/prescription${query}`, signal);
    const data = res.data;
    // Phải đúng người đã yêu cầu
    if (
      !isObject(data) ||
      data.subjectRef !== subjectRef ||
      !isStringOrNull(data.nhom) ||
      !(data.canNang === null || typeof data.canNang === 'number')
    ) {
      throw new InvalidMedicineResponse();
    }
    return { nhom: data.nhom as string | null, canNang: data.canNang as number | null };
  },
};

export default prescriptionApi;
