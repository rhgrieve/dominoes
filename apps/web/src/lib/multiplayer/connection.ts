import { writable } from 'svelte/store';
import { DbConnection } from '$lib/multiplayer/bindings';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

const TOKEN_KEY_PREFIX = 'domino-mp';

function getTokenKey(host: string, dbName: string) {
  return `${TOKEN_KEY_PREFIX}/${host}/${dbName}`;
}

// Connection state
export const connectionState = writable<ConnectionState>('disconnected');
export const connectionError = writable<string | null>(null);
export const playerIdentity = writable<string | null>(null);

let connection: DbConnection | null = null;

export function getConnection(): DbConnection | null {
  return connection;
}

const DEFAULT_HOST = import.meta.env.VITE_SPACETIMEDB_HOST ?? 'ws://localhost:3000';
const DEFAULT_DB = import.meta.env.VITE_SPACETIMEDB_DB_NAME ?? 'domino-game';

export async function connect(
  host: string = DEFAULT_HOST,
  dbName: string = DEFAULT_DB
): Promise<DbConnection> {
  if (connection) return connection;

  connectionState.set('connecting');
  connectionError.set(null);

  const tokenKey = getTokenKey(host, dbName);

  return new Promise((resolve, reject) => {
    DbConnection.builder()
      .withUri(host)
      .withDatabaseName(dbName)
      .withToken(localStorage.getItem(tokenKey) ?? undefined)
      .onConnect((conn, identity, token) => {
        localStorage.setItem(tokenKey, token);
        playerIdentity.set(identity.toHexString());
        connectionState.set('connected');
        connection = conn;
        resolve(conn);
      })
      .onDisconnect((_ctx, _err) => {
        connectionState.set('disconnected');
        connection = null;
      })
      .onConnectError((_ctx, err) => {
        connectionState.set('error');
        connectionError.set(String(err));
        reject(err);
      })
      .build();
  });
}

export function disconnect() {
  if (connection) {
    connection.disconnect();
    connection = null;
  }
  connectionState.set('disconnected');
  playerIdentity.set(null);
}
