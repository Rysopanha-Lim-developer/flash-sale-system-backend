import { type Request, type Response } from "express";
import { BuyTicketService } from "../services/ticket.service.js";
import { ValidateBuyTicketReq } from "../validations/ticket.validation.js";

export async function BuyTicketController(req: Request, res: Response) {
    const userId: unknown = req.body?.userId; //The '?' is not type optional but it mean that the body is optional and prevent crash
    const eventId = req.params.eventId;

    const checkResult = ValidateBuyTicketReq(userId, eventId);

    if (!checkResult.ok) {
        res.status(400).json({ error: checkResult.error });
        return;
    }

    try {
        const buyTicketResult = await BuyTicketService(checkResult.cleanUserId, checkResult.cleanEventId);

        if (!buyTicketResult.ok) {
            res.status(404).json({ error: buyTicketResult.error });
            return;
        };

        if (buyTicketResult.message === "Ticket has ran out.") {
            res.status(422).json({ error: buyTicketResult.message });
            return;
        };

        res.status(200).json({ message: buyTicketResult.message, ticketId: buyTicketResult.ticketId });
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Internal server error" })
    }
}

