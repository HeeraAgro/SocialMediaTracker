import { withAuth } from '@/middleware/withAuth';
import { resetDemoController } from '@/controllers/adminController';

export const POST = withAuth(
  async () => {
    return resetDemoController();
  },
  ['Admin']
);
