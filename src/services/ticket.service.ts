import type { PoolClient } from "pg";
import pool from "../db/db.js";


type BuyTicketResult = { ok: false, error: "Event not found." } |
{ ok: true, message: `Existed winner.`, ticketId: string } |
{ ok: true, message: "Ticket book successfully", ticketId: string } |
{ ok: true, message: "Ticket has ran out." }

export async function BuyTicketService(cleanUserId: string, cleanEventId: string): Promise<BuyTicketResult> {
    const client = await pool.connect();
    try {

        const { rows: EventRows } = await client.query<{ id: string; name: string; remaining:number, ticket_id:string|null }>(
            `
            SELECT e.id, e.name, e.remaining, w.ticket_id
            FROM events e
            LEFT JOIN winners w
            ON w.event_id = e.id
            AND w.user_id = $1
            WHERE e.id = $2;
            `, [cleanUserId ,cleanEventId]
        )

        if (!EventRows[0]?.id) {
            return { ok: false, error: "Event not found." };
        }

        if (EventRows[0].ticket_id) {
            return { ok: true, message: `Existed winner.`, ticketId: EventRows[0].ticket_id }
        }

        if(EventRows[0]?.remaining <= 0){
            return { ok: true, message: "Ticket has ran out." };
        }

        try {
            await client.query(`BEGIN`);

            const { rows: Remaining } = await client.query(
                `
            UPDATE events
            SET remaining = remaining - 1
            WHERE id = $1 AND remaining > 0
            RETURNING remaining;
            `, [cleanEventId]
            );
            if (Remaining.length === 0) {
                await client.query(`ROLLBACK`);

                const winner = await FindExistedWinner(client, cleanUserId, cleanEventId);
                if (winner) {
                    return { ok: true, message: `Existed winner.`, ticketId: winner.ticket_id }
                } else {
                    return { ok: true, message: "Ticket has ran out." };
                };
            }

            const { rows: NewTicket } = await client.query<{ ticket_id: string }>(
                `
            INSERT INTO winners (event_id, user_id) VALUES ($1, $2)  RETURNING ticket_id
            `, [cleanEventId, cleanUserId]
            );

            await client.query("COMMIT");

            return { ok: true, message: "Ticket book successfully", ticketId: NewTicket[0]?.ticket_id! }
        } catch (error) {
            await client.query(`ROLLBACK`);

            console.error(error)
            const winner = await FindExistedWinner(client, cleanUserId, cleanEventId);
            if (winner) {
                return { ok: true, message: `Existed winner.`, ticketId: winner.ticket_id }
            } else {
                throw error;
            };
        };
    } finally { client.release() };
}

async function FindExistedWinner(client: PoolClient, cleanUserId: string, cleanEventId: string) {
    const { rows: WinnerRows } = await client.query<{ user_id: string, ticket_id: string, event_id: string }>(
        `
        SELECT user_id, ticket_id, event_id FROM winners
        WHERE user_id = $1 AND event_id = $2
        `, [cleanUserId, cleanEventId]
    );
    return WinnerRows[0];
};