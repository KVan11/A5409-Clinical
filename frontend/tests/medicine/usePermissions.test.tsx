import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import medicineApi from '../../src/api/medicineApi';
import MedicineLayout from '../../src/components/medicine/MedicineLayout';

// Test ẩn menu theo quyền, dùng hook thật
vi.unmock('../../src/components/medicine/usePermissions');
vi.mock('../../src/api/medicineApi', () => ({ default: { checkAccess: vi.fn() } }));
const checkAccess = vi.mocked(medicineApi.checkAccess);

const renderLayout = () =>
  render(
    <MemoryRouter>
      <MedicineLayout>nội dung</MedicineLayout>
    </MemoryRouter>
  );

describe('Medicine sidebar permissions', () => {
  it('shows only the allowed links', async () => {
    checkAccess.mockResolvedValue(['measurements.view']);
    renderLayout();

    expect(await screen.findByRole('link', { name: 'Dấu hiệu sống (CLI-06)' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Đơn thuốc (CLI-18)' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Người tham gia' })).not.toBeInTheDocument();
  });

  it('hides every link when the access check fails', async () => {
    checkAccess.mockRejectedValue(new Error('denied'));
    renderLayout();

    await vi.waitFor(() => expect(checkAccess).toHaveBeenCalled());
    expect(screen.queryByRole('link', { name: 'Dấu hiệu sống (CLI-06)' })).not.toBeInTheDocument();
  });
});
