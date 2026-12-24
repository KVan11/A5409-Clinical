import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import exportApi from '../../src/api/exportApi';
import prescriptionApi from '../../src/api/prescriptionApi';
import searchApi from '../../src/api/searchApi';
import { saveFile } from '../../src/components/medicine/shared/saveFile';
import Prescription from '../../src/pages/medicine/Prescription';

// Test form Đơn thuốc (CLI-18)
vi.mock('../../src/api/searchApi', () => ({ default: { listSubjects: vi.fn(), getSubject: vi.fn() } }));
vi.mock('../../src/api/prescriptionApi', () => ({ default: { listWeeks: vi.fn(), preview: vi.fn() } }));
vi.mock('../../src/api/exportApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/api/exportApi')>()),
  default: { downloadPrescription: vi.fn(), downloadVisitSchedule: vi.fn() },
}));
vi.mock('../../src/components/medicine/shared/saveFile', () => ({ saveFile: vi.fn() }));
const listSubjects = vi.mocked(searchApi.listSubjects);
const listWeeks = vi.mocked(prescriptionApi.listWeeks);
const preview = vi.mocked(prescriptionApi.preview);
const download = vi.mocked(exportApi.downloadPrescription);

const httpError = (status: number, code: string, message: string) => {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = { status, data: { error: { code, message } }, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, response);
};

const renderPage = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/medicine/prescription" element={<Prescription />} />
        <Route path="/medicine/prescription/:subjectRef" element={<Prescription />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.mocked(saveFile).mockReset();
  listSubjects.mockReset().mockResolvedValue([
    { subjectRef: '20', ptid: '1000001A', ten: 'Nguyễn Văn A', ngaySinh: null },
    { subjectRef: '21', ptid: '1000002B', ten: null, ngaySinh: null },
  ]);
  listWeeks.mockReset().mockResolvedValue([
    { id: 30120, tuan: 'Tuần 12', moTa: 'Tuần 12' },
    { id: 90000, tuan: 'Kết thúc', moTa: 'Kết thúc nghiên cứu' },
  ]);
  preview.mockReset().mockImplementation(async (_ref, weekId) => ({ nhom: '1', canNang: weekId === null ? null : 52.5 }));
  download.mockReset().mockResolvedValue({ blob: new Blob(['x']), fileName: 'A5409_CLI_18.xlsx', log: '' });
});

describe('Prescription page', () => {
  it('is in the sidebar and shows the PTID list first', async () => {
    renderPage('/medicine/prescription');

    expect(screen.getByRole('link', { name: 'Đơn thuốc (CLI-18)' })).toHaveAttribute('href', '/medicine/prescription');
    expect(await screen.findByRole('heading', { name: 'CLI-18: ĐƠN THUỐC' })).toBeInTheDocument();
    fireEvent.focus(screen.getByLabelText('PTID:'));
    expect(screen.getByRole('option', { name: /1000001A.*Nguyễn Văn A/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Tuần:')).not.toBeInTheDocument();
    expect(preview).not.toHaveBeenCalled();
  });

  it('shows the group, then the weight of the chosen week, read-only', async () => {
    renderPage('/medicine/prescription/20');

    await waitFor(() => expect(screen.getByLabelText('Nhóm')).toHaveValue('1'));
    expect(screen.getByLabelText('Nhóm')).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Kết thúc – Kết thúc nghiên cứu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'In Đơn thuốc nghiên cứu lâm sàng' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Tuần:'), { target: { value: '30120' } });

    await waitFor(() => expect(screen.getByLabelText('Cân nặng (trong Dấu hiệu sống)')).toHaveValue('52.5'));
    expect(preview).toHaveBeenLastCalledWith('20', 30120, expect.any(AbortSignal));
  });

  it('downloads the prescription of the chosen week', async () => {
    renderPage('/medicine/prescription/20');
    fireEvent.change(await screen.findByLabelText('Tuần:'), { target: { value: '30120' } });

    fireEvent.click(screen.getByRole('button', { name: 'In Đơn thuốc nghiên cứu lâm sàng' }));

    await waitFor(() => expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), 'A5409_CLI_18.xlsx'));
    expect(download).toHaveBeenCalledWith('20', 30120);
  });

  it('shows the server message when printing is refused (no SID)', async () => {
    download.mockRejectedValue(httpError(422, 'MEDICINE_EXPORT_NOT_READY', 'PTID 1000001A chưa có SID!'));
    renderPage('/medicine/prescription/20');
    fireEvent.change(await screen.findByLabelText('Tuần:'), { target: { value: '30120' } });

    fireEvent.click(screen.getByRole('button', { name: 'In Đơn thuốc nghiên cứu lâm sàng' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('PTID 1000001A chưa có SID!');
    expect(saveFile).not.toHaveBeenCalled();
  });

  it('clears the week when another PTID is chosen, like Access', async () => {
    renderPage('/medicine/prescription/20');
    fireEvent.change(await screen.findByLabelText('Tuần:'), { target: { value: '30120' } });

    fireEvent.focus(screen.getByLabelText('PTID:'));
    fireEvent.click(screen.getByRole('option', { name: /1000002B/ }));

    await waitFor(() => expect(preview).toHaveBeenLastCalledWith('21', null, expect.any(AbortSignal)));
    expect(screen.getByLabelText('Tuần:')).toHaveValue('');
  });

  it('reports an unknown subject in the address', async () => {
    preview.mockRejectedValue(httpError(404, 'MEDICINE_SUBJECT_NOT_FOUND', 'Không tìm thấy bệnh nhân.'));
    renderPage('/medicine/prescription/999');

    expect(await screen.findByText('Không tìm thấy người tham gia.')).toBeInTheDocument();
  });

  it('shows a list failure and retries', async () => {
    listWeeks.mockRejectedValueOnce(httpError(503, 'MEDICINE_DB_UNAVAILABLE', 'Không kết nối được cơ sở dữ liệu Medicine.'));
    renderPage('/medicine/prescription');

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được cơ sở dữ liệu Medicine.');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByRole('heading', { name: 'CLI-18: ĐƠN THUỐC' })).toBeInTheDocument();
  });
});
