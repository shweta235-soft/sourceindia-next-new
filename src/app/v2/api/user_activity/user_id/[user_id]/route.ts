import {userActivityByUser} from '@/lib/localBulk148UserActivity';
type Context={params:Promise<{user_id:string}>};
export async function GET(_req:Request,{params}:Context){return userActivityByUser((await params).user_id);}
