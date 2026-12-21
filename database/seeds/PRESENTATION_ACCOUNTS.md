# Tài khoản thuyết trình CineHub

Bộ demo gồm **28 tài khoản: 16 CUSTOMER, 8 DISTRIBUTOR, 4 ADMIN**. Tên và email là dữ liệu giả định. Gmail dành cho khách hàng; nhà phân phối dùng tên miền công ty, quản trị viên dùng cinehub.vn. Đây không phải hộp thư đã được đăng ký hoặc xác minh, không dùng để gửi email.

## Cài đặt

Trên database QA mới đã có schema, seed build-2 hiện tại tạo đủ 28 danh tính trong cùng transaction. Lệnh presentation bên dưới chỉ để xem trước hoặc cập nhật riêng một database Build-2 đã có dữ liệu:

```powershell
npm run seed:build2
npm run seed:presentation
npm run seed:presentation -- --apply
```

Không có `--apply`: chỉ kiểm tra và in kế hoạch, không đổi dữ liệu. Cần NODE_ENV khác production, DATABASE_URL đúng database demo và CINEHUB_ALLOW_DEMO_SEED=1. Tùy chọn `--report=<absolute-path.json>` lưu biên nhận không chứa hash hoặc mật khẩu.

Trên database đã có 17 tài khoản seed cũ, hai lệnh presentation chuyển đổi tại chỗ và giữ ID. Runner build-2 hiện tại cũng có thể nâng cấp tại chỗ và chạy lại bằng email mới mà không tạo trùng. Không chạy runner lịch sử trên database đã đổi email; chế độ --legacy-identities chỉ dành cho database/schema lịch sử riêng và sẽ từ chối nếu đã có danh tính mới.

## Dữ liệu được giữ

Script đối chiếu 17 email cũ với manifest, đổi email/họ tên trên đúng ID. Giữ nguyên mật khẩu, role, trạng thái user và trạng thái duyệt nhà phân phối, nên phim/vé/lịch sử vẫn thuộc đúng chủ. Chỉ đổi tên công ty/người đại diện của profile NPH. Thêm 9 Customer và 2 Admin; các tài khoản mới dùng hash mật khẩu tài khoản mẫu cùng vai trò. Không đặt lại mật khẩu tài khoản cũ. Không xóa hoặc sửa tài khoản phát sinh từ test đăng ký. 28 là số tài khoản trong manifest, không khẳng định cả database chỉ có 28 user.

Script dừng và rollback nếu thiếu fixture, trùng email cũ/mới, sai role hoặc email đích thuộc tên khác. Chạy lại không tạo thêm user. Lần áp dụng vào database hiện tại giữ trạng thái đã bị thay đổi trong các lượt test trước; database QA vừa seed mới sẽ giữ trạng thái ban đầu của seed.

## Đăng nhập và kiểm thử

Ví dụ: Admin minhkhoa.nguyen@cinehub.vn; Customer camgiang.tran2106@gmail.com; Distributor giabao.nguyen@anhsaofilm.vn. Mật khẩu vẫn như trước khi đổi. Không đưa mật khẩu vào Git/tài liệu công khai.

Các script/test-case đã hard-code email cũ sẽ phải đổi dữ liệu đầu vào theo presentation-accounts.csv. Không thay bằng chứng chạy lịch sử hoặc đổi nhãn baseline cũ. Giữ bộ fixture build-1/build-2 cũ trên database QA riêng nếu cần tái lập test lịch sử. Profile Katalon presentation chỉ cung cấp email mới, vẫn cần cấu hình mật khẩu/autRoot/tester và baseline hợp lệ trước khi chạy.

Danh mục nguồn: presentation-accounts.json. Bảng đối chiếu: presentation-accounts.csv. Script thực thi: presentation-accounts.mjs. Tài liệu người dùng: docs/demo/Danh_muc_tai_khoan_demo.docx.

Trạng thái tài khoản, trạng thái duyệt và mục đích từng tài khoản đã có trong JSON/CSV/DOCX. Quy trình xác minh sau merge, baseline Katalon và danh sách tham chiếu cũ được giữ có chủ đích: [hướng dẫn bàn giao](../../docs/demo/README.md).
