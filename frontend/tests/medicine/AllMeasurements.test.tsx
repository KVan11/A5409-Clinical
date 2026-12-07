import { fireEvent, render, screen, within } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import measurementsApi from '../../src/api/measurementsApi';
import AllMeasurements from '../../src/pages/medicine/AllMeasurements';
import type { AllMeasurementRow } from '../../src/types/medicine';

// Test trang "Xem toàn bộ các dòng của tất cả Dấu hiệu sống"
vi.mock('../../src/api/measurementsApi', () => ({ default: { get: vi.fn(), getAll: vi.fn() } }));
const getAll = vi.mocked(measurementsApi.getAll);

const ROW: AllMeasurementRow = {
  id: 1,
  aid: 5,
  ptid: '1000001A',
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
  ngayKy: null,
};

const httpError = (status: number, message: string) => {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = { status, data: { error: { code: 'X', message } }, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, response);
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <AllMeasurements />
    </MemoryRouter>
  );

beforeEach(() => {
  getAll.mockReset().mockResolvedValue([ROW, { ...ROW, id: 2, ptid: '1000002B' }]);
});

describe('AllMeasurements', () => {
  it('shows every row of CLI-06 with the table column names, read-only', async () => {
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Đang tải bảng CLI-06');
    expect(await screen.findByText('2 dòng.')).toBeInTheDocument();

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(['ID', 'AID', 'PTID', 'Tuan', 'Ngay', 'CanNang', 'ChieuCao', 'NhipTim', 'HuyetAp', 'PhuongPhap', 'NhipTho', 'NhietDo', 'GhiChu', 'CanBo', 'NgayKy']);

    const cells = within(screen.getAllByRole('row')[1]!).getAllByRole('cell').map((cell) => cell.textContent);
    expect(cells).toEqual(['1', '5', '1000001A', 'Tuần 1', '02/03/2026', '52.5', '160', '78', '120/80', 'một lần', '18', '36.8', '', 'CB01', '']);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Quay lại Dấu hiệu sống' })).toHaveAttribute('href', '/medicine/measurements');
  });

  it('says the table is empty (not an error)', async () => {
    getAll.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText('Bảng CLI-06 chưa có dòng nào.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows a failure and retries', async () => {
    getAll.mockRejectedValueOnce(httpError(503, 'Không kết nối được cơ sở dữ liệu Medicine.'));
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được cơ sở dữ liệu Medicine.');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('2 dòng.')).toBeInTheDocument();
    expect(getAll).toHaveBeenCalledTimes(2);
  });

  it('explains denied access', async () => {
    getAll.mockRejectedValue(httpError(403, 'Bạn không có quyền thực hiện thao tác này.'));
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền xem bảng dấu hiệu sống');
  });
});
