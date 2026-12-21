import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

const root = createRoot(document.getElementById('root'));

async function start() {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    try {
      if (!import.meta.env.DEV) throw new Error('Mock API requires the development server');
      // Load this optional module only from Vite's dev server. Production has no MSW dependency.
      const mockModule = './services/startMockApi.js';
      const { startMockApi } = await import(/* @vite-ignore */ mockModule);
      await startMockApi();
    } catch {
      root.render(
        <p role="alert" className="mx-auto max-w-lg p-8">
          Không thể bật dữ liệu mẫu. Dùng máy chủ phát triển với MSW và mockServiceWorker.js.
        </p>
      );
      return;
    }
  }
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

void start();
