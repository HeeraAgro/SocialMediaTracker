import { withAuth } from '@/middleware/withAuth';
import { acceptVideoOpenTaskController } from '@/controllers/taskController';

export const POST = withAuth(async (_req, { params, user }) => {
  return acceptVideoOpenTaskController(params.videoId, user);
});
