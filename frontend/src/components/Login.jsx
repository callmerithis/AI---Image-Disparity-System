import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Shield, Lock, User, Terminal } from 'lucide-react';
import { motion } from 'framer-motion';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post('http://localhost:5001/api/login', {
        username,
        password,
      });
      if (response.data.success) {
        localStorage.setItem('adminToken', response.data.token);
        navigate('/simulator');
      }
    } catch {
      setError('ACCESS DENIED: INVALID CREDENTIALS');
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      background: 'var(--bg-body)',
      fontFamily: 'var(--font-sans)',
      backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(76, 175, 80, 0.05) 0%, transparent 70%)'
    }}>
      <motion.div 
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="cds-card" 
        style={{ width: '100%', maxWidth: '420px', padding: '30px' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '16px',
            background: 'rgba(76, 175, 80, 0.1)',
            border: '1px solid rgba(76, 175, 80, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1rem'
          }}>
            <Shield size={32} color="var(--accent)" />
          </div>
          <h2 style={{ color: 'var(--text-primary)', fontSize: '1.4rem', fontWeight: '600', letterSpacing: '0.02em', marginBottom: '6px' }}>
            OpenCV Access Portal
          </h2>
          <p style={{ color: 'var(--accent)', fontSize: '0.8rem', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            System Authentication
          </p>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: 'var(--text-tertiary)', fontSize: '0.75rem', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <User size={14} /> User ID
            </label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter User ID"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '12px 14px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.9rem',
                outline: 'none',
                transition: 'border-color 0.2s',
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--accent)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border-default)'}
              required 
            />
          </div>

          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: 'var(--text-tertiary)', fontSize: '0.75rem', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <Lock size={14} /> Security Key
            </label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '12px 14px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.9rem',
                outline: 'none',
                transition: 'border-color 0.2s',
                letterSpacing: password ? '0.2em' : 'normal',
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--accent)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border-default)'}
              required 
            />
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -5 }} 
              animate={{ opacity: 1, y: 0 }} 
              style={{ 
                color: '#ff5252', 
                background: 'rgba(255, 82, 82, 0.1)',
                border: '1px solid rgba(255, 82, 82, 0.2)',
                padding: '10px',
                borderRadius: 'var(--radius-sm)',
                textAlign: 'center', 
                fontFamily: 'var(--font-mono)', 
                fontSize: '0.75rem',
                letterSpacing: '0.05em'
              }}
            >
              {error}
            </motion.div>
          )}

          <button 
            type="submit" 
            className="cds-download-main-btn" 
            style={{ 
              width: '100%', 
              justifyContent: 'center', 
              marginTop: '10px',
              padding: '12px',
              fontSize: '0.85rem',
              letterSpacing: '0.05em'
            }}
          >
            <Terminal size={16} /> INITIALIZE SECURE SESSION
          </button>
        </form>

        <div style={{ marginTop: '2.5rem', borderTop: '1px solid var(--border-default)', paddingTop: '1.25rem', textAlign: 'center' }}>
          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.65rem', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Image Processing & Disparity System
            <br/>
            Engine Status: ONLINE
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
