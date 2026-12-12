const TextField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | boolean | null | undefined;
  onChange: ((text: string) => void) | undefined;
}) =>
  onChange ? (
    <input
      aria-label={label}
      value={typeof value === 'string' ? value : ''}
      onChange={(event) => onChange(event.target.value)}
      className="rounded-lg border border-slate-300 px-2 py-1"
    />
  ) : (
    <span className="font-medium text-slate-900">{typeof value === 'string' ? value : '—'}</span>
  );

export default TextField;
