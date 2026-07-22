import request from 'supertest';
import { expect, test, describe, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { setupApp } from '../app.js';
import type { Express } from 'express';

let app: Express;

beforeAll(async () => {
    // The Mongo memory server URI is set in tests/setup.ts
    const mongoURI = process.env.MONGODB_URI!;
    await mongoose.connect(mongoURI);
    app = setupApp(mongoURI);
});

describe('Integration Tests - Core Systems', () => {
    let agent: request.SuperAgentTest;

    beforeAll(() => {
        // Supertest agent allows us to maintain cookies (sessions) across requests
        agent = request.agent(app);
    });

    test('1. Registration and session setup', async () => {
        const res = await agent.post('/api/auth/register').send({
            username: 'testplayer',
            password: 'password123',
        });

        expect(res.status).toBe(201);
        expect(res.body.user.username).toBe('testplayer');
        expect(res.body.user.sporeBalance).toBe(0);
        expect(res.body.user.activePetId).toBe(null);
    });

    test('2. Get me (authenticates via session cookie)', async () => {
        const res = await agent.get('/api/auth/me');
        
        expect(res.status).toBe(200);
        expect(res.body.user.username).toBe('testplayer');
    });

    test('3. Create a one-off task', async () => {
        const res = await agent.post('/api/tasks').send({
            title: 'Water the plants',
            type: 'one-off',
            estimatedMinutes: 20
        });

        expect(res.status).toBe(201);
        expect(res.body.title).toBe('Water the plants');
        expect(res.body.completed).toBe(false);
    });

    test('4. Complete task and verify spore rewards and transaction ledger', async () => {
        // Fetch tasks
        const tasksRes = await agent.get('/api/tasks');
        const taskId = tasksRes.body[0]._id;

        // Complete the task
        const completeRes = await agent.post(`/api/tasks/${taskId}/complete`).send({
            actualMinutesSpent: 20
        });

        expect(completeRes.status).toBe(200);
        // Base 5 spores + (20 * 1.5 = 30) = 35 spores
        expect(completeRes.body.sporesEarned).toBe(35);
        expect(completeRes.body.newBalance).toBe(35);

        // Verify user balance updated
        const meRes = await agent.get('/api/auth/me');
        expect(meRes.body.user.sporeBalance).toBe(35);

        // Verify transaction ledger updated
        const transactionsRes = await agent.get('/api/transactions');
        expect(transactionsRes.status).toBe(200);
        expect(transactionsRes.body.transactions).toHaveLength(1);
        expect(transactionsRes.body.transactions[0].amount).toBe(35);
        expect(transactionsRes.body.transactions[0].type).toBe('task_completion');
    });
});
