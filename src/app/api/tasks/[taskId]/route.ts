import { withAuth } from '@/middleware/withAuth';
import { getTaskDetailController } from '@/controllers/taskController';

export const GET = withAuth(async (_req, { params, user }) => {
  return getTaskDetailController(params.taskId, user);
});
