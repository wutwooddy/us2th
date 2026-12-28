// Unified Cloudflare R2 upload handler so legacy /api/cms/upload callers also upload to R2.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export { POST } from '@/app/api/upload/route';
