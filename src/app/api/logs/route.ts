import { withAuth } from '@/middleware/withAuth';
import { listLogsController } from '@/controllers/logController';

export const GET = withAuth(
  async (req) => {
    return listLogsController(req);
  },
  ['Admin']
);
