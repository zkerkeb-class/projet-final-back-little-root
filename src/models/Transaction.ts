import mongoose, { Schema, type Document } from 'mongoose';

export interface ITransaction extends Document {
    userId: mongoose.Types.ObjectId;
    amount: number; // Positive for earned, negative for spent
    type: 'task_completion' | 'passive_generation' | 'market_purchase' | 'event_reward';
    description: string;
    createdAt: Date;
    updatedAt: Date;
}

const TransactionSchema: Schema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        amount: { type: Number, required: true },
        type: {
            type: String,
            enum: ['task_completion', 'passive_generation', 'market_purchase', 'event_reward'],
            required: true,
        },
        description: { type: String, required: true },
    },
    { timestamps: true }
);

// We add an index on createdAt for efficient cursor-based pagination
TransactionSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model<ITransaction>('Transaction', TransactionSchema);
