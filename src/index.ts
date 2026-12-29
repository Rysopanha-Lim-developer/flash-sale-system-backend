import express, {type Request, type Response} from "express";
import cors from "cors";
import pool from "./db/db.js";
import type { PoolClient } from "pg";


const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

app.get('/api', (req: Request, res: Response) => {
  res.send('Express + TypeScript Server is running!');
});

app.post('/api/events/:eventId/tickets', async(req: Request, res: Response) => {
  const eventId = req.params.eventId;
  const userId:unknown = req.body?.userId; //The '?' is not type optional but it mean that the body is optional and prevent crash
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  

  if(typeof userId !== "string" || !userId.trim()){
    res.status(400).json({error: "Invalid user id."});
    return;
  };

  if(typeof eventId !== "string" || !uuidPattern.test(eventId)){
    res.status(400).json({error: "Invalid event id."});
    return;
  }

  const cleanUserId = userId.trim();
  const client = await pool.connect();
  try {
    
    const { rows:EventRows } = await client.query<{ id: string; name: string }>(
        `
        SELECT id, name FROM events
        WHERE id = $1
        `, [eventId]
    )

    if(EventRows.length === 0){
      res.status(404).json({error: "Event not found."});
      return;
    }

    const winner = await FindExistedWinner(client, cleanUserId, eventId);

    if(winner){
      res.status(200).json({message: `Existed winner.`, ticketId: winner.ticket_id});
      return;
    }

    try {
      await client.query(`BEGIN`);

      const {rows: Remaining} =await client.query(
        `
        UPDATE events
        SET remaining = remaining - 1
        WHERE id = $1 AND remaining > 0
        RETURNING remaining;
        `, [eventId]
      );
      if(Remaining.length === 0){
        await client.query(`ROLLBACK`);

        const winner = await FindExistedWinner(client,cleanUserId, eventId);
        if(winner){
          res.status(200).json({message: `Existed winner.`, ticketId: winner.ticket_id});
          return;
        }else{
          res.status(422).json({error: "Ticket has ran out."});
          return;
        };
      }

      const {rows: NewTicket} = await client.query<{ ticket_id: string }>(
        `
        INSERT INTO winners (event_id, user_id) VALUES ($1, $2)  RETURNING ticket_id
        `, [ eventId, cleanUserId ]
      );

      await client.query("COMMIT");

      res.status(200).json({message: "Ticket book successfully", ticketId: NewTicket[0]?.ticket_id});

    } catch (error) {
      await client.query(`ROLLBACK`);

      console.error(error)
      const winner = await FindExistedWinner(client,cleanUserId, eventId);
      if(winner){
        res.status(200).json({message: `Existed winner.`, ticketId: winner.ticket_id});
        return;
      }else{
        res.status(500).json({error: `Internal server error`})
      };

    };
  } finally{ client.release() };
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});


async function FindExistedWinner(client:PoolClient, cleanUserId:string, eventId:string) {
  const { rows:WinnerRows } = await client.query<{ user_id: string, ticket_id: string, event_id: string }>(
      `
      SELECT user_id, ticket_id, event_id FROM winners
      WHERE user_id = $1 AND event_id = $2
      `, [cleanUserId, eventId]
  );
  return WinnerRows[0];
};