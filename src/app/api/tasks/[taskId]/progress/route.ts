import { withAuth } from '@/middleware/withAuth';
import { saveTaskProgressController } from '@/controllers/taskController';

export const PATCH = withAuth(async (req, { params, user }) => {
  return saveTaskProgressController(params.taskId, req, user);
});
