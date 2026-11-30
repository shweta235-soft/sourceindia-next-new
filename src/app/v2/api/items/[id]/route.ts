import type {NextRequest} from 'next/server';
import {itemsRead} from '@/lib/localBulk159Items';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){return itemsRead(req,'by-id',(await params).id);}

import {updateItem,deleteItem} from '@/lib/localBulk160ItemsWrites';
export async function PUT(req:NextRequest,{params}:{params:Promise<{id:string}>}){return updateItem(req,(await params).id);}
export async function DELETE(req:NextRequest,{params}:{params:Promise<{id:string}>}){return deleteItem(req,(await params).id);}
