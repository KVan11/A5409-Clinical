import { fireEvent, render, screen, within } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import demographicsApi from '../../src/api/demographicsApi';
import DemographicsCard from '../../src/components/medicine/demographics/DemographicsCard';
import type { DemographicsItem } from '../../src/types/medicine';

// Test phiếu nhân khẩu học DEM-01 (chỉ xem)
vi.mock('../../src/api/demographicsApi', () => ({ default: { get: vi.fn() } }));
const getDemographics = vi.mocked(demographicsApi.get);

const FORM: DemographicsItem = {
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
  GTSinhHoc_KhongBiet: null,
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

const httpError = (status: number, message: string) => {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = { status, data: { error: { code: 'X', message } }, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, response);
};

const withItems = (items: DemographicsItem[]) =>
  getDemographics.mockImplementation(async (subjectRef) => ({ subjectRef, ptid: '1000001A', items }));

// Ô tick của một câu hỏi
const box = (question: string, label: string) =>
  within(screen.getByRole('group', { name: question })).getByRole('checkbox', { name: new RegExp(`^${label}`) });

beforeEach(() => {
  getDemographics.mockReset();
  withItems([FORM]);
});

describe('DemographicsCard', () => {
  it('shows the fixed DEM-01 form with the ticked boxes', async () => {
    render(<DemographicsCard subjectRef="20" />);

    expect(screen.getByRole('status')).toHaveTextContent('Đang tải phiếu nhân khẩu học');
    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(getDemographics).toHaveBeenCalledWith('20', expect.any(AbortSignal));

    expect(box('2. Dân tộc:', 'Khác, ghi rõ')).toBeChecked();
    expect(box('2. Dân tộc:', 'Kinh')).not.toBeChecked();
    expect(screen.getByText('Tày')).toBeInTheDocument();
    expect(box('3. Chủng tộc:', 'Châu Á')).toBeChecked();
    expect(box('4. Giới tính sinh học', 'Nam')).toBeChecked();
    expect(box('5. Giới tính tự nhận', 'Nam')).toBeChecked();
    expect(within(screen.getByRole('group', { name: '5. Giới tính tự nhận' })).getAllByRole('checkbox')).toHaveLength(8);
    expect(screen.getByText('CB01')).toBeInTheDocument();
    expect(screen.getByText('20/11/2025')).toBeInTheDocument();
  });

  it('cannot be edited', async () => {
    render(<DemographicsCard subjectRef="20" />);
    await screen.findByText('Nguyễn Văn A');

    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(19);
    boxes.forEach((element) => expect(element).toBeDisabled());
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows a null box as a dash, not as an unticked box', async () => {
    render(<DemographicsCard subjectRef="20" />);
    await screen.findByText('Nguyễn Văn A');

    expect(box('4. Giới tính sinh học', 'Không rõ')).toHaveProperty('indeterminate', true);
    expect(box('4. Giới tính sinh học', 'Nữ')).toHaveProperty('indeterminate', false);
  });

  it('says "no form yet" (not an error) when there is none', async () => {
    withItems([]);
    render(<DemographicsCard subjectRef="20" />);

    expect(await screen.findByText(/Chưa có phiếu nhân khẩu học/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows every form of a repeated PTID separately', async () => {
    withItems([FORM, { ...FORM, Ten: 'Nguyễn Văn B' }]);
    render(<DemographicsCard subjectRef="20" />);

    expect(await screen.findByText(/có 2 phiếu DEM-01/)).toBeInTheDocument();
    expect(within(screen.getByLabelText('Phiếu 1')).getByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Phiếu 2')).getByText('Nguyễn Văn B')).toBeInTheDocument();
  });

  it('shows a failure and retries', async () => {
    getDemographics.mockRejectedValueOnce(httpError(503, 'Không kết nối được cơ sở dữ liệu Medicine.'));
    render(<DemographicsCard subjectRef="20" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được cơ sở dữ liệu Medicine.');
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(getDemographics).toHaveBeenCalledTimes(2);
  });

  it('explains denied access', async () => {
    getDemographics.mockRejectedValue(httpError(403, 'Bạn không có quyền thực hiện thao tác này.'));
    render(<DemographicsCard subjectRef="20" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('không có quyền xem phiếu nhân khẩu học');
  });

  it('cancels its request when the subject is left', () => {
    getDemographics.mockReturnValue(new Promise(() => {}));
    const { unmount } = render(<DemographicsCard subjectRef="20" />);
    const signal = getDemographics.mock.calls[0]![1]!;

    unmount();

    expect(signal.aborted).toBe(true);
  });
});
