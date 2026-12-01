import {categoryCount} from '@/lib/localBulk174Categories';
export const runtime='nodejs';
export async function GET(){return categoryCount();}
