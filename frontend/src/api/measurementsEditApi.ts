import { isAxiosError } from 'axios';
import { getAccessToken } from './authStorage';
import { refreshAccessToken } from './axiosClient';
import { InvalidMedicineResponse, medicineClient, protectedGet } from './medicineApi';

export type FieldValue = string | number | null;
export type EditableRow = { id: number } & Record<string, FieldValue>;

const url = (subjectRef: string) => `/subjects/${encodeURIComponent(subjectRef)}/measurements`;

// Gửi kèm token; hết hạn thì làm mới và gửi lại một lần
export const withToken = async (send: (headers: { Authorization: string }) => Promise<unknown>) => {
  try {
    await send({ Authorization: `Bearer ${getAccessToken()}` });
  } catch (error) {
    if (!isAxiosError(error) || error.response?.status !== 401) throw error;
    await send({ Authorization: `Bearer ${await refreshAccessToken()}` });
  }
};

const measurementsEditApi = {
  list: async (subjectRef: string, signal?: AbortSignal) => {
    const res = await protectedGet(`${url(subjectRef)}/editable`, signal);
    const data = res.data as { editable?: unknown; rows?: unknown; sheetIds?: unknown } | null;
    if (typeof data?.editable !== 'boolean' || !Array.isArray(data.rows) || !Array.isArray(data.sheetIds)) throw new InvalidMedicineResponse();
    return { editable: data.editable, rows: data.rows as EditableRow[], sheetIds: data.sheetIds as number[] };
  },

  add: (subjectRef: string, sheetId: number, values: Record<string, FieldValue>) =>
    withToken((headers) => medicineClient.post(url(subjectRef), { sheetId, values }, { headers })),

  update: (subjectRef: string, rowId: number, changes: Record<string, FieldValue>) =>
    withToken((headers) => medicineClient.patch(`${url(subjectRef)}/${rowId}`, changes, { headers })),

  remove: (subjectRef: string, rowId: number) =>
    withToken((headers) => medicineClient.delete(`${url(subjectRef)}/${rowId}`, { headers })),
};

export default measurementsEditApi;
