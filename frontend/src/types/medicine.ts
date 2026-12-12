// Phản hồi của GET /api/medicine/status
export interface MedicineStatus {
  status: 'ok';
  database: 'connected';
}

// Một bệnh nhân trong danh sách
export interface SubjectCandidate {
  // ID do server cấp
  subjectRef: string;
  // Giữ nguyên giá trị đã lưu
  ptid: string | null;
  ten: string | null;
  // 'YYYY-MM-DD' hoặc null
  ngaySinh: string | null;
}

// Tổng quan: chỉ PTID
export interface SubjectOverview {
  subjectRef: string;
  ptid: string | null;
}

// Một dòng DEM-02a của người tham gia
export interface BasicInformationItem {
  ten: string | null;
}

export interface BasicInformation {
  subjectRef: string;
  ptid: string | null;
  // Thường 0 hoặc 1 dòng; PTID trùng thì có nhiều dòng, không gộp
  items: BasicInformationItem[];
}

// Một phiếu DEM-01: tên khóa đúng tên cột; ô tick là boolean, ô chữ là string
export type DemographicsItem = Record<string, string | boolean | null>;

export interface Demographics {
  subjectRef: string;
  ptid: string | null;
  items: DemographicsItem[];
}

// Một lần đo của bảng dấu hiệu sống CLI-06; ngày dạng 'YYYY-MM-DD'
export interface Measurement {
  id?: number;
  tuan: string | null;
  ngay: string | null;
  canNang: number | null;
  chieuCao: number | null;
  nhipTim: number | null;
  huyetAp: string | null;
  phuongPhap: string | null;
  nhipTho: number | null;
  nhietDo: number | null;
  ghiChu: string | null;
  canBo: string | null;
  ngayKy: string | null;
}

// Một dòng bảng CLI-06 phẳng (nút "Xem toàn bộ")
export interface AllMeasurementRow extends Measurement {
  id: number;
  aid: number | null;
  ptid: string | null;
}

export interface Measurements {
  subjectRef: string;
  ptid: string | null;
  // Mỗi phiếu CLI-06a có nhiều lần đo
  sheets: { rows: Measurement[] }[];
}
