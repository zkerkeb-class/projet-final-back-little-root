import { sendEventToUser } from './sseService.js';
import User from '../models/User.js';
import Task from '../models/Task.js';

// Store timers for each connected user
const userTimers: Record<string, NodeJS.Timeout> = {};

// Event probabilities (per tick, e.g., every 60 seconds)
const PROBABILITIES = {
    HIDDEN_OBJECT: 0.10,  // 10% chance
    PET_NEED: 0.08,       // 8% chance to build up a need
    RANDOM_ENCOUNTER: 0.02, // 2% chance
};

const HIDDEN_OBJECTS = ['shiny_pebble', 'rare_seed', 'lost_coin', 'glowing_mushroom'];
const PET_NEEDS = ['hungry', 'sleepy', 'bored'];

export const startUserEventLoop = (userId: string) => {
    if (userTimers[userId]) {
        clearInterval(userTimers[userId]);
    }

    console.log(`[events] Starting event loop for user ${userId}`);
    // Tick every 60 seconds (60000ms)
    userTimers[userId] = setInterval(async () => {
        console.log(`[events] Evaluating events for user ${userId}`);
        try {
            await evaluateRandomEvents(userId);
        } catch (error) {
            console.error(`[events] Error evaluating events for user ${userId}:`, error);
        }
    }, 30000);
};

export const stopUserEventLoop = (userId: string) => {
    if (userTimers[userId]) {
        clearInterval(userTimers[userId]);
        delete userTimers[userId];
    }
};

const evaluateRandomEvents = async (userId: string) => {
    const user = await User.findById(userId);
    if (!user) return; // User might have been deleted

    const now = Date.now();
    const msSinceLastActivity = now - user.lastActivityTime.getTime();

    // 1. Dream Mode (30m inactivity during IRL night)
    if (!user.inDreamMode && msSinceLastActivity >= 30 * 60 * 1000) {
        const hours = new Date().getHours();
        // Night is between 22:00 and 06:00
        if (hours >= 22 || hours < 6) {
            user.inDreamMode = true;
            await user.save();
            sendEventToUser(userId, 'dream_mode_entered', { message: 'Terrarium is now dreaming.' });
            return; // Skip other events while asleep
        }
    }

    if (user.inDreamMode) return; // Do not trigger events while in dream mode

    // 2. Smart Reminders (2h without pause or task exceeded estimated time)
    if (!user.activePauseTaskId) {
        // Check if active task exceeded estimated time
        if (user.activeTaskId && user.activeTaskStartedAt) {
            const task = await Task.findById(user.activeTaskId);
            if (task && task.rewardType === 'timer' && task.estimatedMinutes && task.estimatedMinutes > 0) {
                const currentStretchMs = now - user.activeTaskStartedAt.getTime();
                const totalSpentMs = (task.timeSpentMinutes * 60000) + currentStretchMs;
                const estimatedMs = task.estimatedMinutes * 60000;
                
                if (totalSpentMs > estimatedMs && Math.random() < 0.20) {
                    sendEventToUser(userId, 'reminder', { type: 'task_time_exceeded', message: 'You have exceeded the estimated time for your task. Consider wrapping up or taking a break.' });
                }
            }
        }

        // 2h continuous activity check
        if (msSinceLastActivity >= 2 * 60 * 60 * 1000 && Math.random() < 0.15) {
            sendEventToUser(userId, 'reminder', { type: 'take_pause' });
        }
    }

    // 3. Hidden Objects
    if (Math.random() < PROBABILITIES.HIDDEN_OBJECT) {
        const objectId = `obj_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const itemType = HIDDEN_OBJECTS[Math.floor(Math.random() * HIDDEN_OBJECTS.length)];
        sendEventToUser(userId, 'hidden_object_spawned', {
            id: objectId,
            item: itemType,
            expiresIn: 300000 // 5 minutes to find it
        });
    }

    // 4. Pet Needs (Silent buildup waiting for a pause)
    if (user.activePetId && !user.pendingPetNeed && Math.random() < PROBABILITIES.PET_NEED) {
        const need = PET_NEEDS[Math.floor(Math.random() * PET_NEEDS.length)];
        user.pendingPetNeed = need;
        await user.save();
        // We don't push it immediately! It waits for POST /pause/start
    }

    // 5. Random Encounters
    if (Math.random() < PROBABILITIES.RANDOM_ENCOUNTER) {
        sendEventToUser(userId, 'random_encounter', {
            type: 'wandering_merchant',
            message: 'A mysterious merchant has arrived with discounts!',
            expiresIn: 600000 // 10 minutes
        });
    }
};
