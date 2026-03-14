import mongoose, { Schema, type Document } from 'mongoose';

export interface IMarketItem extends Document {
    name: string;
    description: string;
    type: 'pet' | 'upgrade' | 'cosmetic';
    price: number;
    prerequisiteId?: mongoose.Types.ObjectId;
    metadata: Record<string, any>;
    createdAt: Date;
    updatedAt: Date;
}

const MarketItemSchema: Schema = new Schema(
    {
        name: { type: String, required: true },
        description: { type: String, required: true },
        type: { type: String, enum: ['pet', 'upgrade', 'cosmetic'], required: true },
        price: { type: Number, required: true, min: 0 },
        prerequisiteId: { type: Schema.Types.ObjectId, ref: 'MarketItem', default: null },
        metadata: { type: Schema.Types.Mixed, default: {} },
    },
    { timestamps: true }
);

export default mongoose.model<IMarketItem>('MarketItem', MarketItemSchema);
