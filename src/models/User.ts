import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
    username: string;
    passwordHash: string;
    sporeBalance: number;
    activePetId?: string;
    petCustomization: Record<string, any>;
    unlockedItems: mongoose.Types.ObjectId[];
    
    // Time & Event Mechanics
    lastSyncTime: Date;           // Used for passive spore generation
    lastActivityTime: Date;       // Used to track 30m inactivity (Dream Mode) and 2h for Smart Reminders
    gameTimeOffset: number;       // Used to calculate the 90-minute in-game day mathematically
    inDreamMode: boolean;         // True if currently skipping the day/night cycle
    currentPauseStartedAt?: Date; // Null if not paused
    pendingPetNeed?: string;      // E.g., 'hungry', 'bored' waiting for the next pause

    createdAt: Date;
    updatedAt: Date;
}

const UserSchema: Schema = new Schema(
    {
        username: { type: String, required: true, unique: true },
        passwordHash: { type: String, required: true },
        sporeBalance: { type: Number, default: 0 },
        activePetId: { type: String, default: null },
        petCustomization: { type: Schema.Types.Mixed, default: {} },
        unlockedItems: [{ type: Schema.Types.ObjectId, ref: 'MarketItem' }],
        
        lastSyncTime: { type: Date, default: Date.now },
        lastActivityTime: { type: Date, default: Date.now },
        gameTimeOffset: { type: Number, default: 0 },
        inDreamMode: { type: Boolean, default: false },
        currentPauseStartedAt: { type: Date, default: null },
        pendingPetNeed: { type: String, default: null },
    },
    { timestamps: true }
);

export default mongoose.model<IUser>('User', UserSchema);
