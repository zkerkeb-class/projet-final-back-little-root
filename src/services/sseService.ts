import type { Request, Response } from 'express';
import { startUserEventLoop, stopUserEventLoop } from './eventService.js';
import type { IUser } from '../models/User.js';
import type User from '../models/User.js';

// In-memory store of active SSE connections, keyed by userId
const clients: Record<string, Response> = {};
const ON_CONNECT_TRIGGERS: ((user: IUser) => void)[] = [];

export const addClient = (userId: string, res: Response) => {
    clients[userId] = res;

    // Send an initial connection success event
    sendEventToUser(userId, 'connected', { message: 'SSE Connection established' });

    // Start evaluating random game events for this connected user
    startUserEventLoop(userId);
};

export const removeClient = (userId: string) => {
    delete clients[userId];
    // Stop the background loop
    stopUserEventLoop(userId);
};

export const sendEventToUser = (userId: string, eventType: string, data: any) => {
    const res = clients[userId];
    if (res) {
        console.log(`[events] Sending event to user ${userId}: ${eventType}`);
        res.write(`event: ${eventType}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    }
};

export const broadcastEvent = (eventType: string, data: any) => {
    for (const userId in clients) {
        sendEventToUser(userId, eventType, data);
    }
};

export const registerTrigger = (trigger: (user: IUser) => void) => {
    ON_CONNECT_TRIGGERS.push(trigger);
};

// Expose the SSE endpoint handler
export const sseHandler = (req: Request, res: Response) => {
    const user: IUser = (req as any).user;

    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // flush the headers to establish the connection

    addClient(user._id.toString(), res);
    Promise.all(ON_CONNECT_TRIGGERS.map(trigger => trigger(user)));

    // If client closes connection, stop sending events
    req.on('close', () => {
        removeClient(user._id.toString());
    });
};
