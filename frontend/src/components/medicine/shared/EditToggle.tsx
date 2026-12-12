import { outlineButton } from './buttons';

// Nút bật/tắt chế độ sửa của một thẻ
const EditToggle = ({ editing, disabled, onClick }: { editing: boolean; disabled?: boolean; onClick: () => void }) => (
  <button type="button" onClick={onClick} disabled={disabled} className={outlineButton}>
    <span aria-hidden="true">{editing ? '✓ ' : '✎ '}</span>
    {editing ? 'Xong' : 'Sửa'}
  </button>
);

export default EditToggle;
