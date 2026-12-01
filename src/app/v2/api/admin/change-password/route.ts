import {bulk196AdminChangePassword} from '@/lib/localBulk196AdminAuth';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request:Request){return bulk196AdminChangePassword(request);}
