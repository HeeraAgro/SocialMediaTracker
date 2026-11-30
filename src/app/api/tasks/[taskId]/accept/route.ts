import { withAuth } from '@/middleware/withAuth';
import { acceptTaskController } from '@/controllers/taskController';

export const POST = withAuth(async (_req, { params, user }) => {
  return acceptTaskController(params.taskId, user);
});
