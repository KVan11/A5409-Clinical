import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestVerifier } from './test-verifier.js';
import { createApp } from '../src/app.js';
import { createJwtIdentityVerifier } from '../src/auth/identity.js';
import { subjectNotFound } from '../src/errors.js';
import { createDemographicsRepository } from '../src/modules/demographics/repository.js';
import type { SearchService } from '../src/modules/search/types.js';

// Test API phiếu nhân khẩu học DEM-01, chỉ ADMIN

const SECRET = 'shared-test-secret';
const PATH = '/api/medicine/subjects/20/demographics';
const SECRETS = /medicine_user|S3cret|db\.internal|28P01|password|SELECT|DEM-01/i;
const tokenFor = (role: string) => `Bearer ${jwt.sign({ userId: 7, role, permissions: [] }, SECRET, { expiresIn: '15m' })}`;
const ADMIN = tokenFor('ADMIN');

const ROW = {
  Ten: 'Nguyễn Văn A',
  DanToc_Kinh: false,
  DanToc_Khac: true,
  DanToc_CuThe: 'Tày',
  DanToc_KhongBiet: false,
  DanToc_KhongNoi: false,
  ChungToc_ChauA: true,
  ChungToc_Khac: false,
  ChungToc_CuThe: null,
  ChungToc_KhongBiet: false,
  ChungToc_KhongNoi: false,
  GTSinhHoc_Nam: true,
  GTSinhHoc_Nu: false,
  GTSinhHoc_KhongBiet: false,
  GTTN_Nam: true,
  GTTN_Nu: false,
  GTTN_NuChuyenGioi: false,
  GTTN_NamChuyenGioi: false,
  GTTN_Queer: false,
  GTTN_ThayDoi: false,
  GTTN_Khac: false,
  GTTN_Khac_GhiRo: null,
  GTTN_KhongNoi: false,
  Q_CB: 'CB01',
  Q_Ngay: '2025-11-20',
};

let search: { listSubjects: ReturnType<typeof vi.fn>; getSubject: ReturnType<typeof vi.fn> };
let pool: { query: ReturnType<typeof vi.fn> };

const buildApp = () =>
  createApp({
    checkDatabase: async () => {},
    verifyIdentity: createTestVerifier(SECRET),
    frontendOrigin: 'http://localhost:5173',
    search: search as unknown as SearchService,
    basicInformation: {
      listByPtid: async () => {
        throw new Error('not used');
      },
    },
    demographics: createDemographicsRepository(pool),
    measurements: {
      listByPtid: async () => {
        throw new Error('not used');
      },
      listAll: async () => {
        throw new Error('not used');
      },
    },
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
  pool = { query: vi.fn(async (..._args: unknown[]) => ({ rows: [ROW] })) };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/medicine/subjects/:subjectRef/demographics', () => {
  it('returns every box of the DEM-01 form for the selected subject', async () => {
    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({ subjectRef: '20', ptid: '1000001A', items: [ROW] });
  });

  it('looks up the PTID on the server and passes it to one fixed query as a parameter', async () => {
    await request(buildApp()).get(`${PATH}?ptid=9999999Z`).set('Authorization', ADMIN);

    expect(search.getSubject).toHaveBeenCalledWith('20');
    expect(pool.query).toHaveBeenCalledTimes(1);
    const [sql, params] = pool.query.mock.calls[0]!;
    expect(sql).toContain('FROM "DEM-01"');
    expect(sql).toContain('"PTID" = $1');
    expect(params).toEqual(['1000001A']);
  });

  it('sends only the form fields, never the audit columns', async () => {
    pool.query.mockResolvedValue({ rows: [{ ...ROW, ID: 5, CreatedBy: 'x', ModifiedBy: 'y' }] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body.items).toEqual([ROW]);
  });

  it('keeps several rows of one PTID separate', async () => {
    const second = { ...ROW, Ten: 'Nguyễn Văn B' };
    pool.query.mockResolvedValue({ rows: [ROW, second] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body.items).toEqual([ROW, second]);
  });

  it('answers an empty list (not an error) when there is no form', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
  });

  it('does not query when the subject has no PTID', async () => {
    search.getSubject.mockResolvedValue({ subjectRef: '20', ptid: null });

    const res = await request(buildApp()).get(PATH).set('Authorization', ADMIN);

    expect(res.body).toEqual({ subjectRef: '20', ptid: null, items: [] });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown subject', async () => {
    search.getSubject.mockRejectedValue(subjectNotFound());

    const res = await request(buildApp()).get('/api/medicine/subjects/abc/demographics').set('Authorization', ADMIN);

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
