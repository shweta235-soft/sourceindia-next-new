import type { NextRequest } from 'next/server';
import { categoryDetail } from '@/lib/localBulk157ItemCategory';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){return categoryDetail((await params).id);}
import {update as bulk158Update,remove as bulk158Remove} from '@/lib/localBulk158ItemCategoryWrites';
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk158Update(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return bulk158Remove(req,(await params).id);}
