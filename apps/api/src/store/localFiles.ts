import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, '../../uploads');
const API_BASE = process.env.VITE_API_URL || `http://localhost:${process.env.PORT || 3001}`;

export async function saveLocalFile(
  buffer: Buffer,
  relativePath: string,
  _contentType: string
): Promise<string> {
  const fullPath = path.join(UPLOAD_DIR, relativePath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, buffer);
  const urlPath = `/uploads/${relativePath.replace(/\\/g, '/')}`;
  return `${API_BASE}${urlPath}`;
}

export function getUploadDir(): string {
  return UPLOAD_DIR;
}
