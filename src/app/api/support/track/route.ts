/* BULK223_NATIVE_TICKET_TRACKING: email + number lookup; returns the owner capability only after verification. */
import {readPublicTicketDetails} from '@/lib/localBulk223PublicTicketTracking';
import { validTicketNumber, type TicketDetails } from "@/lib/publicSupport";
import { accountRecord as record, displayText as text } from "@/lib/userDashboard";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function dateText(value: unknown) {
  return value instanceof Date ? value.toISOString() : text(value);
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ message: "Expected a JSON request." }, 415);
  }
  if (Number(request.headers.get('content-length') || 0) > 4096) return reply({message:'Request is too large.'},413);
  const input = record(await request.json().catch(() => null));
  const number = text(input.number).trim();
  const email = text(input.email).trim().toLowerCase();
  if (!validTicketNumber(number) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply({ message: "Enter a valid email and ticket number." }, 400);
  }
  const denied = () => reply({ message: "Check the email and ticket number and try again." }, 404);
  try {
    const raw = await readPublicTicketDetails(number,email);
    if (!raw) return denied();
    const ticket = record(raw.ticket);
    if (text(ticket.ticket_id).toUpperCase() !== number.toUpperCase() || text(ticket.email).trim().toLowerCase() !== email) return denied();
    const name = [text(ticket.fname), text(ticket.lname)].filter(Boolean).join(" ");
    const previous = raw.relatedTickets.map(record);
    const replies = raw.replies.map(record);
    const details: TicketDetails = {
      id: text(ticket.id), number: text(ticket.ticket_id), title: text(ticket.title), email: text(ticket.email),
      attachmentEmail: text(ticket.email),
      replyToken: text(ticket.token),
      name, phone: text(ticket.phone), category: text(ticket.category_name), created: dateText(ticket.created_at),
      previous: previous.filter((row) => text(row.email).toLowerCase() === email && validTicketNumber(text(row.ticket_id))
        && text(row.ticket_id) !== text(ticket.ticket_id))
        .map((row) => ({ number: text(row.ticket_id), title: text(row.title) })),
      replies: replies.map((row) => ({
        id: text(row.ticket_replies_id ?? row.ticket_reply_id ?? row.id), sender: text(row.sender_type ?? row.added_by), name,
        date: dateText(row.createdAt ?? row.created_at), message: text(row.description ?? row.reply),
        attachment: /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,254}$/.test(text(row.attachment)) ? text(row.attachment) : "",
      })),
    };
    return reply(details);
  } catch {
    return reply({ message: "Ticket tracking could not be completed. Please try again." }, 502);
  }
}
