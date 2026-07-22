import mongoose, { Schema, type Document, type ObjectId } from 'mongoose';

export interface IMarketItemBase extends Document {
    name: string;
    description: string;
    price?: number;

    requires?: ObjectId; // Optional prerequisite item ID (for any upgrades)
    replaces?: boolean; // If true, this item replaces the prerequisite in the user's inventory (e.g., pet evolution)
}

export interface IMarketEntity extends IMarketItemBase {
    type: 'pet' | 'entity';
    sprite: string;
}

export interface IMarketElement extends IMarketItemBase {
    type: 'element';
    layers: { layer: number, url: string, requires?: ObjectId }[]
}


export type IMarketItem = IMarketEntity | IMarketElement;

const MarketItemSchema: Schema = new Schema(
    {
        name: { type: String, required: true },
        description: { type: String, required: true },
        price: { type: Number, default: undefined },
        type: { type: String, enum: ['pet', 'entity', 'element'], required: true },
        sprite: { type: String, default: undefined },
        layers: [{
            layer: { type: Number, required: true },
            url: { type: String, required: true },
            requires: { type: Schema.Types.ObjectId, refPath: 'type', default: undefined }
        }]
    },
    { timestamps: true }
);

export default mongoose.model<IMarketItem>('MarketItem', MarketItemSchema);
