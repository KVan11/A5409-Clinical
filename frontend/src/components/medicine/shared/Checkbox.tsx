// Ô tick kèm nhãn; không có onChange thì chỉ xem
const Checkbox = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | boolean | null | undefined;
  onChange: ((checked: boolean) => void) | undefined;
}) => (
  <label className="flex items-start gap-2">
    <input
      type="checkbox"
      checked={value === true}
      disabled={!onChange}
      onChange={(event) => onChange?.(event.target.checked)}
      // null hiện dấu – để khác với ô không tick
      ref={(element) => {
        if (element) element.indeterminate = value === null && !onChange;
      }}
      className="mt-1 size-4 accent-blue-600"
    />
    <span>{label}</span>
  </label>
);

export default Checkbox;
