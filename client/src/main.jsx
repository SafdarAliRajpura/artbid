import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { AuthProvider } from '@/context/AuthContext';
import { router } from '@/routes/router';
import { startBootLoaderTimers } from '@/lib/bootLoader';
import { applyTheme, readTheme } from '@/lib/theme';
// Fonts ship with the app (no third-party font requests), Latin subset only
import '@/styles/fonts.css';
import '@/styles/index.css';

applyTheme(readTheme()); // before the first render, so the saved theme never flashes
startBootLoaderTimers();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>
);
