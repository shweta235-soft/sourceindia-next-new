/** BULK223_PUBLIC_TRACKER — confidential, read-only public ticket tracking. No SQL writes or tokens. */
import 'server-only';
import type {RowDataPacket} from 'mysql2/promise';
import {localAccountDatabase} from '@/lib/localAccountDatabase';

type TrackerRow = RowDataPacket & Record<string,unknown>;
export async function readPublicTicketDetails(number:string,email:string):Promise<{
  ticket:TrackerRow; relatedTickets:TrackerRow[]; replies:TrackerRow[];
}|null>{
  if (!/^SOURCE-INDIA-\d{8}-\d{3}$/.test(number) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254) return null;
  const pool=localAccountDatabase();
  if (!pool) throw Error('TICKET_DB_UNAVAILABLE');
  // All user input is parameter-bound. Never SELECT t.token or return authentication material.
  const [tickets]=await pool.execute<TrackerRow[]>(
    `SELECT t.tickets_id AS id,t.ticket_id,t.fname,t.lname,t.email,t.title,t.phone,t.created_at,
            tc.name AS category_name
      FROM tickets t LEFT JOIN ticket_categories tc
      ON t.category=CAST(tc.ticket_category_id AS CHAR)
      WHERE t.ticket_id=? AND LOWER(t.email)=? AND t.is_complete=1 LIMIT 1`,[number,email]);
  if (!tickets.length) return null;
  const ticket=tickets[0];
  const [relatedTickets]=await pool.execute<TrackerRow[]>(
    `SELECT ticket_id,title,email FROM tickets
      WHERE LOWER(email)=? AND is_complete=1 AND ticket_id<>?
      ORDER BY tickets_id DESC LIMIT 100`,[email,number]);
  const [replies]=await pool.execute<TrackerRow[]>(
    `SELECT * FROM ticket_replies WHERE ticket_id=? ORDER BY created_at ASC LIMIT 500`,[ticket.id]);
  // Do not return raw DB ticket row, legacy token, or other users' replies.
  return {ticket, relatedTickets, replies};
}
