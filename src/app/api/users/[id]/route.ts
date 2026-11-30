import { withAuth } from '@/middleware/withAuth';
import { toggleUserActiveController, updateUserController } from '@/controllers/userController';

export const PATCH = withAuth(
  async (_req, { params, user }) => {
    return toggleUserActiveController(params.id, user);
  },
  ['Admin']
);

export const PUT = withAuth(
  async (req, { params, user }) => {
    return updateUserController(params.id, req, user);
  },
  ['Admin']
);
