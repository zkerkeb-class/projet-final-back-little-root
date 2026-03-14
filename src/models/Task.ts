import mongoose, { Schema, type Document } from 'mongoose';

export interface ITask extends Document {
    userId: mongoose.Types.ObjectId;
    title: string;
    description?: string;
    type: 'one-off' | 'habit';
    estimatedMinutes?: number;
    completed: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const TaskSchema: Schema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        title: { type: String, required: true },
        description: { type: String, default: '' },
        type: { type: String, enum: ['one-off', 'habit'], required: true },
        estimatedMinutes: { type: Number, default: 0 },
        completed: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export default mongoose.model<ITask>('Task', TaskSchema);
