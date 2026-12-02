import type {NextRequest} from 'next/server';
import {bulk181Write} from '@/lib/localBulk181EnquiriesWrites';
export const runtime='nodejs';
export async function POST(req:NextRequest){return bulk181Write(req,'submit-otp');}
