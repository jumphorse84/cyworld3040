import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Portal from './pages/Portal';
import Minihompi from './pages/Minihompi';
import GiftShop from './pages/GiftShop';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Portal />} />
        <Route path="/minihompi/:userId" element={<Minihompi />} />
        <Route path="/gift-shop" element={<GiftShop />} />
      </Routes>
    </BrowserRouter>
  );
}
