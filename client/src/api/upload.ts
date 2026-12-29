import { getActiveToken } from '@/store/auth';
import { BASE_URL } from './request';

interface UploadEnvelope {
  code: number;
  message: string;
  data?: { url: string };
}

/** 上传图片并返回服务端相对路径（如 /uploads/202611/xxx.jpg） */
export function uploadImage(filePath: string): Promise<string> {
  const token = getActiveToken();

  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: `${BASE_URL}/api/uploads`,
      filePath,
      name: 'file',
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (res) => {
        try {
          const body = JSON.parse(res.data) as UploadEnvelope;
          if (res.statusCode >= 200 && res.statusCode < 300 && body.code === 0 && body.data) {
            resolve(body.data.url);
            return;
          }
          reject(new Error(body.message || '上传失败'));
        } catch {
          reject(new Error('上传失败'));
        }
      },
      fail: (err) => reject(new Error(err.errMsg || '上传失败')),
    });
  });
}

/** 将服务端相对路径转换为可访问的完整地址 */
export function fileUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${BASE_URL}${path}`;
}
