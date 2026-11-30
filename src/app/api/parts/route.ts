import { withAuth } from '@/middleware/withAuth';
import { submitCutPartsController } from '@/controllers/taskController';

export const POST = withAuth(async (req, { user }) => {
  return submitCutPartsController(req, user);
});
