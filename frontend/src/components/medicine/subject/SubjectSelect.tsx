import { useState, type KeyboardEvent } from 'react';
import type { SubjectCandidate } from '../../../types/medicine';
import { containsText } from '../shared/textMatch';

const columns = 'grid grid-cols-[9rem_1fr] gap-3 px-4 py-2';

// Ô chọn PTID: ô gõ chỉ hiện PTID, danh sách thả xuống có PTID và họ tên
const SubjectSelect = ({
  subjects,
  value,
  onChange,
}: {
  subjects: SubjectCandidate[];
  value: string;
  onChange: (subjectRef: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  // null là chưa gõ gì: hiện PTID đang chọn và cả danh sách
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const selected = subjects.find((item) => item.subjectRef === value);
  const matches =
    query === null || query.trim() === ''
      ? subjects
      : subjects.filter((item) => containsText(item.ptid, query) || containsText(item.ten, query));

  const show = () => {
    setOpen(true);
    setActive(Math.max(0, subjects.findIndex((item) => item.subjectRef === value)));
  };
  const close = () => {
    setOpen(false);
    setQuery(null);
  };
  const choose = (item: SubjectCandidate) => {
    close();
    onChange(item.subjectRef);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((index) => Math.min(Math.max(index + step, 0), matches.length - 1));
    }
    if (event.key === 'Enter' && open && matches[active]) choose(matches[active]);
    if (event.key === 'Escape') close();
  };

  return (
    <>
      {/* Bấm vào chữ thì không mở danh sách */}
      <label htmlFor="ptid-select" onClick={(event) => event.preventDefault()} className="mb-2 block w-fit font-semibold text-slate-900">
        PTID:
      </label>
      <div className="relative w-full max-w-md">
      <input
        id="ptid-select"
        role="combobox"
        aria-expanded={open}
        aria-controls="ptid-options"
        aria-activedescendant={open && matches[active] ? `ptid-option-${active}` : undefined}
        autoComplete="off"
        placeholder="Gõ PTID hoặc tên"
        value={query ?? selected?.ptid ?? ''}
        onFocus={(event) => {
          event.target.select();
          show();
        }}
        onClick={() => !open && show()}
        onBlur={close}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-4 pr-10 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100"
      />
      <span aria-hidden="true" className="pointer-events-none absolute right-4 top-3 text-slate-500">
        ▾
      </span>

      {open && (
        // Giữ con trỏ ở ô gõ khi bấm hoặc kéo trong danh sách
        <div onMouseDown={(event) => event.preventDefault()} className="absolute z-10 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg">
          <div aria-hidden="true" className={`${columns} border-b border-slate-200 bg-slate-50 text-sm font-semibold text-slate-600`}>
            <span>PTID</span>
            <span>Họ tên</span>
          </div>
          <ul id="ptid-options" role="listbox" aria-label="Danh sách PTID" className="max-h-72 overflow-y-auto">
            {matches.map((item, index) => (
              // subjectRef có thể trùng (một PTID nhiều dòng)
              <li
                key={`${item.subjectRef}-${index}`}
                id={`ptid-option-${index}`}
                role="option"
                aria-selected={item.subjectRef === value}
                ref={index === active ? (element) => element?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                onClick={() => choose(item)}
                onMouseEnter={() => setActive(index)}
                className={`${columns} cursor-pointer ${index === active ? 'bg-blue-50' : ''}`}
              >
                <span>{item.ptid ?? '—'}</span>
                <span>{item.ten ?? '—'}</span>
              </li>
            ))}
          </ul>
          {matches.length === 0 && <p className="px-4 py-2 text-slate-500">Không tìm thấy.</p>}
        </div>
      )}
      </div>
    </>
  );
};

export default SubjectSelect;
