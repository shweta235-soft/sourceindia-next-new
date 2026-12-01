import { categoryGraph } from '@/lib/localBulk175Categories';
export const runtime='nodejs';
export async function GET(){return categoryGraph('products');}
