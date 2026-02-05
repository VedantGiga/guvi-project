import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import messageController from './controllers/message.controller';
import { authenticate } from './middleware/auth.middleware';

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Root Route
app.get('/', (req, res) => {
    res.send('<h1>Agentic HoneyPot is Running 🐝</h1><p>POST to /api/message to interact.</p>');
});

// Routes
// We'll add the route strictly after implementing the controller
app.post('/api/message', authenticate, messageController.handleMessage);

export default app;
