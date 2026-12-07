import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import measurementsApi from '../../src/api/measurementsApi';
import { InvalidMedicineResponse, medicineClient } from '../../src/api/medicineApi';

// Test client bảng dấu hiệu sống CLI-06
vi.mock('../../src/api/axiosClient', () => ({
  default: {},
  refreshAccessToken: vi.fn(),
  redirectToLogin: vi.fn(),
}));

const requests: InternalAxiosRequestConfig[] = [];
let reply: { status: number; data?: unknown };

medicineClient.defaults.adapter = async (config) => {
  requests.push(config);
  const response: AxiosResponse = { status: reply.status, data: reply.data, statusText: '', headers: {}, config };
  if (reply.status >= 400) throw new AxiosError('Request failed', AxiosError.ERR_BAD_RESPONSE, config, {}, response);
  return response;
};

const ROW = {
  tuan: 'Tuần 1',
  ngay: '2026-03-02',
  canNang: 52.5,
  chieuCao: null,
  nhipTim: 78,
  huyetAp: '120/80',
  phuongPhap: 'một lần',
  nhipTho: 18,
  nhietDo: 36.8,
  ghiChu: null,
  canBo: 'CB01',
  ngayKy: null,
};

const failureOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected failure');
    },
    (error: unknown) => error
  );

beforeEach(() => {
  requests.length = 0;
  localStorage.clear();
});

describe('measurementsApi.get', () => {
  it('requests the subject with the access token and keeps only approved fields', async () => {
    localStorage.setItem('token', 'access-1');
    reply = { status: 200, data: { subjectRef: '20', ptid: '1000001A', sheets: [{ rows: [{ ...ROW, AID: 5 }] }, { rows: [] }] } };

    const result = await measurementsApi.get('20');

    expect(requests[0]!.url).toBe('/subjects/20/measurements');
    expect(requests[0]!.headers.Authorization).toBe('Bearer access-1');
    expect(result).toEqual({ subjectRef: '20', ptid: '1000001A', sheets: [{ rows: [ROW] }, { rows: [] }] });
  });

  it.each([
    ['another subject', { subjectRef: '21', ptid: null, sheets: [] }],
    ['sheets missing', { subjectRef: '20', ptid: null }],
    ['a number sent as text', { subjectRef: '20', ptid: null, sheets: [{ rows: [{ ...ROW, canNang: '52.5' }] }] }],
    ['a malformed date', { subjectRef: '20', ptid: null, sheets: [{ rows: [{ ...ROW, ngay: '02/03/2026' }] }] }],
  ])('rejects a reply with %s', async (_case, data) => {
    reply = { status: 200, data };

    expect(await failureOf(measurementsApi.get('20'))).toBeInstanceOf(InvalidMedicineResponse);
  });
});

describe('measurementsApi.getAll', () => {
  const ALL = { id: 1, aid: null, ptid: '1000001A', ...ROW };

  it('requests the whole CLI-06 table and keeps only its columns', async () => {
    reply = { status: 200, data: { rows: [{ ...ALL, extra: 'x' }] } };

    expect(await measurementsApi.getAll()).toEqual([ALL]);
    expect(requests[0]!.url).toBe('/measurements/all');
  });

  it('rejects a row without a numeric ID', async () => {
    reply = { status: 200, data: { rows: [{ ...ALL, id: '1' }] } };

    expect(await failureOf(measurementsApi.getAll())).toBeInstanceOf(InvalidMedicineResponse);
  });
});
