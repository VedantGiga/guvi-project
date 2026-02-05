import { Request, Response } from 'express';
import { LLMService } from '../services/llm.service';
import { MemoryService } from '../services/memory.service';
import { DBService } from '../services/db.service';
import { z } from 'zod';

const messageSchema = z.object({
    conversation_id: z.string().optional(),
    sessionId: z.string().optional(),
    message: z.union([z.string(), z.object({ text: z.string() }).passthrough()]).optional(),
    timestamp: z.any().optional(),
}).passthrough();

export const handleMessage = async (req: Request, res: Response) => {
    try {
        console.log('Incoming Request Body:', JSON.stringify(req.body, null, 2));

        const body = req.body || {};

        // 1. Validation
        const validation = messageSchema.safeParse(body);
        if (!validation.success) {
            console.error('Validation Error:', validation.error);
            return res.status(400).json({ error: validation.error });
        }

        let { conversation_id, sessionId, message } = validation.data;

        // Normalize parsing
        if (!conversation_id && sessionId) conversation_id = sessionId;

        let messageText = "";
        if (typeof message === 'string') {
            messageText = message;
        } else if (message && typeof message === 'object' && 'text' in message) {
            messageText = message.text;
        }

        // Defaults if missing
        if (!conversation_id) conversation_id = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        if (!messageText) messageText = "Hello (Empty Message)";

        // Override for downstream
        message = messageText;

        // Use DBService wrapper to handle "get or create" logic properly
        const conversation = await DBService.createOrUpdateConversation(conversation_id, async (conv) => {
            // Logic inside here "prepares" the conversation object but happens AFTER we've fetched/created it.
            // Wait, for async flow (LLM calls), we can't just wrap everything in a sync callback.
            // Let's just use DBService to GET, then do logic, then SAVE.
        });

        // Re-structure flow to avoid locking constraints of the helper above if it's too rigid.
        // Let's use DBService.findConversation first.

        // --- REVISED FLOW ---

        // 2. Fetch History & Context
        // We get a "Conversation Document" - either real Mongoose doc or Mock doc.
        // They both answer to .is_scam, .messages (array), .extracted_intelligence, .save()
        let conversationDoc = await DBService.createOrUpdateConversation(conversation_id, (c) => { });
        // The above helper creates it if missing.

        // 3. Scam Detection
        let is_scam = conversationDoc.is_scam || false;
        let confidence = 0;

        if (!conversationDoc.messages || conversationDoc.messages.length === 0 || !is_scam) {
            // Run detection if it's new or not yet flagged
            const detectionParams = await LLMService.detectScam(message);
            is_scam = detectionParams.is_scam;
            confidence = detectionParams.confidence;
        }

        const agent_activated = is_scam;
        let reply = '';

        // 5. Agent Response
        if (agent_activated) {
            await MemoryService.addMessage(conversation_id, { role: 'user', content: message });
            reply = await LLMService.generateAgentResponse(conversation_id, message);
            await MemoryService.addMessage(conversation_id, { role: 'assistant', content: reply });
        } else {
            reply = "Message received. No action taken.";
        }

        // 6. Intelligence Extraction
        const recentHistory = await MemoryService.getHistory(conversation_id, 10);
        const intelligence = await LLMService.extractIntelligence(recentHistory);

        // 7. Update State
        conversationDoc.is_scam = is_scam;
        if (!conversationDoc.messages) conversationDoc.messages = [];

        conversationDoc.messages.push({ role: 'user', content: message, timestamp: new Date() });
        if (reply) {
            conversationDoc.messages.push({ role: 'assistant', content: reply, timestamp: new Date() });
        }

        conversationDoc.engagement_metrics = {
            turn_count: conversationDoc.messages.length,
            engagement_score: conversationDoc.messages.length * 0.5
        };

        // Initialize if missing (mock obj might miss defaults)
        if (!conversationDoc.extracted_intelligence) {
            conversationDoc.extracted_intelligence = { bank_accounts: [], upi_ids: [], phone_numbers: [], phishing_links: [] };
        }

        conversationDoc.extracted_intelligence = {
            bank_accounts: [...new Set([...conversationDoc.extracted_intelligence.bank_accounts, ...intelligence.bank_accounts])],
            upi_ids: [...new Set([...conversationDoc.extracted_intelligence.upi_ids, ...intelligence.upi_ids])],
            phone_numbers: [...new Set([...conversationDoc.extracted_intelligence.phone_numbers, ...intelligence.phone_numbers])],
            phishing_links: [...new Set([...conversationDoc.extracted_intelligence.phishing_links, ...intelligence.phishing_links])],
        };

        await conversationDoc.save();

        res.json({
            is_scam,
            agent_activated,
            reply,
            engagement_metrics: conversationDoc.engagement_metrics,
            extracted_intelligence: conversationDoc.extracted_intelligence
        });

    } catch (error) {
        console.error('Error in handleMessage:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
};

export default { handleMessage };
