import type {NextRequest} from 'next/server';
import {bulk181Read} from '@/lib/localBulk181EnquiriesReads';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{enquiry_number:string}>}){const p=await params;return bulk181Read(req,p.enquiry_number,'detail');}
import {bulk181Write} from '@/lib/localBulk181EnquiriesWrites';
export async function DELETE(req:NextRequest,{params}:{params:Promise<{enquiry_number:string}>}){const p=await params;return bulk181Write(req,'delete',{id:p.enquiry_number});}
