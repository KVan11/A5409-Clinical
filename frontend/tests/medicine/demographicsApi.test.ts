import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import demographicsApi, { CHECKBOX_FIELDS, TEXT_FIELDS } from '../../src/api/demographicsApi';
import { InvalidMedicineResponse, medicineClient } from '../../src/api/medicineApi';

// Test client phiếu DEM-01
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

// Phiếu hợp lệ: chữ null, ô tick false, có ngày
const FORM = {
  ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, null])),
  ...Object.fromEntries(CHECKBOX_FIELDS.map((field) => [field, false])),
  Q_Ngay: '2025-11-20',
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

describe('demographicsApi.get', () => {
  it('requests the subject with the access token and keeps only form fields', async () => {
    localStorage.setItem('token', 'access-1');
    reply = { status: 200, data: { subjectRef: '20', ptid: '1000001A', items: [{ ...FORM, CreatedBy: 'x' }] } };

    const result = await demographicsApi.get('20');

    expect(requests[0]!.url).toBe('/subjects/20/demographics');
    expect(requests[0]!.headers.Authorization).toBe('Bearer access-1');
    expect(result).toEqual({ subjectRef: '20', ptid: '1000001A', items: [FORM] });
  });

  it.each([
    ['another subject', { subjectRef: '21', ptid: null, items: [FORM] }],
    ['a missing field', { subjectRef: '20', ptid: null, items: [{ ...FORM, Ten: undefined }] }],
    ['a box that is not true/false/null', { subjectRef: '20', ptid: null, items: [{ ...FORM, GTTN_Nam: 'x' }] }],
    ['a malformed date', { subjectRef: '20', ptid: null, items: [{ ...FORM, Q_Ngay: '20/11/2025' }] }],
  ])('rejects a reply with %s', async (_case, data) => {
    reply = { status: 200, data };

    expect(await failureOf(demographicsApi.get('20'))).toBeInstanceOf(InvalidMedicineResponse);
  });
});
