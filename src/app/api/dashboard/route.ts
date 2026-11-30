import { withAuth } from '@/middleware/withAuth';
import { getDashboardController } from '@/controllers/dashboardController';

export const GET = withAuth(async (_req, { user }) => {
  return getDashboardController(user);
});
