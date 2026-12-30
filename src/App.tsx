import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LegacyPage from './pages/LegacyPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LegacyPage />} />
        <Route path="/about-us" element={<LegacyPage />} />
        <Route path="/application" element={<LegacyPage />} />
        <Route path="/book-appointment" element={<LegacyPage />} />
        <Route path="/contact" element={<LegacyPage />} />
        <Route path="/data-deletion" element={<LegacyPage />} />
        <Route path="/documents-upload" element={<LegacyPage />} />
        <Route path="/emi-calculator" element={<LegacyPage />} />
        <Route path="/join-us" element={<LegacyPage />} />
        <Route path="/privacy-policy" element={<LegacyPage />} />
        <Route path="/refer-and-earn" element={<LegacyPage />} />
        <Route path="/terms-of-services" element={<LegacyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
