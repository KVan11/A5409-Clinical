import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvalidMedicineResponse, medicineClient } from '../../src/api/medicineApi';
import prescriptionApi from '../../src/api/prescriptionApi';

// Test client form đơn thuốc CLI-18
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

const failureOf = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected failure');
    },
    (error: unknown) => error
  );

beforeEach(() => {
  requests.length = 0;
});

describe('prescriptionApi', () => {
  it('lists the weeks and keeps only their fields', async () => {
    reply = { status: 200, data: { items: [{ id: 30120, tuan: 'Tuần 12', moTa: null, Nhom: 'x' }] } };

    expect(await prescriptionApi.listWeeks()).toEqual([{ id: 30120, tuan: 'Tuần 12', moTa: null }]);
    expect(requests[0]!.url).toBe('/prescription/weeks');
  });

  it('asks for the preview with or without a week', async () => {
    reply = { status: 200, data: { subjectRef: '20', ptid: '1000001A', nhom: '1', canNang: 52.5 } };

    expect(await prescriptionApi.preview('20', 30120)).toEqual({ nhom: '1', canNang: 52.5 });
    expect(requests[0]!.url).toBe('/subjects/20/prescription?week=30120');

    await prescriptionApi.preview('20', null);
    expect(requests[1]!.url).toBe('/subjects/20/prescription');
  });

  it.each([
    ['another subject', { subjectRef: '21', ptid: null, nhom: null, canNang: null }],
    ['a weight sent as text', { subjectRef: '20', ptid: null, nhom: '1', canNang: '52.5' }],
  ])('rejects a preview with %s', async (_case, data) => {
    reply = { status: 200, data };

    expect(await failureOf(prescriptionApi.preview('20', null))).toBeInstanceOf(InvalidMedicineResponse);
  });
});
