import { io } from "socket.io-client";

// DAY 1: One shared Socket.IO client instance for the entire React application.
export const socket = io(
  process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:4000",
  { autoConnect: false, reconnection: true, reconnectionAttempts: 8, reconnectionDelay: 800 }
);

export function emitWithAck<T>(event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    socket.timeout(6000).emit(event, payload, (error: Error | null, response: T) => {
      if (error) reject(new Error("Server did not respond. Please try again."));
      else resolve(response);
    });
  });
}
