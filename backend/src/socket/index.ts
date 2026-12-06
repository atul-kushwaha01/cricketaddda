import { Server as SocketIOServer, Socket } from "socket.io";
import { redisSub } from "../utils/redis";
import { getCachedLiveScore } from "../services/scoring.service";

let ioInstance: SocketIOServer | null = null;

/**
 * Get the Socket.IO server instance.
 */
export function getIO(): SocketIOServer {
  if (!ioInstance) throw new Error("Socket.IO not initialized");
  return ioInstance;
}

/**
 * Setup Socket.IO event handlers for real-time match scoring.
 */
export const setupSocketHandlers = (io: SocketIOServer): void => {
  ioInstance = io;

  io.on("connection", (socket: Socket) => {
    console.log(`⚡ Client connected: ${socket.id}`);

    // Join a specific match room for live updates
    socket.on("join:match", async (matchId: string) => {
      socket.join(`match:${matchId}`);
      console.log(`📺 ${socket.id} joined match room: ${matchId}`);

      // Send current live score from Redis cache
      try {
        const cached = await getCachedLiveScore(matchId);
        if (cached) {
          socket.emit("score-update", cached);
        }
      } catch {
        // Silent — client will get score on next update
      }
    });

    // Leave a match room
    socket.on("leave:match", (matchId: string) => {
      socket.leave(`match:${matchId}`);
      console.log(`📺 ${socket.id} left match room: ${matchId}`);
    });

    // Join tournament room for tournament-wide updates
    socket.on("join:tournament", (tournamentId: string) => {
      socket.join(`tournament:${tournamentId}`);
      console.log(`🏆 ${socket.id} joined tournament room: ${tournamentId}`);
    });

    // Leave tournament room
    socket.on("leave:tournament", (tournamentId: string) => {
      socket.leave(`tournament:${tournamentId}`);
      console.log(`🏆 ${socket.id} left tournament room: ${tournamentId}`);
    });

    socket.on("disconnect", () => {
      console.log(`⚡ Client disconnected: ${socket.id}`);
    });
  });

  // Redis pub/sub for multi-instance sync
  setupRedisPubSub(io);
};

/**
 * Subscribe to Redis score updates for multi-server sync.
 * When another server publishes a score update, this instance
 * broadcasts it to all connected clients in the match room.
 */
function setupRedisPubSub(io: SocketIOServer): void {
  redisSub.subscribe("score-updates").catch(() => {
    console.warn("⚠️ Redis pub/sub subscription failed — single-instance mode");
  });

  redisSub.on("message", (_channel: string, message: string) => {
    try {
      const { matchId, liveScore } = JSON.parse(message);
      io.to(`match:${matchId}`).emit("score-update", liveScore);
    } catch {
      // malformed message
    }
  });
}

/**
 * Emit a score update to all clients in a match room.
 */
export function emitScoreUpdate(matchId: string, data: unknown): void {
  ioInstance?.to(`match:${matchId}`).emit("score-update", data);
}

/**
 * Emit a specific event to all clients in a match room.
 */
export function emitMatchEvent(
  matchId: string,
  event: string,
  data: unknown
): void {
  ioInstance?.to(`match:${matchId}`).emit(event, data);
}
