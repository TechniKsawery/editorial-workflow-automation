// Połączenie Socket.IO. Fabryka jest wymienna, dzięki czemu wersja demo podstawia
// lokalny emiter zdarzeń, a reszta aplikacji korzysta z tego samego interfejsu.
import { io, type Socket } from 'socket.io-client';
import { BACKEND_URL } from './api';

export type AppSocket = Pick<Socket, 'on' | 'disconnect'>;
type SocketFactory = (token: string) => AppSocket;

let factory: SocketFactory = (token) => io(BACKEND_URL, { auth: { token } });

export const setSocketFactory = (next: SocketFactory) => {
  factory = next;
};

export const connectSocket: SocketFactory = (token) => factory(token);
