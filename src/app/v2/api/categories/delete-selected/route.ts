import type {NextRequest} from 'next/server';
import {categoryBulkDelete} from '@/lib/localBulk176CategoriesWrites';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){return categoryBulkDelete(req);}
