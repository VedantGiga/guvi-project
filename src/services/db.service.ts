import { Conversation, IConversation } from '../models/Conversation';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

const MOCK_MODE = process.env.MOCK_MODE === 'true';

// In-memory store for Mock Mode
const mockStore: Map<string, any> = new Map();

export class DBService {

    static async findConversation(conversation_id: string): Promise<any | null> {
        if (MOCK_MODE) {
            console.log(`[MockDB] Finding conversation: ${conversation_id}`);
            return mockStore.get(conversation_id) || null;
        } else {
            return await Conversation.findOne({ conversation_id });
        }
    }

    static async saveConversation(conversationData: any): Promise<void> {
        if (MOCK_MODE) {
            console.log(`[MockDB] Saving conversation: ${conversationData.conversation_id}`);
            // simulate document structure
            const doc = {
                ...conversationData,
                save: async () => {
                    mockStore.set(conversationData.conversation_id, doc);
                }
            };
            mockStore.set(conversationData.conversation_id, doc);
        } else {
            // Logic handled in controller: either new Conversation(data).save() or existingDoc.save()
            // This helper might need to be flexible.
            // But actually, the controller uses the Mongoose document instance.
            // We will refactor controller to use this service more for retrieval, 
            // but for updates, if we return a "mock document" that has a .save() method, we can keep controller mostly same.
            throw new Error("Direct save not implemented for real DB in this wrapper, use Mongoose document");
        }
    }

    static async createOrUpdateConversation(
        conversation_id: string,
        updateFn: (conv: any) => void
    ): Promise<any> {
        let conv: any;
        if (MOCK_MODE) {
            conv = mockStore.get(conversation_id);
            if (!conv) {
                conv = {
                    conversation_id,
                    is_scam: false,
                    messages: [],
                    engagement_metrics: {},
                    extracted_intelligence: {
                        bank_accounts: [],
                        upi_ids: [],
                        phone_numbers: [],
                        phishing_links: []
                    },
                    save: async () => {
                        mockStore.set(conversation_id, conv);
                    }
                };
            }
        } else {
            conv = await Conversation.findOne({ conversation_id });
            if (!conv) {
                conv = new Conversation({ conversation_id });
            }
        }

        // Apply updates
        updateFn(conv);

        // Save
        await conv.save();
        return conv;
    }
}
