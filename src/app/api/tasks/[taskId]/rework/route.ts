import { withAuth } from '@/middleware/withAuth';
import { reworkTaskController } from '@/controllers/taskController';

export const POST = withAuth(async (req, { params, user }) => {
  return reworkTaskController(params.taskId, req, user);
});
