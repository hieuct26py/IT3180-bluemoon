import { loadEnv } from 'vite';
import { checkPreview } from './deployment.mjs';

try {
  if (!process.argv[2]) throw new Error('Cách dùng: npm run check:preview -- <URL giao diện HTTPS>');
  await checkPreview(process.argv[2], loadEnv('production', process.cwd(), 'VITE_'));
  console.log('Đạt kiểm tra đường dẫn con, API, trạng thái cơ sở dữ liệu và CORS. Cần thử đăng nhập trên trình duyệt.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
