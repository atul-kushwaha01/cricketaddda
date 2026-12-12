import express from "express";
import http from "http";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import { Server as SocketIOServer } from "socket.io";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { setupSocketHandlers } from "./socket";
import authRoutes from "./routes/auth.routes";
import tournamentRoutes from "./routes/tournament.routes";
import teamRoutes from "./routes/team.routes";
import playerRoutes from "./routes/player.routes";
import uploadRoutes from "./routes/upload.routes";
import matchRoutes from "./routes/match.routes";
import scoringRoutes from "./routes/scoring.routes";
import analyticsRoutes from "./routes/analytics.routes";
import playerProfileRoutes from "./routes/playerProfile.routes";

// Load environment variables
dotenv.config();

const app = express();
const server = http.createServer(app);

// CLIENT_URL accepts a comma-separated allowlist of exact trusted frontend origins.
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3001")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOrigin: cors.CorsOptions["origin"] = (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin)) {
    callback(null, true);
    return;
  }
  callback(new Error("Origin is not allowed by CORS"));
};

const corsOptions: cors.CorsOptions = {
  origin: corsOrigin,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
};

// ─── Socket.IO Setup ────────────────────────────────────────────────
const io = new SocketIOServer(server, {
  cors: {
    origin: corsOrigin,
    credentials: true,
    methods: ["GET", "POST"],
  },
});

// ─── Middleware ──────────────────────────────────────────────────────
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Health Check ───────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// ─── API Routes ─────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/tournaments", tournamentRoutes);
app.use("/api", teamRoutes);
app.use("/api", playerRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api", matchRoutes);
app.use("/api", scoringRoutes);
app.use("/api", analyticsRoutes);
app.use("/api", playerProfileRoutes);

// ─── Error Handling ─────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ─── Socket.IO Handlers ────────────────────────────────────────────
setupSocketHandlers(io);

// ─── Start Server ───────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🏏 Cricket Tournament Server running on port ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`   Health check: http://localhost:${PORT}/health`);
});

export { app, server, io };
