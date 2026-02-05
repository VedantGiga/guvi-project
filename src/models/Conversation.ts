import mongoose, { Schema, Document } from 'mongoose';

export interface IConversation extends Document {
    conversation_id: string;
    is_scam: boolean;
    messages: Array<{
        role: 'user' | 'assistant' | 'system';
        content: string;
        timestamp: Date;
    }>;
    engagement_metrics: {
        turn_count: number;
        engagement_score: number;
    };
    extracted_intelligence: {
        bank_accounts: string[];
        upi_ids: string[];
        phone_numbers: string[];
        phishing_links: string[];
    };
    createdAt: Date;
    updatedAt: Date;
}

const ConversationSchema: Schema = new Schema(
    {
        conversation_id: { type: String, required: true, unique: true, index: true },
        is_scam: { type: Boolean, default: false },
        messages: [
            {
                role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
                content: { type: String, required: true },
                timestamp: { type: Date, default: Date.now },
            },
        ],
        engagement_metrics: {
            turn_count: { type: Number, default: 0 },
            engagement_score: { type: Number, default: 0 },
        },
        extracted_intelligence: {
            bank_accounts: { type: [String], default: [] },
            upi_ids: { type: [String], default: [] },
            phone_numbers: { type: [String], default: [] },
            phishing_links: { type: [String], default: [] },
        },
    },
    { timestamps: true }
);

export const Conversation = mongoose.model<IConversation>('Conversation', ConversationSchema);
