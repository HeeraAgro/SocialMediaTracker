import { withAuth } from '@/middleware/withAuth';
import { getReportsController } from '@/controllers/dashboardController';

export const GET = withAuth(
  async (req) => {
    return getReportsController(req);
  },
  ['Admin']
);
