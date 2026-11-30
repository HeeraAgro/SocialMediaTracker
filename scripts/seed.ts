import mongoose from 'mongoose';
import { resetDemoDatabase } from '../src/lib/seedData';

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error('Error: MONGODB_URI environment variable is not set.');
    process.exit(1);
  }
  console.log('Seeding Agro Media Flow MongoDB database...');
  await resetDemoDatabase();
  console.log('Successfully seeded 10 demo users and reset collections.');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
