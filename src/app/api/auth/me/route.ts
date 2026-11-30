import { withAuth } from '@/middleware/withAuth';
import { meController } from '@/controllers/authController';

export const GET = withAuth(async (_req, { user }) => {
  return meController(user);
});
