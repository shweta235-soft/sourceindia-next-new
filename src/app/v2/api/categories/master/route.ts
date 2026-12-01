import { categoryMaster } from '@/lib/localBulk175Categories';
export const runtime='nodejs';
export async function GET(){return categoryMaster();}
