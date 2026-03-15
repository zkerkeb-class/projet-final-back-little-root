import request from 'supertest';
import { expect, test, describe, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { setupApp } from '../app.js';
import User from '../models/User.js';
import type { Express } from 'express';

let app: Express;

beforeAll(async () => {
    const mongoURI = process.env.MONGODB_URI!;
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(mongoURI);
    }
    app = setupApp(mongoURI);
});

describe('Integration Tests - Terrarium & SSE', () => {
    let agent: request.SuperAgentTest;
    let userId: string;

    beforeAll(async () => {
        agent = request.agent(app);

        // Register a user for these tests
        const res = await agent.post('/api/auth/register').send({
            username: 'terrarium_tester',
            password: 'password123',
        });
        
        userId = res.body.user.id;
    });

    test('1. Get initial terrarium state (no passive spores yet)', async () => {
        const res = await agent.get('/api/terrarium/state');
        expect(res.status).toBe(200);
        expect(res.body.sporeBalance).toBe(0);
        expect(res.body.petCustomization).toEqual({});
    });

    test('2. Passive spore generation math', async () => {
        // Manually move the user's lastSyncTime back by 10 minutes to simulate offline time
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
        await User.findByIdAndUpdate(userId, { lastSyncTime: tenMinutesAgo });

        const res = await agent.get('/api/terrarium/state');
        expect(res.status).toBe(200);
        
        // 10 minutes * 0.5 spores/min = 5 spores
        expect(res.body.sporeBalance).toBe(5);

        // Verify transaction ledger updated
        const transactionsRes = await agent.get('/api/transactions');
        expect(transactionsRes.status).toBe(200);
        expect(transactionsRes.body.transactions).toHaveLength(1);
        expect(transactionsRes.body.transactions[0].amount).toBe(5);
        expect(transactionsRes.body.transactions[0].type).toBe('passive_generation');
    });

    test('3. Customize pet', async () => {
        const res = await agent.patch('/api/terrarium/pet/customize').send({
            customizationData: { color: 'blue', hat: 'wizard' }
        });
        expect(res.status).toBe(200);
        expect(res.body.petCustomization.color).toBe('blue');

        // Fetch state again to ensure it persisted
        const stateRes = await agent.get('/api/terrarium/state');
        expect(stateRes.body.petCustomization.hat).toBe('wizard');
    });

    test.skip('4. SSE Connection establishment', () => {
        return new Promise((resolve, reject) => {
            const req = agent.get('/api/events');
            
            req.on('error', (err: any) => {
                if (err.code === 'ECONNRESET' || err.message === 'aborted') return;
                reject(err);
            });

            req.buffer(false).end((err) => {
                if (err && err.message !== 'aborted' && err.code !== 'ECONNRESET') {
                    return reject(err);
                }
            });

            req.on('response', (res) => {
                expect(res.status).toBe(200);
                expect(res.headers['content-type']).toContain('text/event-stream');
                
                // Abort the connection so the test completes
                req.abort();
                resolve(true);
            });
        });
    });
});
