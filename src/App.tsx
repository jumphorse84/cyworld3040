import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Portal from './pages/Portal';
import Minihompi from './pages/Minihompi';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Portal />} />
        {/* 임시로 어떤 userId가 오더라도 똑같은 Minihompi를 띄우게 연결 */}
        <Route path="/minihompi/:userId" element={<Minihompi />} />
      </Routes>
    </BrowserRouter>
  );
}
