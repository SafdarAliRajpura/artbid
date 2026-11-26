import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

const STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function dbState() {
  return STATES[mongoose.connection.readyState] ?? 'uninitialized';
}

export async function connectDB() {
  const conn = mongoose.connection;

  conn.on('connected', () => console.log(`✔ MongoDB connected → ${conn.host}/${conn.name}`));
  conn.on('error', (err) => console.error('✖ MongoDB error:', err.message));
  conn.on('disconnected', () => console.warn('⚠ MongoDB disconnected'));

  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10_000,
    autoIndex: !env.isProd,
  });
}

/**
 * Creates any missing indexes (non-destructive). Runs on every start, including production
 * where autoIndex is off. The unique (auction, amount) bid index depends on this.
 */
export async function ensureIndexes() {
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
}

export async function disconnectDB() {
  await mongoose.connection.close();
}
