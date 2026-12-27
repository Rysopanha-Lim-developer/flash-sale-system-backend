import express, {type Request, type Response} from "express";
import cors from "cors";

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

app.get('/api', (req: Request, res: Response) => {
  res.send('Express + TypeScript Server is running!');
});

app.post('/api/events/:eventId/tickets', (req: Request, res: Response) => {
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

  res.status(501).json({error: "Not implemented yet."});
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});