import { withAuth } from '@/middleware/withAuth';
import { adminAssignOpenTaskController } from '@/controllers/taskController';

export const POST = withAuth(
  async (req, { params, user }) => {
    return adminAssignOpenTaskController(params.taskId, req, user);
  },
  ['Admin']
);
