import { createApp } from './app.js';
import { config } from './config/index.js';
import { dbManager } from './lib/db.js';
import { ensureBaseUsersAndSettings } from './seed.js';

async function startServer() {
  try {
    await dbManager.checkPrismaConnection();
    await ensureBaseUsersAndSettings();

    const app = createApp();

    app.listen(config.port, () => {
      console.log('=====================================================');
      console.log('🌿 J&V AGRO INDUSTRIES — Business Management API');
      console.log(`🚀 Server running on http://localhost:${config.port}`);
      console.log(`📦 Storage mode: ${dbManager.isUsingPrisma() ? 'MongoDB Atlas (Prisma ORM)' : 'Local Persistent ACID Store (Configure DATABASE_URL for Atlas)'}`);
      console.log('=====================================================');
    });
  } catch (error) {
    console.error('❌ Failed to start J&V Agro backend server:', error);
    process.exit(1);
  }
}

startServer();

