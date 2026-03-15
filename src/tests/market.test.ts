import request from 'supertest';
import { expect, test, describe, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { setupApp } from '../app.js';
import User from '../models/User.js';
import MarketItem from '../models/MarketItem.js';
import type { Express } from 'express';

let app: Express;

beforeAll(async () => {
    const mongoURI = process.env.MONGODB_URI!;
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(mongoURI);
    }
    app = setupApp(mongoURI);
});

describe('Integration Tests - Marketplace & Economy', () => {
    let agent: request.SuperAgentTest;
    let userId: string;
    let basePetId: string;
    let premiumHatId: string;

    beforeAll(async () => {
        agent = request.agent(app);

        // Register a user for these tests
        const res = await agent.post('/api/auth/register').send({
            username: 'shopper',
            password: 'password123',
        });
        
        userId = res.body.user.id;

        // Give the user some starting spores manually
        await User.findByIdAndUpdate(userId, { sporeBalance: 100 });

        // Create some Market items
        const basePet = new MarketItem({
            name: 'Basic Seedling',
            description: 'Your very first pet.',
            type: 'pet',
            price: 50,
        });
        await basePet.save();
        basePetId = basePet._id.toString();

        const premiumHat = new MarketItem({
            name: 'Wizard Hat',
            description: 'A magical hat for your pet.',
            type: 'cosmetic',
            price: 200, // Very expensive
            prerequisiteId: basePet._id, // Requires the pet first
        });
        await premiumHat.save();
        premiumHatId = premiumHat._id.toString();
    });

    test('1. Get market items', async () => {
        const res = await agent.get('/api/market/items');
        expect(res.status).toBe(200);
        expect(res.body.length).toBe(2);
    });

    test('2. Buy item (Prerequisite check & insufficient funds)', async () => {
        // Try to buy the premium hat (fails because of prerequisite and funds)
        const res = await agent.post(`/api/market/buy/${premiumHatId}`);
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('You do not meet the prerequisite for this item');
    });

    test('3. Buy base pet (Success)', async () => {
        const res = await agent.post(`/api/market/buy/${basePetId}`);
        expect(res.status).toBe(200);
        
        // 100 spores - 50 spores = 50 spores left
        expect(res.body.sporeBalance).toBe(50);
        expect(res.body.unlockedItems).toContain(basePetId);
        
        // Since it's their first pet, it should auto-equip
        expect(res.body.activePetId).toBe(basePetId);

        // Verify transaction ledger updated
        const transactionsRes = await agent.get('/api/transactions');
        expect(transactionsRes.status).toBe(200);
        // The first element in the sorted array (descending order) should be this transaction
        const latestTransaction = transactionsRes.body.transactions[0];
        expect(latestTransaction.amount).toBe(-50);
        expect(latestTransaction.type).toBe('market_purchase');
    });

    test('4. Buy base pet again (Already owned)', async () => {
        const res = await agent.post(`/api/market/buy/${basePetId}`);
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('You already own this item');
    });

    test('5. Buy premium hat (Prereq met, but insufficient funds)', async () => {
        const res = await agent.post(`/api/market/buy/${premiumHatId}`);
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Not enough spores');
    });
});
