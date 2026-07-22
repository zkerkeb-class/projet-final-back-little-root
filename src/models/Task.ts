import mongoose, { Schema, type Document } from 'mongoose';

export interface ITask extends Document {
    userId: mongoose.Types.ObjectId;
    title: string;
    description?: string;
    type: 'one-off' | 'habit' | 'pause';
    rewardType: 'timer' | 'fixed';
    fixedRewardAmount: number;
    estimatedMinutes?: number;
    timeSpentMinutes: number;
    overallTimeSpentMinutes: number;
    cooldownMinutes?: number;
    lastCompletedAt?: Date;
    completionCount: number;
    completed: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const TaskSchema: Schema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        title: { type: String, required: true },
        description: { type: String, default: '' },
        type: { type: String, enum: ['one-off', 'habit', 'pause'], required: true },
        rewardType: { type: String, enum: ['timer', 'fixed'], default: 'timer' },
        fixedRewardAmount: { type: Number, default: 5 },
        estimatedMinutes: { type: Number, default: 0 },
        timeSpentMinutes: { type: Number, default: 0 },
        overallTimeSpentMinutes: { type: Number, default: 0 },
        cooldownMinutes: { type: Number, default: 0 }, // For habits
        lastCompletedAt: { type: Date, default: null }, // Track when the habit was last done
        completionCount: { type: Number, default: 0 },
        completed: { type: Boolean, default: false }, // Only applies permanently to one-off tasks and pauses
    },
    { timestamps: true }
);

export default mongoose.model<ITask>('Task', TaskSchema);
