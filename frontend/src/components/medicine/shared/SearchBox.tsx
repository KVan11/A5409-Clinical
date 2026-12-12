import { useId } from 'react';

const SearchBox = ({
  label,
  value,
  onChange,
  placeholder,
  noMatch,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  noMatch?: string | false;
}) => {
  const id = useId();
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-2 block w-fit font-semibold text-slate-900">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white px-4 py-3 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100"
      />
      {noMatch && (
        <p role="status" className="mt-2 text-sm text-slate-500">
          {noMatch}
        </p>
      )}
    </div>
  );
};

export default SearchBox;
