import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
    username: string;
    passwordHash: string;
    spores: number;
    petCustomization: Record<string, any>;
    ownedItems: mongoose.Types.ObjectId[];
    
    // Time & Event Mechanics
    lastSyncTime: Date;           // Used for passive spore generation
    lastActivityTime: Date;       // Used to track 30m inactivity (Dream Mode) and 2h for Smart Reminders
    gameTimeOffset: number;       // Used to calculate the 90-minute in-game day mathematically
    inDreamMode: boolean;         // True if currently skipping the day/night cycle
    activeTaskId?: mongoose.Types.ObjectId;
    activeTaskStartedAt?: Date;
    activePauseTaskId?: mongoose.Types.ObjectId;
    pendingPetNeed?: string;      // E.g., 'hungry', 'bored' waiting for the next pause

    createdAt: Date;
    updatedAt: Date;
}

const UserSchema: Schema = new Schema(
    {
        username: { type: String, required: true, unique: true },
        passwordHash: { type: String, required: true },
        spores: { type: Number, default: 0 },
        petCustomization: { type: Schema.Types.Mixed, default: {} },
        ownedItems: [{ type: Schema.Types.ObjectId, ref: 'MarketItem' }],
        
        lastSyncTime: { type: Date, default: Date.now },
        lastActivityTime: { type: Date, default: Date.now },
        gameTimeOffset: { type: Number, default: 0 },
        inDreamMode: { type: Boolean, default: false },
        activeTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
        activeTaskStartedAt: { type: Date, default: null },
        activePauseTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
        pendingPetNeed: { type: String, default: null },
    },
    { timestamps: true }
);

export default mongoose.model<IUser>('User', UserSchema);
