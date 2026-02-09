import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../contexts/AuthContext';

const SOCKET_URL = import.meta.env.VITE_API_URL || '';

export function useSocket() {
  const { user, restaurant, isAuthenticated } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !restaurant?.id) return;
    const token = localStorage.getItem('token');
    const socket = io(SOCKET_URL, {
      auth: { token, restaurantId: restaurant.id },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [isAuthenticated, restaurant?.id]);

  const subscribe = (event, cb) => {
    if (!socketRef.current) return () => {};
    socketRef.current.on(event, cb);
    return () => socketRef.current?.off(event, cb);
  };

  const emit = (event, data) => socketRef.current?.emit(event, data);

  return { socket: socketRef.current, connected, subscribe, emit };
}
