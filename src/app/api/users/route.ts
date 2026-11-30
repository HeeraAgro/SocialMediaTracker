import { withAuth } from '@/middleware/withAuth';
import { createUserController, listUsersController } from '@/controllers/userController';

export const GET = withAuth(async (req) => {
  return listUsersController(req);
});

export const POST = withAuth(
  async (req) => {
    return createUserController(req);
  },
  ['Admin']
);
