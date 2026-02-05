import mongoose from 'mongoose';
import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017/agentic-honeypot';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const MOCK_MODE = process.env.MOCK_MODE === 'true';

export const connectDB = async () => {
    if (MOCK_MODE) {
        console.log('Running in MOCK MODE - Skipping MongoDB Connection');
        return;
    }
    try {
        await mongoose.connect(MONGO_URL);
        console.log('MongoDB Connected');
    } catch (error) {
        console.error('MongoDB Connection Error:', error);
        process.exit(1);
    }
};

// Mock Redis client interface
export const redisClient = MOCK_MODE
    ? {
        on: () => { },
        rpush: async () => { },
        expire: async () => { },
        lrange: async () => [],
        del: async () => { }
    } as any
    : new Redis(REDIS_URL);

if (!MOCK_MODE) {
    (redisClient as Redis).on('connect', () => console.log('Redis Connected'));
    (redisClient as Redis).on('error', (err) => console.error('Redis Error:', err));
}
