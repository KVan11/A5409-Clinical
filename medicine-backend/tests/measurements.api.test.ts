import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestVerifier } from './test-verifier.js';
import { createApp } from '../src/app.js';
import { createJwtIdentityVerifier } from '../src/auth/identity.js';
import { subjectNotFound } from '../src/errors.js';
import { createMeasurementsRepository } from '../src/modules/measurements/repository.js';
import type { SearchService } from '../src/modules/search/types.js';

// Test API bảng dấu hiệu sống CLI-06, chỉ ADMIN

const SECRET = 'shared-test-secret';
const PATH = '/api/medicine/subjects/20/measurements';
const SECRETS = /medicine_user|S3cret|db\.internal|28P01|password|SELECT|CLI-06/i;
const tokenFor = (role: string) => `Bearer ${jwt.sign({ userId: 7, role, permissions: [] }, SECRET, { expiresIn: '15m' })}`;
const ADMIN = tokenFor('ADMIN');

const MEASURE = {
  tuan: 'Tuần 1',
  ngay: '2026-03-02',
  canNang: 52.5,
  chieuCao: 160,
  nhipTim: 78,
  huyetAp: '120/80',
  phuongPhap: 'một lần',
  nhipTho: 18,
  nhietDo: 36.8,
  ghiChu: null,
  canBo: 'CB01',
  ngayKy: '2026-03-02',
};
// Dòng kết quả SQL: có thêm sheetId, rowId để gom theo phiếu
const dbRow = (sheetId: number, rowId: number | null, values: object = MEASURE) => ({ sheetId, rowId, ...values });

let search: { listSubjects: ReturnType<typeof vi.fn>; getSubject: ReturnType<typeof vi.fn> };
let pool: { query: ReturnType<typeof vi.fn> };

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
    measurements: createMeasurementsRepository(pool),
    visitSchedule: async () => {
      throw new Error('not used');
    },
    prescription: {
      listWeeks: async () => [],
      preview: async () => ({ nhom: null, canNang: null }),
      generate: async () => {
        throw new Error('not used');
      },
    },
  });

beforeEach(() => {
  search = {
    listSubjects: vi.fn(),
    getSubject: vi.fn(async (subjectRef: string) => ({ subjectRef, ptid: '1000001A' })),
  };
  pool = { query: vi.fn(async (..._args: unknown[]) => ({ rows: [dbRow(5, 11)] })) };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/medicine/subjects/:subjectRef/measurements', () => {
  it('returns the CLI-06 sheet with its measurements', async () => {
    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({ subjectRef: '20', ptid: '1000001A', sheets: [{ rows: [{ id: 11, ...MEASURE }] }] });
  });

  it('reads CLI-06a by PTID and CLI-06b by AID in one fixed query', async () => {
    await request(buildApp()).get(`${PATH}?ptid=9999999Z`).set('Authorization', ADMIN);

    expect(search.getSubject).toHaveBeenCalledWith('20');
    const [sql, params] = pool.query.mock.calls[0]!;
    expect(sql).toContain('FROM "CLI-06a" a');
    expect(sql).toContain('LEFT JOIN "CLI-06b" b ON b."AID" = a."ID"');
    expect(sql).toContain('a."PTID" = $1');
    expect(sql).toContain('ORDER BY a."ID", b."ID"');
    expect(params).toEqual(['1000001A']);
  });

  it('keeps every measurement in order and does not pick a latest one', async () => {
    const second = { ...MEASURE, tuan: 'Tuần 2', ngay: '2026-03-09', canNang: 53 };
    pool.query.mockResolvedValue({ rows: [dbRow(5, 11), dbRow(5, 12, second)] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body.sheets).toEqual([{ rows: [{ id: 11, ...MEASURE }, { id: 12, ...second }] }]);
  });

  it('keeps several sheets of one PTID separate and a sheet without measurements', async () => {
    pool.query.mockResolvedValue({ rows: [dbRow(5, 11), dbRow(6, null, {})] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body.sheets).toEqual([{ rows: [{ id: 11, ...MEASURE }] }, { rows: [] }]);
  });

  it('sends only approved fields and keeps null values', async () => {
    const withNulls = { ...MEASURE, canNang: null, huyetAp: null };
    pool.query.mockResolvedValue({ rows: [{ ...dbRow(5, 11, withNulls), AID: 5, PTID: 'x' }] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body.sheets[0].rows).toEqual([{ id: 11, ...withNulls }]);
  });

  it('answers an empty list (not an error) when there is no sheet', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.sheets).toEqual([]);
  });

  it('does not query when the subject has no PTID', async () => {
    search.getSubject.mockResolvedValue({ subjectRef: '20', ptid: null });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body).toEqual({ subjectRef: '20', ptid: null, sheets: [] });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown subject', async () => {
    search.getSubject.mockRejectedValue(subjectNotFound());

    const res = await request(buildApp()).get('/api/medicine/subjects/abc/measurements').set('Authorization', ADMIN);

    expect(res.status).toBe(404);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('answers 503 without leaking database details', async () => {
    pool.query.mockRejectedValue(Object.assign(new Error('password failed for medicine_user@db.internal'), { code: '28P01' }));

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toMatch(SECRETS);
  });

  it.each([
    ['no token', undefined, 401],
    ['a non-ADMIN user', tokenFor('USER'), 403],
  ])('refuses %s', async (_case, authorization, status) => {
    const req = request(buildApp()).get(PATH);
    const res = authorization ? await req.set('Authorization', authorization) : await req;

    expect(res.status).toBe(status);
    expect(pool.query).not.toHaveBeenCalled();
  });
});

describe('GET /api/medicine/measurements/all', () => {
  const ALL_PATH = '/api/medicine/measurements/all';
  const ALL_ROW = { id: 1, aid: 5, ptid: '1000001A', ...MEASURE };

  it('returns every row of the flat CLI-06 table in key order', async () => {
    pool.query.mockResolvedValue({ rows: [ALL_ROW, { ...ALL_ROW, id: 2, ptid: '1000002B', canNang: null }] });

    const res = await request(buildApp()).get(ALL_PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.rows).toEqual([ALL_ROW, { ...ALL_ROW, id: 2, ptid: '1000002B', canNang: null }]);
    const [sql, params] = pool.query.mock.calls[0]!;
    expect(sql).toContain('FROM "CLI-06"');
    expect(sql).toContain('ORDER BY "ID"');
    expect(params).toBeUndefined();
    expect(search.getSubject).not.toHaveBeenCalled();
  });

  it('sends only the table columns', async () => {
    pool.query.mockResolvedValue({ rows: [{ ...ALL_ROW, extra: 'x' }] });

    const res = await request(buildApp()).get(ALL_PATH).set('Authorization', ADMIN);

    expect(res.body.rows).toEqual([ALL_ROW]);
  });

  it('answers 503 without leaking database details', async () => {
    pool.query.mockRejectedValue(Object.assign(new Error('password failed for medicine_user@db.internal'), { code: '28P01' }));

    const res = await request(buildApp()).get(ALL_PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toMatch(SECRETS);
  });

  it.each([
    ['no token', undefined, 401],
    ['a non-ADMIN user', tokenFor('USER'), 403],
  ])('refuses %s', async (_case, authorization, status) => {
    const req = request(buildApp()).get(ALL_PATH);
    const res = authorization ? await req.set('Authorization', authorization) : await req;

    expect(res.status).toBe(status);
    expect(pool.query).not.toHaveBeenCalled();
  });
});
