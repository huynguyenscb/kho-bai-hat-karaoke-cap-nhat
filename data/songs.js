// Dữ liệu mẫu khởi tạo cho "Kho bài hát karaoke".
// Mở trực tiếp index.html vẫn hoạt động (không cần chạy server).
// Bạn có thể xoá/sửa trực tiếp trên giao diện hoặc bấm "Nhập JSON / CSV" để nạp danh sách thật.
window.INITIAL_KARAOKE_SONGS = [
  {
    stt: 1,
    ten_bai_hat: "Khúc hát mẫu số 1",
    ca_si: "Ca sĩ mẫu A",
    loi_bai_hat:
      "Đây là bài hát mẫu để bạn thử tính năng tìm theo lời.\n" +
      "Gõ một câu bất kỳ không dấu hoặc có dấu vào ô tìm kiếm.\n\n" +
      "Bấm nút Sửa để dán lời bài hát đầy đủ thật của bạn,\n" +
      "hoặc dùng nút Nhập JSON / CSV để cập nhật hàng loạt.",
    updated_at: "2026-12-29T00:00:00+07:00"
  },
  {
    stt: 2,
    ten_bai_hat: "Giai điệu mẫu số 2",
    ca_si: "Ca sĩ mẫu B",
    loi_bai_hat:
      "Ánh đèn sân khấu sáng lên trong đêm nhạc cuối tuần.\n" +
      "Mỗi bài hát đều được đánh số thứ tự rõ ràng để dễ tra cứu.\n\n" +
      "Bạn có thể xuất tệp JSON để nạp thẳng vào ứng dụng tìm tên bài hát,\n" +
      "hoặc xuất CSV mở bằng Excel không lỗi font tiếng Việt.",
    updated_at: "2026-12-29T00:00:00+07:00"
  },
  {
    stt: 3,
    ten_bai_hat: "Bài hát chưa có lời (mẫu)",
    ca_si: "Ca sĩ mẫu A",
    loi_bai_hat: "",
    updated_at: "2026-12-29T00:00:00+07:00"
  }
];
