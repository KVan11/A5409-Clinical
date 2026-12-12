import type { DemographicsItem } from '../../../types/medicine';

interface Option {
  field: string;
  label: string;
  // Ô "ghi rõ" đi kèm
  detail?: string;
}

// Câu hỏi và ô tick theo đúng thứ tự trên phiếu frmDEM01
export const QUESTIONS: { title: string; columns: 1 | 2; options: Option[] }[] = [
  {
    title: '2. Dân tộc:',
    columns: 2,
    options: [
      { field: 'DanToc_Kinh', label: 'Kinh' },
      { field: 'DanToc_KhongBiet', label: 'Không biết' },
      { field: 'DanToc_Khac', label: 'Khác, ghi rõ', detail: 'DanToc_CuThe' },
      { field: 'DanToc_KhongNoi', label: 'Không muốn trả lời' },
    ],
  },
  {
    title: '3. Chủng tộc:',
    columns: 2,
    options: [
      { field: 'ChungToc_ChauA', label: 'Châu Á' },
      { field: 'ChungToc_KhongBiet', label: 'Không biết' },
      { field: 'ChungToc_Khac', label: 'Khác, ghi rõ', detail: 'ChungToc_CuThe' },
      { field: 'ChungToc_KhongNoi', label: 'Không muốn trả lời' },
    ],
  },
  {
    title: '4. Giới tính sinh học',
    columns: 1,
    options: [
      { field: 'GTSinhHoc_Nam', label: 'Nam' },
      { field: 'GTSinhHoc_Nu', label: 'Nữ' },
      { field: 'GTSinhHoc_KhongBiet', label: 'Không rõ' },
    ],
  },
  {
    title: '5. Giới tính tự nhận',
    columns: 1,
    options: [
      { field: 'GTTN_Nam', label: 'Nam' },
      { field: 'GTTN_Nu', label: 'Nữ' },
      { field: 'GTTN_NuChuyenGioi', label: 'Chuyển giới nữ' },
      { field: 'GTTN_NamChuyenGioi', label: 'Chuyển giới nam' },
      { field: 'GTTN_Queer', label: 'Queer' },
      { field: 'GTTN_ThayDoi', label: 'Giới tính thay đổi hoặc giới tính không xác định' },
      { field: 'GTTN_Khac', label: 'Khác, ghi rõ:', detail: 'GTTN_Khac_GhiRo' },
      { field: 'GTTN_KhongNoi', label: 'Không muốn trả lời' },
    ],
  },
];

// Những ô còn thiếu của phiếu (server cũng kiểm tra lại)
export const missingFields = (item: DemographicsItem) => {
  const blank = (field: string) => String(item[field] ?? '').trim() === '';
  const missing = blank('Ten') ? ['Tên'] : [];
  for (const { title, options } of QUESTIONS) {
    if (!options.some((o) => item[o.field] === true)) missing.push(title.replace(/^\d+\. |:$/g, ''));
    if (options.some((o) => o.detail && item[o.field] === true && blank(o.detail))) missing.push('ô "ghi rõ"');
  }
  return missing;
};
