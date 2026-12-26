# ToanKit trên Cloudflare Pages

Website tĩnh. Các tệp người dùng chọn được xử lý trong trình duyệt.

## Triển khai

- Kéo thả thư mục public hoặc tệp toandn-kit-pages.zip vào Cloudflare Pages Direct Upload.
- Khi kết nối Git, đặt lệnh build là `npm run build`, thư mục đầu ra là `public` và thư mục gốc là gốc kho mã.
- Khi dùng CLI, chạy `npm ci`, `npx wrangler login` và `npm run deploy`. Tên dự án mặc định là `toandn-kit` trong wrangler.jsonc.

## Phát triển

Dùng Node.js 22.18 hoặc mới hơn để build. Chạy `npm ci` rồi `npm run dev`. Lệnh `npm test` build lại và kiểm thử bằng Microsoft Edge. Lệnh `npm run preview` chạy bản build bằng Wrangler Pages.

Sau khi sửa mã, chạy `npm run build` để cập nhật cả thư mục public và toandn-kit-pages.zip. Dùng `npm run test:pages` để kiểm tra ZIP qua HTTP cục bộ với Edge.
