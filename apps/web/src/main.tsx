import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { Toaster } from 'sonner';
import '@fontsource-variable/inter';
import { routeTree } from './routeTree.gen';
import './index.css';

const queryClient = new QueryClient();
const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster
        position="top-right"
        closeButton
        toastOptions={{
          classNames: {
            toast: 'font-sans',
            title: 'font-medium',
            success: '[&_[data-icon]]:text-success',
            error: '[&_[data-icon]]:text-destructive',
            warning: '[&_[data-icon]]:text-warning',
            info: '[&_[data-icon]]:text-info',
          },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
