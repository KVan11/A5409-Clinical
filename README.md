# A5409 Clinical

## Giới thiệu

Đã có tài khoản Google, Facebook hay HUST thì cứ dùng luôn. Thích tạo tài khoản riêng bằng email và mật khẩu cũng được. Auth System lo phần xác thực và liên kết tài khoản, để bạn đăng nhập gọn hơn, vào việc nhanh hơn.

Sau khi đăng nhập, bạn có thể làm việc với phân hệ Medicine, nơi các biểu mẫu A5409 từ ứng dụng Access đang từng bước được đưa lên web. Từ tra cứu người tham gia, xem thông tin nhân khẩu học và dấu hiệu sống đến tải lịch hẹn, đơn thuốc ra Excel, các thao tác đều thực hiện ngay trên trình duyệt.

## Chức năng

| Phân hệ | Chức năng đã có trong mã nguồn |
| --- | --- |
| Tài khoản | Đăng ký, đăng nhập bằng email/mật khẩu; đăng nhập Google, Facebook, HUST; xem hồ sơ |
| Phiên đăng nhập | Access token JWT, làm mới phiên bằng refresh token, đăng xuất |
| Người tham gia | Danh sách, tìm kiếm theo PTID, xem tổng quan và thông tin cơ bản |
| Nhân khẩu học | Xem dữ liệu biểu mẫu trong trang chi tiết người tham gia |
| Dấu hiệu sống | Xem các lần đo theo người tham gia hoặc bảng toàn bộ dữ liệu |
| Lịch hẹn | Xuất Excel lịch hẹn theo người tham gia |
| Đơn thuốc | Chọn người tham gia và tuần, xem nhóm/cân nặng, xuất Excel đơn thuốc |

### Giao diện minh họa

Các ảnh dưới đây minh họa phần xác thực.

<details>
<summary><strong>Xem ảnh đăng nhập, đăng ký và hồ sơ</strong></summary>

#### Đăng nhập

