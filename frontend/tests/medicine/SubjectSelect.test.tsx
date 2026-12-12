import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SubjectSelect from '../../src/components/medicine/subject/SubjectSelect';

afterEach(cleanup);

const SUBJECTS = [
  { subjectRef: '20', ptid: '1000001A', ten: 'Nguyễn Văn An', ngaySinh: null },
  { subjectRef: '21', ptid: '1000002B', ten: 'Trần Thị Bình', ngaySinh: null },
];

describe('SubjectSelect', () => {
  const renderSelect = (onChange = vi.fn()) => {
    render(<SubjectSelect subjects={SUBJECTS} value="20" onChange={onChange} />);
    return { input: screen.getByRole('combobox'), onChange };
  };

  it('shows only the PTID in the box and both columns in the list', () => {
    const { input } = renderSelect();
    expect(input).toHaveValue('1000001A');

    fireEvent.focus(input);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    expect(screen.getByRole('option', { name: /1000002B.*Trần Thị Bình/ })).toBeInTheDocument();
  });

  it('filters by any part of the name and picks with Enter', () => {
    const { input, onChange } = renderSelect();

    fireEvent.change(input, { target: { value: 'thị' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('21');
  });

  it('goes back to the selected PTID when closed without picking', () => {
    const { input, onChange } = renderSelect();

    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.queryByRole('option')).toBeNull();
    fireEvent.blur(input);

    expect(input).toHaveValue('1000001A');
    expect(onChange).not.toHaveBeenCalled();
  });
});
