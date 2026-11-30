import {graph} from '@/lib/localBulk161ItemSubcategory';
export const runtime='nodejs';
export async function GET(){return graph('interests');}
