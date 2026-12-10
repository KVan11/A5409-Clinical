// 'YYYY-MM-DD' → 'dd/mm/yyyy'; không có ngày thì trả null
export const formatDate = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
};
