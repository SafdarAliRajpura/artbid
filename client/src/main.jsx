import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthProvider } from '@/context/AuthContext';
import { router } from '@/routes/router';
import { startBootLoaderTimers } from '@/lib/bootLoader';
import '@/styles/index.css';

startBootLoaderTimers();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>
);
