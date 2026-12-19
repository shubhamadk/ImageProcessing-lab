import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AboutPage } from './pages/AboutPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LabPage } from './pages/LabPage.tsx';
import { PracticePage } from './pages/PracticePage.tsx';
import { TheoryPage } from './pages/TheoryPage.tsx';
import { LabProvider } from './state/LabContext.tsx';
import { Layout } from './ui/Layout.tsx';

export function App() {
  return (
    <LabProvider>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/lab" element={<LabPage />} />
            <Route path="/theory" element={<TheoryPage />} />
            <Route path="/theory/:topicId" element={<TheoryPage />} />
            <Route path="/practice" element={<PracticePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
    </LabProvider>
  );
}
