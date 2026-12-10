import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import measurementsApi from '../../src/api/measurementsApi';
import measurementsEditApi from '../../src/api/measurementsEditApi';
import MeasurementsCard from '../../src/components/medicine/MeasurementsCard';

// Test sửa trực tiếp trong bảng CLI-06
vi.mock('../../src/api/measurementsApi', () => ({ default: { get: vi.fn() } }));
vi.mock('../../src/api/measurementsEditApi', () => ({ default: { list: vi.fn(), update: vi.fn(), remove: vi.fn(), add: vi.fn() } }));

const ROW = {
  id: 1,
  tuan: 'Tuần 0',
  ngay: '2026-01-05',
  canNang: 55,
  chieuCao: 165,
  nhipTim: 78,
  huyetAp: '120/80',
  phuongPhap: null,
  nhipTho: 18,
  nhietDo: 36.8,
  ghiChu: null,
  canBo: null,
  ngayKy: null,
};

const renderCard = async (editable: boolean) => {
  vi.mocked(measurementsApi.get).mockResolvedValue({ subjectRef: '1', ptid: 'TEST001', sheets: [{ rows: [ROW] }] });
  vi.mocked(measurementsEditApi.list).mockResolvedValue({ editable, rows: editable ? [{ id: 1 }] : [], sheetIds: editable ? [7] : [] });
  vi.mocked(measurementsEditApi.update).mockReset().mockResolvedValue(undefined);
  render(<MeasurementsCard subjectRef="1" />);
  await screen.findByRole('table');
};

describe('MeasurementsCard editing', () => {
  it('saves only the changed cell when leaving it', async () => {
    await renderCard(true);
    const input = await screen.findByLabelText('Cân nặng Tuần 0');

    fireEvent.change(input, { target: { value: '56,5' } });
    fireEvent.blur(input);

    await waitFor(() => expect(measurementsEditApi.update).toHaveBeenCalledWith('1', 1, { canNang: 56.5 }));
  });

  it('does not save after Escape', async () => {
    await renderCard(true);
    const input = await screen.findByLabelText('Cân nặng Tuần 0');

    fireEvent.change(input, { target: { value: '99' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.blur(input);

    expect(input).toHaveValue('55');
    expect(measurementsEditApi.update).not.toHaveBeenCalled();
  });

  it('deletes a row only after confirming in the pop-up', async () => {
    await renderCard(true);
    vi.mocked(measurementsEditApi.remove).mockResolvedValue(undefined);
    const open = await screen.findByRole('button', { name: 'Xóa dòng Tuần 0' });

    fireEvent.click(open);
    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(measurementsEditApi.remove).not.toHaveBeenCalled();

    fireEvent.click(open);
    expect(screen.getByRole('dialog')).toHaveTextContent('Bạn có chắc chắn muốn xóa không?');
    fireEvent.click(screen.getByRole('button', { name: 'Xóa' }));

    await waitFor(() => expect(measurementsEditApi.remove).toHaveBeenCalledWith('1', 1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('adds a measurement only when every field except the note is filled', async () => {
    await renderCard(true);
    vi.mocked(measurementsEditApi.add).mockResolvedValue(undefined);
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(`${label} mới`), { target: { value } });
    const save = () => fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    fireEvent.click(await screen.findByRole('button', { name: '+ Thêm lần đo' }));
    type('Tuần', 'Tuần 4');
    type('Cân nặng', '57,5');
    save();

    expect(screen.getByRole('alert')).toHaveTextContent('Chưa điền: Ngày, Chiều cao');
    expect(measurementsEditApi.add).not.toHaveBeenCalled();

    type('Ngày', '2026-02-02');
    type('Chiều cao', '165');
    type('Nhịp tim', '78');
    type('Huyết áp', '120/80');
    type('Phương pháp đo', 'Một lần');
    type('Nhịp thở', '18');
    type('Nhiệt độ', '36,8');
    save();

    await waitFor(() =>
      expect(measurementsEditApi.add).toHaveBeenCalledWith('1', 7, {
        tuan: 'Tuần 4',
        ngay: '2026-02-02',
        canNang: 57.5,
        chieuCao: 165,
        nhipTim: 78,
        huyetAp: '120/80',
        phuongPhap: 'Một lần',
        nhipTho: 18,
        nhietDo: 36.8,
      })
    );
  });

  it('moves between cells with the arrow keys', async () => {
    await renderCard(true);
    const weight = await screen.findByLabelText('Cân nặng Tuần 0');

    weight.focus();
    fireEvent.keyDown(weight, { key: 'ArrowRight' });
    expect(screen.getByLabelText('Chiều cao Tuần 0')).toHaveFocus();
    fireEvent.keyDown(screen.getByLabelText('Chiều cao Tuần 0'), { key: 'ArrowLeft' });
    expect(weight).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: '+ Thêm lần đo' }));
    weight.focus();
    fireEvent.keyDown(weight, { key: 'ArrowDown' });
    expect(screen.getByLabelText('Cân nặng mới')).toHaveFocus();
  });

  it('stays read-only for a subject that cannot be edited', async () => {
    await renderCard(false);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
