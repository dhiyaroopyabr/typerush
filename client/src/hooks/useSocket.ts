"use client";

import { useEffect, useState } from "react";
import { socket } from "@/lib/socket";

export function useSocket(
  onConnect?: () => void | Promise<void>,
  onDisconnect?: () => void
) {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const handleConnect = () => {
      setConnected(true);
      void onConnect?.();
    };
    const handleDisconnect = () => {
      setConnected(false);
      onDisconnect?.();
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.connect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.disconnect();
    };
  }, [onConnect, onDisconnect]);

  return { socket, connected };
}
