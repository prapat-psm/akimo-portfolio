import { getAuth } from '@/server/auth';

// Proxies Better Auth calls from the browser to Neon Auth. Never static.
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ path: string[] }> };

export const GET = (req: Request, ctx: Ctx) => getAuth().handler().GET(req, ctx);
export const POST = (req: Request, ctx: Ctx) => getAuth().handler().POST(req, ctx);
