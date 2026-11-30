import { withAuth } from '@/middleware/withAuth';
import { completeTaskController } from '@/controllers/taskController';

export const POST = withAuth(async (req, { params, user }) => {
  return completeTaskController(params.taskId, req, user);
});
