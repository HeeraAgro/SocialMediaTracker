import { withAuth } from '@/middleware/withAuth';
import { getVideoDetailsController } from '@/controllers/videoController';

export const GET = withAuth(async (_req, { params, user }) => {
  return getVideoDetailsController(params.videoId, user);
});
