import mongoose from 'mongoose';

export const connectDB = async (mongoURI: string): Promise<void> => {
    try {
        await mongoose.connect(mongoURI);
        console.log('[server]: MongoDB Connected...');
    } catch (err) {
        console.error('[server]: MongoDB connection error:', err);
        process.exit(1);
    }
};
