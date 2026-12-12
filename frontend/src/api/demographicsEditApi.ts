import { InvalidMedicineResponse, medicineClient, protectedGet } from './medicineApi';
import { withToken } from './measurementsEditApi';

export type FormValues = Record<string, string | boolean | null>;

const url = (subjectRef: string) => `/subjects/${encodeURIComponent(subjectRef)}/demographics`;

const demographicsEditApi = {
  // ids cùng thứ tự với các phiếu đang hiện
  list: async (subjectRef: string, signal?: AbortSignal) => {
    const res = await protectedGet(`${url(subjectRef)}/editable`, signal);
    const data = res.data as { editable?: unknown; ids?: unknown } | null;
    if (typeof data?.editable !== 'boolean' || !Array.isArray(data.ids)) throw new InvalidMedicineResponse();
    return { editable: data.editable, ids: data.ids as number[] };
  },

  add: (subjectRef: string, values: FormValues) =>
    withToken((headers) => medicineClient.post(url(subjectRef), values, { headers })),

  update: (subjectRef: string, id: number, values: FormValues) =>
    withToken((headers) => medicineClient.patch(`${url(subjectRef)}/${id}`, values, { headers })),

  remove: (subjectRef: string, id: number) =>
    withToken((headers) => medicineClient.delete(`${url(subjectRef)}/${id}`, { headers })),
};

export default demographicsEditApi;
