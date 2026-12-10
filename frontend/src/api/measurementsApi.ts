import type { AllMeasurementRow, Measurement, Measurements } from '../types/medicine';
import { InvalidMedicineResponse, protectedGet } from './medicineApi';

// Gọi API bảng dấu hiệu sống CLI-06

const TEXT_FIELDS = ['tuan', 'huyetAp', 'phuongPhap', 'ghiChu', 'canBo'] as const;
const NUMBER_FIELDS = ['canNang', 'chieuCao', 'nhipTim', 'nhipTho', 'nhietDo'] as const;
const DATE_FIELDS = ['ngay', 'ngayKy'] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isStringOrNull = (value: unknown) => value === null || typeof value === 'string';

const isMeasurement = (value: unknown): value is Measurement =>
  isObject(value) &&
  TEXT_FIELDS.every((field) => isStringOrNull(value[field])) &&
  NUMBER_FIELDS.every((field) => value[field] === null || typeof value[field] === 'number') &&
  DATE_FIELDS.every((field) => value[field] === null || (typeof value[field] === 'string' && DATE.test(value[field])));

const isAllRow = (value: unknown): value is AllMeasurementRow =>
  isObject(value) &&
  typeof value.id === 'number' &&
  (value.aid === null || typeof value.aid === 'number') &&
  isStringOrNull(value.ptid) &&
  isMeasurement(value);

const isSheet = (value: unknown): value is { rows: Measurement[] } =>
  isObject(value) && Array.isArray(value.rows) && value.rows.every(isMeasurement);

// Chỉ giữ các trường đã duyệt
const toMeasurement = (row: Measurement): Measurement => ({
  ...(typeof row.id === 'number' ? { id: row.id } : {}),
  tuan: row.tuan,
  ngay: row.ngay,
  canNang: row.canNang,
  chieuCao: row.chieuCao,
  nhipTim: row.nhipTim,
  huyetAp: row.huyetAp,
  phuongPhap: row.phuongPhap,
  nhipTho: row.nhipTho,
  nhietDo: row.nhietDo,
  ghiChu: row.ghiChu,
  canBo: row.canBo,
  ngayKy: row.ngayKy,
});

const measurementsApi = {
  get: async (subjectRef: string, signal?: AbortSignal): Promise<Measurements> => {
    const res = await protectedGet(`/subjects/${encodeURIComponent(subjectRef)}/measurements`, signal);
    const data = res.data;

    // Phải đúng người đã yêu cầu
    if (!isObject(data) || data.subjectRef !== subjectRef || !isStringOrNull(data.ptid)) {
      throw new InvalidMedicineResponse();
    }
    const sheets = data.sheets;
    if (!Array.isArray(sheets) || !sheets.every(isSheet)) {
      throw new InvalidMedicineResponse();
    }

    return {
      subjectRef,
      ptid: data.ptid as string | null,
      sheets: sheets.map((sheet) => ({ rows: sheet.rows.map(toMeasurement) })),
    };
  },

  // Toàn bộ bảng CLI-06 (nút "Xem toàn bộ")
  getAll: async (signal?: AbortSignal): Promise<AllMeasurementRow[]> => {
    const res = await protectedGet('/measurements/all', signal);
    const rows = isObject(res.data) ? res.data.rows : undefined;
    if (!Array.isArray(rows) || !rows.every(isAllRow)) throw new InvalidMedicineResponse();
    return rows.map((row) => ({ id: row.id, aid: row.aid, ptid: row.ptid, ...toMeasurement(row) }));
  },
};

export default measurementsApi;
