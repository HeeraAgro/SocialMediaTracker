import { withAuth } from '@/middleware/withAuth';
import { listTasksController } from '@/controllers/taskController';

export const GET = withAuth(async (req, { user }) => {
  return listTasksController(req, user);
});