![Giao diện đăng nhập](https://github.com/user-attachments/assets/59f9e663-ef75-4707-beef-c41b4968d4ae)

#### Đăng ký

![Giao diện đăng ký](https://github.com/user-attachments/assets/41573527-13a5-4fc6-8a74-e92b945585a6)

#### Sau khi đăng nhập

![Giao diện sau khi đăng nhập](https://github.com/user-attachments/assets/099abaf0-d1e6-4da3-86e3-07ef28f2ee44)

</details>

## Kiến trúc

```mermaid
flowchart LR
    Browser["Trình duyệt"] --> Frontend["React + Vite<br/>localhost:5173"]
    Frontend -->|"/api/auth · Vite proxy"| Auth["Auth API<br/>localhost:3000"]
    Frontend -->|"/api/medicine · Bearer JWT"| Medicine["Medicine API<br/>localhost:3001"]
    Auth --> Prisma["Prisma"]
    Prisma --> AuthDB[("PostgreSQL · Auth")]
    Auth --> Providers["Google · Facebook · HUST"]
    Medicine --> MedicineDB[("PostgreSQL · Medicine")]
    Medicine --> Python["Python + lxml"]
    Python --> Excel["Excel theo mẫu .xlsx"]
```

| Thành phần | Công nghệ | Vai trò |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Axios | Giao diện, điều hướng, gọi API và tải file |
| Auth backend | Node.js, Express 5, Prisma, bcryptjs, JWT | Quản lý tài khoản và phiên đăng nhập; Swagger UI |
| Medicine backend | Node.js, Express 5, `pg`, JWT | Kiểm tra quyền, đọc dữ liệu Medicine, điều phối xuất Excel |
| Xử lý Excel | Python, lxml | Điền dữ liệu vào mẫu VS-01 và CLI-18 |
| Kiểm thử | Vitest, Testing Library, Supertest, Python unittest | Kiểm tra giao diện, API và xử lý file |
| CI | GitHub Actions | Build, lint frontend và chạy test khi push `main` hoặc mở PR vào `main` |

### Luồng xác thực

1. Người dùng đăng nhập qua Auth API và nhận access token cùng refresh token.
2. Frontend gửi access token trong header `Authorization: Bearer <token>` khi gọi API được bảo vệ.
3. Medicine xác minh chữ ký JWT bằng khóa dùng chung với Auth, sau đó tra role đó trong bảng `Roles` của Medicine để lấy quyền.
4. Khi gặp lỗi `401`, frontend thử làm mới access token và gửi lại yêu cầu một lần.

Access token có thời hạn **15 phút**; refresh token có thời hạn **7 ngày**. Auth chỉ lưu bản băm SHA-256 của refresh token trong database và thay token sau mỗi lần làm mới thành công.

## Cấu trúc thư mục

```text
Auth-System/
├── backend/                 # API xác thực
│   ├── prisma/              # Schema User, Role, Permission, RefreshToken
│   └── src/                 # Routes, controllers, services, middleware, tests
├── frontend/                # Ứng dụng React
│   ├── src/
│   │   ├── api/             # HTTP clients và quản lý phiên đăng nhập
│   │   ├── components/      # Thành phần giao diện dùng chung
│   │   └── pages/           # Auth, hồ sơ và các trang Medicine
│   └── tests/               # Kiểm thử giao diện và API clients
├── medicine-backend/        # API dữ liệu lâm sàng
│   ├── src/modules/         # Người tham gia, DEM-01, CLI-06, xuất Excel
│   ├── python/              # Xử lý mẫu Excel và test Python
│   ├── templates/           # Mẫu Excel VS-01, CLI-18
│   └── tests/               # Kiểm thử API và nghiệp vụ
└── .github/workflows/       # Cấu hình CI
```

## Cài đặt

Các lệnh bên dưới dùng **PowerShell**, bắt đầu từ thư mục gốc repository nếu không ghi chú khác.

### 1. Chuẩn bị môi trường

| Công cụ | Môi trường dùng trong CI |
| --- | --- |
| Node.js | 24 |
| Python | 3.11 |
| PostgreSQL | Cần cài riêng để chạy ứng dụng với database thật |
| Git | Dùng để lấy mã nguồn |

### 2. Lấy mã nguồn và cài thư viện

```powershell
git clone https://github.com/KVan11/Auth-System.git
cd Auth-System
```

Cài thư viện lần lượt cho từng phần:

```powershell
cd backend
npm install

cd ../medicine-backend
npm install
python -m pip install -r python/requirements.txt

cd ../frontend
npm install

cd ..
```

### 3. Cấu hình biến môi trường

Trong mỗi thư mục `backend`, `medicine-backend` và `frontend`, sao chép file `.env.example` thành `.env`. Nếu đã có `.env` thì dùng file hiện tại.

Mở các file `.env` và điền cấu hình:

| File | Cần điền |
| --- | --- |
| `backend/.env` | `DATABASE_URL`: kết nối database Auth; `JWT_SECRET`: khóa bí mật; `GOOGLE_CLIENT_ID`: Client ID của Google; `HUST_AUTH_API_URL`: địa chỉ API xác thực HUST |
| `medicine-backend/.env` | `MEDICINE_DATABASE_URL`: kết nối database Medicine ; `MEDICINE_JWT_SECRET`: khóa bí mật giống Auth |
| `frontend/.env` | `VITE_GOOGLE_CLIENT_ID`: giống Client ID ở backend; `VITE_FB_APP_ID`: App ID của Facebook |

Hai backend dùng database và tài khoản kết nối riêng. Giá trị `MEDICINE_JWT_SECRET` phải giống `JWT_SECRET`.

### 4. Khởi tạo database Auth

Tạo database PostgreSQL theo `DATABASE_URL`, rồi chạy trong thư mục `backend`:

```powershell
cd backend
npx prisma generate
npx prisma db push
```

Với database phát triển mới, cần chuẩn bị dữ liệu role trong database:

- Tạo role có `id = 2`, ví dụ tên `USER`: đăng ký và tạo tài khoản qua nhà cung cấp hiện gán `role_id = 2`.
- Tạo role có tên **trùng chính xác** với cột `Name` trong bảng `Roles` của Medicine (ví dụ `Admin`) nếu cần truy cập Medicine.
- Sau khi đăng ký tài khoản thử nghiệm, gán `role_id` của tài khoản đó sang role đó, rồi đăng nhập lại để nhận token chứa role mới.

### 5. Chạy ba ứng dụng

Mở **ba terminal**, mỗi terminal bắt đầu từ thư mục gốc repository.

**Terminal 1 — Auth API**

```powershell
cd backend
npm run dev
```

**Terminal 2 — Medicine API**

```powershell
cd medicine-backend
npm run dev
```

**Terminal 3 — Frontend**

```powershell
cd frontend
npm run dev
```

| Địa chỉ | Nội dung |
| --- | --- |
| http://localhost:5173 | Giao diện ứng dụng |
| http://localhost:3000/api-docs | Swagger UI của Auth API |
| http://localhost:3001/api/medicine/status | Kiểm tra kết nối database Medicine, không yêu cầu đăng nhập |

Frontend gọi Auth qua Vite proxy `/api` đến cổng `3000`; Medicine được gọi qua `VITE_MEDICINE_API_URL`. Nếu đổi cổng hoặc origin, cập nhật các cấu hình liên quan và khởi động lại dịch vụ.

### 6. Thử luồng sử dụng

1. Mở giao diện, đăng ký và đăng nhập bằng email/mật khẩu.
2. Dùng tài khoản có role được cấp quyền trong bảng `Roles` để mở `/medicine`.
3. Vào danh sách người tham gia, tìm PTID và mở trang chi tiết để xem thông tin cơ bản, DEM-01 hoặc tải lịch hẹn.
4. Vào **Dấu hiệu sống (CLI-06)** để xem theo PTID hoặc xem toàn bộ.
5. Vào **Đơn thuốc (CLI-18)**, chọn người tham gia và tuần, rồi tải file Excel.

## API

### Auth · `/api/auth`

| Phương thức | Endpoint | Chức năng |
| --- | --- | --- |
| `POST` | `/register` | Đăng ký tài khoản |
| `POST` | `/login` | Đăng nhập email/mật khẩu |
| `POST` | `/google` | Đăng nhập bằng Google ID token |
| `POST` | `/facebook` | Đăng nhập bằng Facebook access token |
| `POST` | `/hust` | Đăng nhập bằng tài khoản HUST |
| `POST` | `/refresh` | Đổi refresh token lấy cặp token mới |
| `POST` | `/logout` | Thu hồi refresh token được gửi lên |
| `GET` | `/me` | Lấy hồ sơ người dùng, yêu cầu Bearer JWT |

Xem request/response chi tiết tại Swagger UI khi Auth backend đang chạy.

### Medicine · `/api/medicine`

Tất cả endpoint dưới đây, trừ `/status`, yêu cầu Bearer JWT hợp lệ và quyền tương ứng trong bảng `Roles` (mức quyền: Xem 1, Xóa 2, Sửa 4, Thêm 8).

| Phương thức | Endpoint | Chức năng |
| --- | --- | --- |
| `GET` | `/status` | Kiểm tra dịch vụ và kết nối database |
| `GET` | `/access` | Kiểm tra quyền vào Medicine |
| `GET` | `/subjects` | Danh sách người tham gia |
| `GET` | `/subjects/:subjectRef` | Tổng quan người tham gia |
| `GET` | `/subjects/:subjectRef/basic-information` | Thông tin cơ bản |
| `GET` | `/subjects/:subjectRef/demographics` | Phiếu nhân khẩu học DEM-01 |
| `GET` | `/subjects/:subjectRef/measurements` | Dấu hiệu sống theo người tham gia |
| `GET` | `/measurements/all` | Bảng dấu hiệu sống toàn bộ |
| `GET` | `/prescription/weeks` | Danh sách tuần dùng cho đơn thuốc |
| `GET` | `/subjects/:subjectRef/prescription?week=<id>` | Xem nhóm và cân nặng theo tuần |
| `GET` | `/subjects/:subjectRef/exports/visit-schedule` | Tải Excel lịch hẹn VS-01 |
| `GET` | `/subjects/:subjectRef/exports/prescription?week=<id>` | Tải Excel đơn thuốc CLI-18 |

`subjectRef` lấy từ kết quả API danh sách người tham gia, không thay trực tiếp bằng PTID. Tham số `week` là ID của bản ghi tuần trong `CuocHen`, lấy từ `/prescription/weeks`; xuất đơn thuốc bắt buộc có tham số này.

## Kiểm thử

Mở terminal trong thư mục muốn kiểm tra (`backend`, `medicine-backend` hoặc `frontend`), rồi chạy:

```powershell
npm test
```

Trong `medicine-backend`, chạy thêm test Python:

```powershell
npm run test:python
```

Trong `frontend`, kiểm tra lỗi code bằng:

```powershell
npm run lint
```

Cần cài thư viện và tạo Prisma Client trước khi kiểm thử. Các test mặc định không cần database thật; test xuất Excel cần Python và các thư viện trong `python/requirements.txt`.

Để build, chạy lệnh sau trong thư mục ứng dụng tương ứng:

```powershell
npm run build
```

Sau build, hai backend có thể chạy bằng `npm start` trong thư mục tương ứng. Frontend dùng `npm run preview` để xem thử bản build; lệnh này không thay thế cấu hình triển khai production.

## Xử lý lỗi thường gặp

| Hiện tượng | Cần kiểm tra |
| --- | --- |
| Auth dừng khi khởi động | `JWT_SECRET` đã được điền trong `backend/.env` |
| Đăng ký lỗi quan hệ role | Bảng `Role` đã có bản ghi `id = 2` |
| Medicine trả `401` | Token còn hiệu lực và hai khóa JWT trùng nhau |
| Medicine trả `403` | Tên role trùng cột `Name` trong `Roles` và có quyền cho thao tác đó; đăng nhập lại sau khi đổi role |
| Medicine trả `503` | URL kết nối, PostgreSQL và các bảng/view cần thiết |
| Xuất Excel thất bại | Lệnh `MEDICINE_PYTHON`, thư viện lxml và file mẫu trong `templates/` |
| Xuất đơn thuốc trả `422` | Thông báo dữ liệu còn thiếu trong phản hồi API, chẳng hạn SID |
| Frontend không gọi được API | Hai backend đã chạy, cổng/proxy đúng và origin khớp cấu hình |

## Tác giả

**Nguyễn Thị Khánh Vân** · MSSV **20235869**
