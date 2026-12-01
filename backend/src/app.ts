
import express, { Request, Response } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import logger from "./utils/logger";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(pinoHttp({ logger }));

app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Notes App API is running",
    timestamp: new Date().toISOString(),
  });
});

export default app;
