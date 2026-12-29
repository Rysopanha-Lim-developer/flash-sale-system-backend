import express, {type Request, type Response} from "express";
import cors from "cors";
import { BuyTicketController } from "./controllers/ticket.controller.js";


const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

app.get('/api', (req: Request, res: Response) => {
  res.send('Express + TypeScript Server is running!');
});

app.post('/api/events/:eventId/tickets', BuyTicketController );

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});


