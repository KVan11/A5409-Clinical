import type { Demographics, DemographicsItem } from '../types/medicine';
import { InvalidMedicineResponse, protectedGet } from './medicineApi';

// Gọi API phiếu nhân khẩu học DEM-01

export const TEXT_FIELDS = ['Ten', 'DanToc_CuThe', 'ChungToc_CuThe', 'GTTN_Khac_GhiRo', 'Q_CB'];
export const DATE_FIELD = 'Q_Ngay';
export const CHECKBOX_FIELDS = [
  'DanToc_Kinh',
  'DanToc_Khac',
  'DanToc_KhongBiet',
  'DanToc_KhongNoi',
  'ChungToc_ChauA',
  'ChungToc_Khac',
  'ChungToc_KhongBiet',
  'ChungToc_KhongNoi',
  'GTSinhHoc_Nam',
  'GTSinhHoc_Nu',
  'GTSinhHoc_KhongBiet',
  'GTTN_Nam',
  'GTTN_Nu',
  'GTTN_NuChuyenGioi',
  'GTTN_NamChuyenGioi',
  'GTTN_Queer',
  'GTTN_ThayDoi',
  'GTTN_Khac',
  'GTTN_KhongNoi',
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isStringOrNull = (value: unknown) => value === null || typeof value === 'string';
const isBooleanOrNull = (value: unknown) => value === null || typeof value === 'boolean';

const isItem = (value: unknown): value is DemographicsItem =>
  isObject(value) &&
  TEXT_FIELDS.every((field) => isStringOrNull(value[field])) &&
  CHECKBOX_FIELDS.every((field) => isBooleanOrNull(value[field])) &&
  (value[DATE_FIELD] === null || (typeof value[DATE_FIELD] === 'string' && DATE.test(value[DATE_FIELD])));

// Chỉ giữ các ô của phiếu
const toItem = (item: DemographicsItem): DemographicsItem =>
  Object.fromEntries([...TEXT_FIELDS, ...CHECKBOX_FIELDS, DATE_FIELD].map((field) => [field, item[field] ?? null]));

const demographicsApi = {
  get: async (subjectRef: string, signal?: AbortSignal): Promise<Demographics> => {
    const res = await protectedGet(`/subjects/${encodeURIComponent(subjectRef)}/demographics`, signal);
    const data = res.data;

    // Phải đúng người đã yêu cầu
    if (!isObject(data) || data.subjectRef !== subjectRef || !isStringOrNull(data.ptid)) {
      throw new InvalidMedicineResponse();
    }
    const items = data.items;
    if (!Array.isArray(items) || !items.every(isItem)) {
      throw new InvalidMedicineResponse();
    }

    return { subjectRef, ptid: data.ptid as string | null, items: items.map(toItem) };
  },
};

export default demographicsApi;
