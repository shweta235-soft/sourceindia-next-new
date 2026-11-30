import type {NextRequest} from 'next/server';
import {serverSideSubCategories} from '@/lib/localBulk151SubCategories';
export function GET(req:NextRequest){return serverSideSubCategories(req);}
