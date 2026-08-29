import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import CamouflageSimulator from './components/CamouflageSimulator';
import Login from './components/Login';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('adminToken');
  if (!token) return <Navigate to="/" replace />;
  return children;
};

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/simulator" element={
          <ProtectedRoute>
            <CamouflageSimulator />
          </ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
