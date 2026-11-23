import { Outlet, createRootRoute } from '@tanstack/react-router';

export const Route = createRootRoute({
  component: () => (
    <main className="mx-auto flex min-h-screen max-w-md items-center justify-center p-4">
      <Outlet />
    </main>
  ),
});
