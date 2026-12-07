/** Seller's own rejection/approval message. This is deliberately distinct from the admin-only seller-message/:id route. */
import 'server-only';
import type {NextRequest} from 'next/server';
import type {RowDataPacket} from 'mysql2/promise';
import {ownBearer} from '@/lib/localBulk183UsersCore';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

export const runtime = 'nodejs';
const headers = {'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'};
const reply = (data:unknown,status=200):Response => Response.json(data,{status,headers});

export async function GET(request:NextRequest):Promise<Response> {
  // Never trust a userId from a URL or body. Derive the identity from the signed bearer token.
  const db = localAccountDatabase();
  if (!db) return reply({message:'Local account database unavailable'},503);
  try {
    const actor = await ownBearer(request);
    if (!actor) return reply({message:'Seller sign-in required'},401);
    if (Number(actor.user.is_seller)!==1) return reply({message:'Seller account required'},403);
    const [rows] = await db.execute<RowDataPacket[]>(
      'SELECT message FROM seller_messages WHERE user_id=? ORDER BY seller_message_id ASC LIMIT 1',
      [actor.id],
    );
    return reply({message:rows.length?'Seller message fetched successfully':'Seller message not found',
      data:rows[0]?{message:String(rows[0].message??'')}:null});
  } catch (error) {
    console.error('Seller own-message lookup unavailable',error instanceof Error?error.message:'Unknown error');
    return reply({message:'Seller message temporarily unavailable'},503);
  }
}
