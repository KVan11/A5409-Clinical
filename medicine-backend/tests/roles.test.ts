import { describe, expect, it, vi } from 'vitest';
import { isAllowed, type MedicineOperation } from '../src/auth/access.js';
import { createRoleRepository, type RolePermissions } from '../src/auth/roles.js';
import { FULL_ACCESS } from './test-verifier.js';

// Test phân quyền theo bảng Roles

const allows = (change: Partial<RolePermissions>, operation: MedicineOperation) =>
  isAllowed({ userId: 1, role: 'x', permissions: { ...FULL_ACCESS, ...change } }, operation);

describe('permission levels', () => {
  it.each([1, 3, 5, 13, 15])('level %i can view', (level) => {
    expect(allows({ vitalSigns: level }, 'measurements.view')).toBe(true);
  });

  it.each([0, null])('level %j is denied', (level) => {
    expect(allows({ vitalSigns: level }, 'measurements.view')).toBe(false);
  });

  it.each(['export.visitSchedule', 'export.prescription'] as const)('%s also needs the Excel flag', (operation) => {
    expect(allows({}, operation)).toBe(true);
    expect(allows({ exportExcel: false }, operation)).toBe(false);
    expect(allows({ exportExcel: null }, operation)).toBe(false);
  });
});

describe('createRoleRepository', () => {
  it('passes the role name as a parameter', async () => {
    const query = vi.fn(async () => ({ rows: [FULL_ACCESS] }));

    await expect(createRoleRepository({ query }).findByName('Lâm sàng')).resolves.toEqual(FULL_ACCESS);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('"Name" = $1'), ['Lâm sàng']);
  });

  it.each([
    ['unknown', []],
    ['duplicated', [FULL_ACCESS, FULL_ACCESS]],
  ])('returns nothing for an %s name', async (_label, rows) => {
    await expect(createRoleRepository({ query: async () => ({ rows }) }).findByName('x')).resolves.toBeUndefined();
  });

  it('reports a database failure as unavailable', async () => {
    const query = async () => {
      throw new Error('boom');
    };

    await expect(createRoleRepository({ query }).findByName('x')).rejects.toMatchObject({ status: 503 });
  });
});
