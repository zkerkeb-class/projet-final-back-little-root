import { setupApp } from './app.js';
import { connectDB } from './config/db.js';

const port = process.env.PORT || 3000;
const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/little-root';

await connectDB(mongoURI);
const app = setupApp(mongoURI);

app.listen(port, () => {
    console.log(`[server]: Server is running at http://localhost:${port}`);
});
