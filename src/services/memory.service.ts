import { redisClient } from '../config/database';
import dotenv from 'dotenv';

dotenv.config();

const MOCK_MODE = process.env.MOCK_MODE === 'true';
const mockMemory: Map<string, string[]> = new Map();

export class MemoryService {
    private static readonly EXPIRE_TIME = 60 * 60 * 24; // 24 hours

    static async addMessage(conversationId: string, message: any) {
        if (MOCK_MODE) {
            const key = `conversation:${conversationId}`;
            const msgs = mockMemory.get(key) || [];
            msgs.push(JSON.stringify(message));
            mockMemory.set(key, msgs);
            return;
        }
        const key = `conversation:${conversationId}`;
        await redisClient.rpush(key, JSON.stringify(message));
        await redisClient.expire(key, this.EXPIRE_TIME);
    }

    static async getHistory(conversationId: string, limit: number = 10): Promise<any[]> {
        if (MOCK_MODE) {
            const key = `conversation:${conversationId}`;
            const msgs = mockMemory.get(key) || [];
            const start = msgs.length - limit < 0 ? 0 : msgs.length - limit;
            return msgs.slice(start).map((msg) => JSON.parse(msg));
        }
        const key = `conversation:${conversationId}`;
        const messages = await redisClient.lrange(key, -limit, -1);
        return messages.map((msg: string) => JSON.parse(msg));
    }

    static async clearHistory(conversationId: string) {
        if (MOCK_MODE) {
            mockMemory.delete(`conversation:${conversationId}`);
            return;
        }
        const key = `conversation:${conversationId}`;
        await redisClient.del(key);
    }
}
