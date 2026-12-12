import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import demographicsApi from '../../src/api/demographicsApi';
import demographicsEditApi from '../../src/api/demographicsEditApi';
import DemographicsCard from '../../src/components/medicine/demographics/DemographicsCard';

vi.mock('../../src/api/demographicsApi', () => ({ default: { get: vi.fn() } }));
vi.mock('../../src/api/demographicsEditApi', () => ({ default: { list: vi.fn(), update: vi.fn() } }));

afterEach(cleanup);

const FULL = { Ten: 'A', DanToc_Kinh: true, ChungToc_ChauA: true, GTSinhHoc_Nam: true, GTSinhHoc_Nu: false, GTTN_Nam: true };

describe('DemographicsCard editing', () => {
  it('saves by itself after Sửa, and waits while a question is empty', async () => {
    vi.mocked(demographicsApi.get).mockResolvedValue({ subjectRef: '20', ptid: 'T1', items: [FULL] });
    vi.mocked(demographicsEditApi.list).mockResolvedValue({ editable: true, ids: [3] });
    vi.mocked(demographicsEditApi.update).mockResolvedValue(undefined as never);
    render(<DemographicsCard subjectRef="20" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull();

    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Nam' })[0]!);
    expect(demographicsEditApi.update).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Nữ' })[0]!);
    expect(demographicsEditApi.update).toHaveBeenLastCalledWith('20', 3, { GTSinhHoc_Nam: false, GTSinhHoc_Nu: true });
  });
});
