export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { default: dbConnect } = await import('@/lib/db');
    try {
      await dbConnect();
    } catch {
      // dbConnect already logs the failure message without crashing server startup
    }
  }
}
