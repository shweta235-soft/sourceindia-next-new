import type {NextRequest} from 'next/server';
import {deleteSelectedSubCategories} from '@/lib/localBulk151SubCategories';
export function DELETE(req:NextRequest){return deleteSelectedSubCategories(req);}
