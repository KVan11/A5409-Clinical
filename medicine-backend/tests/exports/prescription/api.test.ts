import ExcelJS from 'exceljs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestVerifier } from '../../test-verifier.js';
import { createApp } from '../../../src/app.js';
import { createJwtIdentityVerifier } from '../../../src/auth/identity.js';
import { defaultPythonCommand } from '../../../src/config.js';
import { createPrescription } from '../../../src/modules/exports/prescription/excel.js';
import type { PrescriptionRepository } from '../../../src/modules/exports/prescription/repository.js';
import { MA_DON_TEXT } from '../../../src/modules/exports/prescription/rules.js';
import type { SearchService } from '../../../src/modules/search/types.js';

// Test API form đơn thuốc CLI-18, chỉ ADMIN

const SECRET = 'shared-test-secret';
const PYTHON = process.env.MEDICINE_PYTHON?.trim() || defaultPythonCommand();
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const EXPORT_PATH = '/api/medicine/subjects/20/exports/prescription?week=30120';
const tokenFor = (role: string) => `Bearer ${jwt.sign({ userId: 7, role, permissions: [] }, SECRET, { expiresIn: '15m' })}`;
const ADMIN = tokenFor('ADMIN');
const WEEK = { id: 30120, tuan: 'Tuần 12', moTa: 'Tuần 12' };

let search: { listSubjects: ReturnType<typeof vi.fn>; getSubject: ReturnType<typeof vi.fn> };
let repository: { [K in keyof PrescriptionRepository]: ReturnType<typeof vi.fn> };

const unused = {
  listByPtid: async () => {
    throw new Error('not used');
  },
};

const buildApp = () =>
  createApp({
    checkDatabase: async () => {},
    verifyIdentity: createTestVerifier(SECRET),
    frontendOrigin: 'http://localhost:5173',
    search: search as unknown as SearchService,
    basicInformation: unused,
    demographics: unused,
    measurements: { ...unused, listAll: unused.listByPtid },
    visitSchedule: async () => {
      throw new Error('not used');
    },
    prescription: createPrescription({ repository: repository as unknown as PrescriptionRepository, python: PYTHON }),
  });

// supertest: nhận nội dung nhị phân
const binary = (res: request.Response, done: (error: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
};

beforeEach(() => {
  search = {
    listSubjects: vi.fn(),
    getSubject: vi.fn(async (subjectRef: string) => ({ subjectRef, ptid: '1000001A' })),
  };
  repository = {
    listWeeks: vi.fn(async () => [WEEK, { id: 90000, tuan: 'Kết thúc', moTa: null }]),
    findWeek: vi.fn(async (id: number) => (id === WEEK.id ? WEEK : null)),
    findEnrollment: vi.fn(async () => ({ nhom: '1', sid: 'S001' })),
    findWeight: vi.fn(async () => 52.5),
  };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/medicine/prescription/weeks', () => {
  it('lists the active weeks for the Tuần combo', async () => {
    const res = await request(buildApp()).get('/api/medicine/prescription/weeks').set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([WEEK, { id: 90000, tuan: 'Kết thúc', moTa: null }]);
  });
});

describe('GET /api/medicine/subjects/:subjectRef/prescription', () => {
  it('returns the group and the weight of the chosen week', async () => {
    const res = await request(buildApp()).get('/api/medicine/subjects/20/prescription?week=30120').set('Authorization', ADMIN);

    expect(res.body).toEqual({ subjectRef: '20', ptid: '1000001A', nhom: '1', canNang: 52.5 });
    expect(repository.findEnrollment).toHaveBeenCalledWith('1000001A');
    expect(repository.findWeight).toHaveBeenCalledWith('1000001A', '^Tu.n 12$');
  });

  it('returns only the group before a week is chosen', async () => {
    const res = await request(buildApp()).get('/api/medicine/subjects/20/prescription').set('Authorization', ADMIN);

    expect(res.body).toEqual({ subjectRef: '20', ptid: '1000001A', nhom: '1', canNang: null });
    expect(repository.findWeight).not.toHaveBeenCalled();
  });

  it.each(['abc', '0', '1;DROP'])('rejects week %j', async (week) => {
    const res = await request(buildApp()).get(`/api/medicine/subjects/20/prescription?week=${week}`).set('Authorization', ADMIN);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('MEDICINE_INVALID_REQUEST');
  });
});

describe('GET /api/medicine/subjects/:subjectRef/exports/prescription', () => {
  it('returns the filled template with only the group sheets visible', async () => {
    const res = await request(buildApp()).get(EXPORT_PATH).set('Authorization', ADMIN).buffer(true).parse(binary);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe(XLSX);
    expect(res.headers['content-disposition']).toBe('attachment; filename="A5409_CLI_18.xlsx"');

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(res.body as ArrayBuffer);
    const states = Object.fromEntries(workbook.worksheets.map((sheet) => [sheet.name, sheet.state]));
    expect(states).toEqual({
      '18.SOC': 'visible',
      'All week9-26': 'visible',
      '18.2': 'hidden',
      '18.3a': 'hidden',
      '18.3b': 'hidden',
      '18.4a': 'hidden',
      '18.4b': 'hidden',
    });
    const soc = workbook.getWorksheet('18.SOC')!;
    expect(soc.getCell('A7').value).toBe(`${MA_DON_TEXT}: SOCI(W12)`);
    expect(soc.getCell('O12').value).toBe('1000001A');
    expect(soc.getCell('T12').value).toBe('S001');
    expect(soc.getCell('J12').value).toBe(' 12');
    expect(soc.getCell('E12').value).toBe(52.5);
    expect(workbook.getWorksheet('All week9-26')!.getCell('A7').value).toBe(`${MA_DON_TEXT}: CONT(W12)`);
    // Phần còn lại của mẫu giữ nguyên
    expect(soc.getCell('R9').value).toBe('27/02/2026');
  });

  it('refuses a subject without SID, like Access', async () => {
    repository.findEnrollment.mockResolvedValue({ nhom: '1', sid: null });

    const res = await request(buildApp()).get(EXPORT_PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(422);
    expect(res.body.error).toEqual({ code: 'MEDICINE_EXPORT_NOT_READY', message: 'PTID 1000001A chưa có SID!' });
  });

  it('refuses a subject without a group', async () => {
    repository.findEnrollment.mockResolvedValue({ nhom: null, sid: 'S001' });

    const res = await request(buildApp()).get(EXPORT_PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe('PTID 1000001A chưa có Nhóm.');
  });

  it.each([
    ['without a week', '/api/medicine/subjects/20/exports/prescription'],
    ['with an unknown week', '/api/medicine/subjects/20/exports/prescription?week=12345'],
  ])('answers 400 %s', async (_case, path) => {
    const res = await request(buildApp()).get(path).set('Authorization', ADMIN);

    expect(res.status).toBe(400);
  });

  it.each([
    ['no token', undefined, 401],
    ['a non-ADMIN user', tokenFor('USER'), 403],
  ])('refuses %s', async (_case, authorization, status) => {
    const req = request(buildApp()).get(EXPORT_PATH);
    const res = authorization ? await req.set('Authorization', authorization) : await req;

    expect(res.status).toBe(status);
    expect(repository.findEnrollment).not.toHaveBeenCalled();
  });
});
