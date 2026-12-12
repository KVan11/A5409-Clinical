import { fireEvent, render, screen } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import measurementsApi from '../../src/api/measurementsApi';
import searchApi from '../../src/api/searchApi';
import Measurements from '../../src/pages/medicine/Measurements';

// Test trang Dấu hiệu sống (CLI-06) trên sidebar
vi.mock('../../src/api/searchApi', () => ({ default: { listSubjects: vi.fn(), getSubject: vi.fn() } }));
vi.mock('../../src/api/measurementsApi', () => ({ default: { get: vi.fn() } }));
const listSubjects = vi.mocked(searchApi.listSubjects);
const getSubject = vi.mocked(searchApi.getSubject);
const getMeasurements = vi.mocked(measurementsApi.get);

const ITEMS = [
  { subjectRef: '20', ptid: '1000001A', ten: 'Nguyễn Văn A', ngaySinh: null },
  { subjectRef: '21', ptid: '1000002B', ten: null, ngaySinh: null },
];

const httpError = (status: number, code: string, message: string) => {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = { status, data: { error: { code, message } }, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, response);
};

const renderPage = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/medicine/measurements" element={<Measurements />} />
        <Route path="/medicine/measurements/:subjectRef" element={<Measurements />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  listSubjects.mockReset().mockResolvedValue(ITEMS);
  getSubject.mockReset().mockImplementation(async (subjectRef) => ({ subjectRef, ptid: subjectRef === '20' ? '1000001A' : '1000002B' }));
  getMeasurements.mockReset().mockImplementation(async (subjectRef) => ({ subjectRef, ptid: null, sheets: [] }));
});

describe('Measurements page', () => {
  it('is in the sidebar and asks for a PTID first', async () => {
    renderPage('/medicine/measurements');

    expect(screen.getByRole('link', { name: 'Dấu hiệu sống (CLI-06)' })).toHaveAttribute('href', '/medicine/measurements');
    expect(screen.getByRole('heading', { name: 'Dấu hiệu sống (CLI-06)' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem toàn bộ các dòng của tất cả Dấu hiệu sống' })).toHaveAttribute(
      'href',
      '/medicine/measurements/all'
    );

    const select = await screen.findByLabelText('PTID:');
    fireEvent.focus(screen.getByLabelText('PTID:'));
    expect(screen.getByRole('option', { name: /1000001A.*Nguyễn Văn A/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /1000002B.*—/ })).toBeInTheDocument();
    expect(select).toHaveValue('');
    expect(getMeasurements).not.toHaveBeenCalled();
  });

  it('shows the table of the chosen PTID', async () => {
    renderPage('/medicine/measurements');

    fireEvent.focus(await screen.findByLabelText('PTID:'));
    fireEvent.click(screen.getByRole('option', { name: /1000002B/ }));

    expect(await screen.findByText(/Chưa có bảng dấu hiệu sống/)).toBeInTheDocument();
    expect(getSubject).toHaveBeenCalledWith('21', expect.any(AbortSignal));
    expect(getMeasurements).toHaveBeenCalledWith('21', expect.any(AbortSignal));
    expect(screen.getByLabelText('PTID:')).toHaveValue('1000002B');
  });

  it('opens a direct link by asking Medicine for that subject again', async () => {
    renderPage('/medicine/measurements/20');

    expect(await screen.findByRole('heading', { name: 'A5409 - BẢNG DẤU HIỆU SỐNG' })).toBeInTheDocument();
    expect(getSubject).toHaveBeenCalledWith('20', expect.any(AbortSignal));
    expect(await screen.findByLabelText('PTID:')).toHaveValue('1000001A');
  });

  it('reports an unknown subject in the address', async () => {
    getSubject.mockRejectedValue(httpError(404, 'MEDICINE_SUBJECT_NOT_FOUND', 'Không tìm thấy bệnh nhân.'));

    renderPage('/medicine/measurements/999');

    expect(await screen.findByText('Không tìm thấy người tham gia.')).toBeInTheDocument();
    expect(getMeasurements).not.toHaveBeenCalled();
  });

  it('shows a list failure and retries', async () => {
    listSubjects.mockReset();
    listSubjects.mockRejectedValueOnce(httpError(503, 'MEDICINE_DB_UNAVAILABLE', 'Không kết nối được cơ sở dữ liệu Medicine.'));
    listSubjects.mockResolvedValueOnce(ITEMS);

    renderPage('/medicine/measurements');

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được cơ sở dữ liệu Medicine.');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByLabelText('PTID:')).toBeInTheDocument();
    expect(listSubjects).toHaveBeenCalledTimes(2);
  });
});
