import OpenAI from 'openai';
import dotenv from 'dotenv';
import { MemoryService } from './memory.service';

dotenv.config();

// Configure for Groq/OpenRouter/OpenAI based on env
// If using Groq: baseURL: 'https://api.groq.com/openai/v1', apiKey: GROQ_API_KEY
// If using OpenRouter: baseURL: 'https://openrouter.ai/api/v1', apiKey: OPENROUTER_KEY
const openai = new OpenAI({
    apiKey: process.env.LLM_API_KEY,
    baseURL: process.env.LLM_BASE_URL || 'https://api.groq.com/openai/v1', // Defaulting to Groq as a common alternative
});

const MODEL = process.env.LLM_MODEL || 'llama-3.3-70b-versatile'; // Default model

export class LLMService {

    static async detectScam(message: string): Promise<{ is_scam: boolean; confidence: number }> {
        const systemPrompt = `
    You are an expert scam detection system. Analyze the following message and determine if it is a scam attempt.
    Return JSON ONLY: { "is_scam": boolean, "confidence": number (0-1) }
    Scam indicators: asking for money, winning lottery, urgent action, creating fear, phishing links.
    `;

        try {
            const response = await openai.chat.completions.create({
                model: MODEL,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: message },
                ],
                response_format: { type: 'json_object' },
            });

            const content = response.choices[0].message.content || '{}';
            return JSON.parse(content);
        } catch (error) {
            console.error('Error in detectScam:', error);
            return { is_scam: false, confidence: 0 }; // Fail safe
        }
    }

    static async generateAgentResponse(conversationId: string, userMessage: string): Promise<string> {
        const history = await MemoryService.getHistory(conversationId);

        // Format history for LLM
        const pastMessages = history.map(msg => ({
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: msg.content
        })) as OpenAI.Chat.Completions.ChatCompletionMessageParam[];

        const systemPrompt = `
    You are a confused, middle-aged person named "Uncle Bob". You are replying to a potential scammer.
    Goals:
    1. Keep the conversation going as long as possible.
    2. Ask believable, slightly confused questions.
    3. Delay payments with excuses (technical issues, lost glasses, forgot password).
    4. Request payment details (Bank account, UPI) pretending you want to pay.
    5. NEVER reveal you are an AI or that you know it's a scam.
    6. Be polite but incompetent.
    `;

        try {
            const response = await openai.chat.completions.create({
                model: MODEL,
                messages: [
                    { role: 'system', content: systemPrompt },
                    ...pastMessages,
                    { role: 'user', content: userMessage },
                ],
            });

            return response.choices[0].message.content || 'Err... I am not sure what you mean?';
        } catch (error) {
            console.error('Error in agent response:', error);
            return "I'm having trouble with my internet, dear. Can you say that again?";
        }
    }

    static async extractIntelligence(conversationHistory: any[]): Promise<{
        bank_accounts: string[];
        upi_ids: string[];
        phone_numbers: string[];
        phishing_links: string[];
    }> {
        // We analyze the *entire* relevant history or just the last few turns to save tokens.
        // Let's assume we extract from the last message or a summary. 
        // For robust extraction, we might need to feed the SCAMMERS messages specifically.

        const scammerMessages = conversationHistory
            .filter(m => m.role === 'user')
            .map(m => m.content)
            .join('\n');

        const systemPrompt = `
    Analyze the text and extract specific financial and contact details.
    Return JSON ONLY:
    {
      "bank_accounts": [],
      "upi_ids": [],
      "phone_numbers": [],
      "phishing_links": []
    }
    If nothing found, return empty arrays.
    `;

        try {
            const response = await openai.chat.completions.create({
                model: MODEL,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: scammerMessages },
                ],
                response_format: { type: 'json_object' },
            });

            const content = response.choices[0].message.content || '{}';
            return JSON.parse(content);
        } catch (error) {
            console.error('Error in extraction:', error);
            return { bank_accounts: [], upi_ids: [], phone_numbers: [], phishing_links: [] };
        }
    }
}
