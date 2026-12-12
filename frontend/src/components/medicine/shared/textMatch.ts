// Tiếng Việt gõ dựng sẵn hay tổ hợp đều so được; không phân biệt hoa thường
const lower = (text: string) => text.normalize('NFC').toLowerCase().trim();

// đ không tách được dấu nên đổi riêng
const removeMarks = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

// Kiểu "chứa". Gõ không dấu thì bỏ qua dấu, gõ có dấu thì phải đúng dấu
export const containsText = (value: string | null, query: string) => {
  const wanted = lower(query);
  const text = lower(value ?? '');
  return wanted === removeMarks(wanted) ? removeMarks(text).includes(wanted) : text.includes(wanted);
};
