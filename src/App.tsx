import { HashRouter, Route, Routes } from 'react-router-dom';
import { ImageProvider } from './ui/ImageContext';
import { Layout } from './ui/Layout';
import Home from './pages/Home';
import Lab from './pages/Lab';
import { Practice } from './pages/Simple';
import { TheoryIndex, TheoryPage } from './pages/Theory';
import About from './pages/About';

export function App() {
  return (
    <ImageProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="lab" element={<Lab />} />
            <Route path="theory" element={<TheoryIndex />} />
            <Route path="theory/*" element={<TheoryPage />} />
            <Route path="practice" element={<Practice />} />
            <Route path="about" element={<About />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </HashRouter>
    </ImageProvider>
  );
}
