import { Route, Routes } from 'react-router-dom';

import { App } from '@/App';

export const AppRouter = () => (
  <Routes>
    <Route path="/" element={<App />} />
  </Routes>
);
