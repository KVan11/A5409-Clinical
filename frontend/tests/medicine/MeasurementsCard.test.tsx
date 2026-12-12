import { fireEvent, render, screen, within } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import measurementsApi from '../../src/api/measurementsApi';
import MeasurementsCard from '../../src/components/medicine/measurements/MeasurementsCard';
import type { Measurement } from '../../src/types/medicine';

// Test bảng dấu hiệu sống CLI-06 (chỉ xem)
vi.mock('../../src/api/measurementsApi', () => ({ default: { get: vi.fn() } }));
const getMeasurements = vi.mocked(measurementsApi.get);

const WEEK_1: Measurement = {
  tuan: 'Tuần 1',
  ngay: '2026-03-02',
  canNang: 52.5,
  chieuCao: 160,
  nhipTim: 78,
  huyetAp: '120/80',
  phuongPhap: 'một lần',
  nhipTho: 18,
  nhietDo: 36.8,
  ghiChu: 'Bình thường',
  canBo: 'CB01',
  ngayKy: '2026-03-03',
};
const WEEK_2: Measurement = { ...WEEK_1, tuan: 'Tuần 2', ngay: '2026-03-09', canNang: null, ghiChu: null };

const httpError = (status: number, message: string) => {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = { status, data: { error: { code: 'X', message } }, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, response);
};

const withSheets = (sheets: { rows: Measurement[] }[]) =>
  getMeasurements.mockImplementation(async (subjectRef) => ({ subjectRef, ptid: '1000001A', sheets }));

const cellsOfRow = (index: number) => within(screen.getAllByRole('row')[index + 1]!).getAllByRole('cell');

beforeEach(() => {
  getMeasurements.mockReset();
  withSheets([{ rows: [WEEK_1, WEEK_2] }]);
});

describe('MeasurementsCard', () => {
  it('shows every measurement with the same headers and cells as the Access form', async () => {
    render(<MeasurementsCard subjectRef="20" />);

    expect(screen.getByRole('status')).toHaveTextContent('Đang tải bảng dấu hiệu sống');
    expect(await screen.findByText('Tuần 1')).toBeInTheDocument();
    expect(getMeasurements).toHaveBeenCalledWith('20', expect.any(AbortSignal));

    for (const label of [/^Cân nặng\s+\(kg\)$/, /^Huyết áp \(mmHg\)\s+Phương pháp đo: Một lần$/, /^Ký và Ghi ngày$/]) {
      expect(screen.getByRole('columnheader', { name: label })).toBeInTheDocument();
    }
    // Hai tiêu đề trùm nhiều ô như trên form Access
    expect(screen.getByRole('columnheader', { name: /^Huyết áp/ })).toHaveAttribute('colspan', '3');
    expect(screen.getByRole('columnheader', { name: 'Ký và Ghi ngày' })).toHaveAttribute('colspan', '2');
    const first = cellsOfRow(0);
    expect(first.map((cell) => cell.textContent)).toEqual([
      'Tuần 1',
      '02/03/2026',
      '52.5',
      '160',
      '78',
      '120/80',
      ':',
      'một lần',
      '18',
      '36.8',
      'Bình thường',
      'CB01',
      '03/03/2026',
    ]);
  });

  it('keeps the stored order and shows null values as a dash', async () => {
    render(<MeasurementsCard subjectRef="20" />);
    await screen.findByText('Tuần 1');

    expect(cellsOfRow(1)[0]).toHaveTextContent('Tuần 2');
    expect(cellsOfRow(1)[2]).toHaveTextContent('—');
    expect(cellsOfRow(1)[10]).toHaveTextContent('—');
  });

  it('cannot be edited', async () => {
    render(<MeasurementsCard subjectRef="20" />);
    await screen.findByText('Tuần 1');

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says "no table yet" (not an error) when there is none', async () => {
    withSheets([]);
    render(<MeasurementsCard subjectRef="20" />);

    expect(await screen.findByText(/Chưa có bảng dấu hiệu sống/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says "no measurement yet" for a table without rows', async () => {
    withSheets([{ rows: [] }]);
    render(<MeasurementsCard subjectRef="20" />);

    expect(await screen.findByText('Chưa có lần đo nào.')).toBeInTheDocument();
  });

  it('shows every table of a repeated PTID separately', async () => {
    withSheets([{ rows: [WEEK_1] }, { rows: [WEEK_2] }]);
    render(<MeasurementsCard subjectRef="20" />);

    expect(await screen.findByText(/có 2 bảng CLI-06/)).toBeInTheDocument();
    expect(within(screen.getByLabelText('Bảng 1')).getByText('Tuần 1')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Bảng 2')).getByText('Tuần 2')).toBeInTheDocument();
  });

  it('shows a failure and retries', async () => {
    getMeasurements.mockRejectedValueOnce(httpError(503, 'Không kết nối được cơ sở dữ liệu Medicine.'));
    render(<MeasurementsCard subjectRef="20" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được cơ sở dữ liệu Medicine.');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Tuần 1')).toBeInTheDocument();
    expect(getMeasurements).toHaveBeenCalledTimes(2);
  });

  it('explains denied access', async () => {
    getMeasurements.mockRejectedValue(httpError(403, 'Bạn không có quyền thực hiện thao tác này.'));
    render(<MeasurementsCard subjectRef="20" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền xem bảng dấu hiệu sống');
  });

  it('cancels its request when the subject is left', () => {
    getMeasurements.mockReturnValue(new Promise(() => {}));
    const { unmount } = render(<MeasurementsCard subjectRef="20" />);
    const signal = getMeasurements.mock.calls[0]![1]!;

    unmount();

    expect(signal.aborted).toBe(true);
  });
});
