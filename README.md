# Kho bài hát karaoke

Ứng dụng web chạy trực tiếp trên trình duyệt (không cần cài Node.js hay server) để quản lý, thống kê và xuất dữ liệu danh sách bài hát karaoke cho ứng dụng tìm tên bài hát của bạn.

## Cách mở sử dụng
Mở trực tiếp tệp `index.html` bằng Chrome / Edge / Firefox.

## 4 trường dữ liệu chính
Mỗi bài hát gồm đúng 4 thông tin theo yêu cầu (kèm `updated_at` để theo dõi thời gian cập nhật):

| Khóa JSON | Cột CSV | Ý nghĩa |
| --- | --- | --- |
| `stt` | `STT` | Số thứ tự bài hát |
| `ten_bai_hat` | `Tên bài hát` | Tên bài hát |
| `ca_si` | `Ca sĩ được ưa chuộng nhất` | Tên ca sĩ hát bài này được ưa chuộng nhất |
| `loi_bai_hat` | `Lời bài hát đầy đủ` | Toàn bộ lời bài hát |
| `updated_at` | `Cập nhật` | Dấu thời gian ISO-8601 lần chỉnh sửa gần nhất |

## Tính năng chính
- **Thống kê trực quan:** tổng số bài, số ca sĩ duy nhất, tiến độ hoàn thiện lời bài hát (`Đã có lời` / `Chưa có / thiếu lời`) và **Top ca sĩ** (bấm để lọc nhanh).
- **Tìm kiếm thông minh (giống app tìm bài hát):** tìm theo STT, tên bài hát, ca sĩ hoặc **1 câu trong lời bài hát**, hỗ trợ **tiếng Việt không dấu**. Nhấn phím `/` để nhảy nhanh vào ô tìm kiếm.
- **Thêm / Sửa / Xem toàn bộ lời / Xoá** bài hát, tự đếm số dòng/số từ và **cảnh báo trùng lặp** (tên bài + ca sĩ).
- **Xuất / Nhập dữ liệu hàng loạt:**
  - **Xuất JSON** để nạp thẳng vào ứng dụng tìm tên bài hát (xem mẫu cấu trúc tại `songs.sample.json`).
  - **Xuất CSV (UTF-8 BOM)** mở bằng Microsoft Excel không bị lỗi font tiếng Việt.
  - **Nhập JSON / CSV** hỗ trợ 2 chế độ: *Gộp thêm & cập nhật* hoặc *Thay thế toàn bộ*.

## Cấu trúc thư mục
```text
kho-bai-hat-karaoke/
├── index.html          # Giao diện chính
├── styles.css          # Giao diện nền tối & responsive
├── app.js              # Xử lý thống kê, tìm kiếm, CRUD, Nhập/Xuất
├── data/
│   └── songs.js        # Dữ liệu mẫu khởi tạo (chạy được khi mở file://)
├── songs.sample.json   # Mẫu schema JSON để đồng bộ với app tìm bài hát
└── README.md           # Hướng dẫn sử dụng
```

## Lưu ý
Dữ liệu chỉnh sửa được tự động lưu trong `localStorage` của trình duyệt. Hãy định kỳ bấm **Xuất JSON** để sao lưu và đồng bộ vào ứng dụng tìm tên bài hát của bạn.
