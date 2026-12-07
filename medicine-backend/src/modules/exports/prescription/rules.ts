// Quy tắc in đơn thuốc CLI-18, dịch từ VBA CommandPrint_Click của frmCLI18.

// Chữ trong bảng Languages (cột VN): ID 138 và 105 (đã đọc 2026-12-01)
export const MA_DON_TEXT = `${' '.repeat(66)}Mã đơn`;
export const TUAN_TEXT = 'Tuần';

// Sheet của file mẫu và nhóm tương ứng (Nhom so sánh không phân biệt hoa/thường như Access)
const GROUP_SHEETS = [
  { sheet: '18.SOC', group: '1', code: 'SOCI' },
  { sheet: '18.2', group: '2', code: '2I' },
  { sheet: '18.3a', group: '3a', code: '3AI' },
  { sheet: '18.3b', group: '3b', code: '3BI' },
  { sheet: '18.4a', group: '4a', code: '4AI' },
  { sheet: '18.4b', group: '4b', code: '4BI' },
];
const ALL_WEEK_SHEET = 'All week9-26';
// Thứ tự sheet trong file mẫu
const SHEET_ORDER = ['18.SOC', ALL_WEEK_SHEET, '18.2', '18.3a', '18.3b', '18.4a', '18.4b'];

// Giống IsNumeric của VBA cho các giá trị thường gặp (số nguyên/thập phân, có thể có dấu)
const isNumeric = (text: string) => /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text.trim());

// Giống CInt của VBA: làm tròn về số chẵn gần nhất khi ở giữa (2.5 → 2, 3.5 → 4)
const cInt = (text: string) => {
  const value = Number(text.trim());
  const floor = Math.floor(value);
  const diff = value - floor;
  if (diff > 0.5) return floor + 1;
  if (diff < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
};

// Mã tuần ghi trong mã đơn, theo CuocHen.ID (TuanCode) và CuocHen.MoTa
export const maDonTuan = (weekId: number, moTa: string | null) => {
  if (weekId >= 90000) return '-2';
  if (weekId >= 30000) return (moTa ?? '').slice(5); // Mid(MoTa, 6)
  if (weekId === 20000) return '0'; // tuyển chọn
  if (weekId === 10000) return '-1'; // sàng lọc
  return '';
};

export interface Cell {
  pos: string;
  value: string | number;
}

export interface SheetParams {
  name: string;
  visible: boolean;
  cells: Cell[];
}

export interface PrescriptionInput {
  ptid: string;
  sid: string;
  nhom: string;
  weekId: number;
  tuan: string | null;
  moTa: string | null;
  canNang: number | null;
}

// Giống params.json Access gửi cho ModifyExcel.exe
export const buildSheets = (input: PrescriptionInput): SheetParams[] => {
  const tuanCode = maDonTuan(input.weekId, input.moTa);
  const group = GROUP_SHEETS.find((item) => item.group === input.nhom.toLowerCase());
  const allWeekVisible = !isNumeric(tuanCode) || (cInt(tuanCode) >= 8 && cInt(tuanCode) <= 26);

  const header = (maDon: string): Cell[] => {
    const cells: Cell[] = [
      { pos: 'A7', value: maDon },
      { pos: 'O12', value: input.ptid },
      { pos: 'T12', value: input.sid },
      { pos: 'J12', value: (input.tuan ?? '').replaceAll(TUAN_TEXT, '') },
    ];
    // Cân nặng null: Access ghi chuỗi rỗng, ô mẫu vốn trống nên bỏ qua
    if (input.canNang !== null) cells.push({ pos: 'E12', value: input.canNang });
    return cells;
  };

  const maDon = `${MA_DON_TEXT}: ${group ? `${group.code}(W${tuanCode})` : ''}`;
  const maDonAllWeek = `${MA_DON_TEXT}: CONT(W${tuanCode})`;

  return SHEET_ORDER.map((name) => {
    if (name === ALL_WEEK_SHEET) {
      return { name, visible: allWeekVisible, cells: allWeekVisible ? header(maDonAllWeek) : [] };
    }
    const visible = group?.sheet === name;
    return { name, visible, cells: visible ? header(maDon) : [] };
  });
};

// Mẫu LIKE của Access: UnicodeToAscii đổi ký tự > 127 thành "?" (đại diện 1 ký tự) → biểu thức chính quy
export const weekPattern = (tuan: string) => {
  let pattern = '';
  for (const char of tuan) {
    const code = char.charCodeAt(0);
    if (code > 127 || char === '?') pattern += '.';
    else if (code < 32) pattern += `&#${code};`;
    else if (char === '*') pattern += '.*';
    else if (char === '#') pattern += '[0-9]';
    else pattern += char.replace(/[.^$+(){}|[\]\\]/g, '\\$&');
  }
  return `^${pattern}$`;
};
