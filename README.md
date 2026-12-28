# Kho bài hát karaoke cập nhật

Ứng dụng web offline (không cần cài server) để quản lý, thống kê, tìm kiếm và đồng bộ kho bài hát karaoke với ứng dụng **`vkara`** (`huynguyenscb/vkara`).

## Hai tệp danh mục chính (tách riêng)
Tổng cộng hiện có **725 bài hát phổ biến đã lọc trùng** (bao phủ đầy đủ 50 bài hiện có trong `vkara`):

| Tệp dữ liệu | Số bài | Nội dung |
| --- | ---: | --- |
| `data/nhac-viet.json` & `.csv` | **638** | Nhạc Việt (Bolero/Trữ tình, Nhạc Trịnh, Tiền chiến, Quê hương/Dân ca, Làn Sóng Xanh 9x–2000s, Nhạc trẻ 2010–2025, Indie/Acoustic, Rap/R&B, Rock, Nhạc Xuân/Tết, Cách mạng, Nhạc phim...) |
| `data/nhac-ngoai-loi-viet.json` & `.csv` | **87** | Nhạc ngoại lời Việt (Nhạc Hoa, Nhạc Pháp, Nhạc Nga, Nhạc Anh, Nhạc Hàn, Nhạc Nhật, Nhạc Latin lời Việt kèm cột `ten_goc` nguồn gốc) |

> **Lưu ý bản quyền:** Repo này ở chế độ công khai và tuân theo đúng quy tắc của `vkara` (*không lưu toàn văn lời bài hát có bản quyền*). Trường `loi_bai_hat` được để trống sẵn để bạn tự bổ sung **câu gợi ý tìm kiếm ngắn (`lyricCues`)** hoặc nhập nguồn lời hợp lệ cục bộ của riêng bạn.

## Cấu trúc mỗi bản ghi
| Trường JSON | Cột CSV | Ý nghĩa |
| --- | --- | --- |
| `stt` | `STT` | Số thứ tự trong từng tệp |
| `id` | `ID` | Mã duy nhất (`vn-0001`, `fn-0001`...) |
| `ten_bai_hat` | `Tên bài hát` | Tên bài hát |
| `ca_si` | `Ca sĩ được ưa chuộng nhất` | Tên ca sĩ hát bài này được ưa chuộng nhất |
| `phan_loai` | `Phân loại` | `vn` (Nhạc Việt) hoặc `foreign_vn` (Nhạc ngoại lời Việt) |
| `the_loai` | `Thể loại` | Thể loại / nguồn nhạc |
| `ten_goc` | `Nguồn gốc / Tên gốc` | Ghi chú nguồn gốc (cho nhạc ngoại lời Việt) |
| `loi_bai_hat` | `Lời bài hát đầy đủ` | Lời bài hát hoặc các dòng câu gợi ý tìm kiếm |
| `updated_at` | `Cập nhật` | Dấu thời gian ISO-8601 |

## Cách sử dụng
1. Mở trực tiếp `index.html` bằng trình duyệt Chrome / Edge / Firefox.
2. Dùng 3 tab **`Tất cả`**, **`Nhạc Việt`**, **`Nhạc ngoại lời Việt`** để quản lý và lọc theo thể loại / ca sĩ / trạng thái lời.
3. Tìm kiếm tiếng Việt **không dấu** theo STT, ID, tên bài, tên gốc, ca sĩ, thể loại hoặc lời (nhấn `/` để focus nhanh).
4. Xuất dữ liệu trực tiếp:
   - **`↓ Nhạc Việt (JSON)`** → `nhac-viet.json`
   - **`↓ Nhạc ngoại (JSON)`** → `nhac-ngoai-loi-viet.json`
   - **`↓ Xuất CSV`** → mở bằng Excel không lỗi font tiếng Việt (UTF-8 BOM)
   - **`⇄ Xuất chuẩn vkara`** → xuất JSON đúng schema `SongSeedRecord` (`id`, `title`, `originalTitle`, `artists`, `category`, `lyricCues`, `updatedAt`) để nạp thẳng vào `vkara`.
5. Mở rộng lên **vài ngàn bài**: chuẩn bị file CSV/JSON theo đúng cột trên (ví dụ danh sách Arirang/tủ nhạc bạn đang sở hữu) rồi bấm **`↑ Nhập JSON / CSV`** → chọn *Gộp thêm & cập nhật*.

- **Tab `© Tác giả & Cập nhật`:** hiển thị bản quyền tác giả **Huy Nguyễn (Tháng 12/2026)** và nút **`↻ Cập nhật ứng dụng từ GitHub`** kết nối trực tiếp tới `version.json` + 2 tệp danh mục trên GitHub (yêu cầu kết nối Internet, giữ lại lời/bài riêng đã thêm trên máy).

## Cấu trúc thư mục
```text
kho-bai-hat-karaoke/
├── index.html
├── styles.css
├── app.js
├── version.json               # Thông tin phiên bản & URL cập nhật từ GitHub
├── data/
│   ├── nhac-viet.json
│   ├── nhac-viet.csv
│   ├── nhac-ngoai-loi-viet.json
│   ├── nhac-ngoai-loi-viet.csv
│   └── songs.js               # Nạp sẵn cho file:// không cần server
├── songs.sample.json
└── README.md
```
