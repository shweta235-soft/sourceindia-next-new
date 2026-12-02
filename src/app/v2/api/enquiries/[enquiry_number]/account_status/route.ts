import type {NextRequest} from 'next/server';
import {bulk181Write} from '@/lib/localBulk181EnquiriesWrites';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{enquiry_number:string}>}){const p=await params;return bulk181Write(req,'account_status',{id:p.enquiry_number});}
