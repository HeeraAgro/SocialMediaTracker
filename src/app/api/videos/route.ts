import { withAuth } from '@/middleware/withAuth';
import { createVideoController, listVideosController } from '@/controllers/videoController';

export const GET = withAuth(async (req, { user }) => {
  return listVideosController(req, user);
});

export const POST = withAuth(
  async (req, { user }) => {
    return createVideoController(req, user);
  },
  ['Shooting']
);
