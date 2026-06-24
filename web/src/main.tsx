import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './app.css';

// Note: no StrictMode — TipTap's editor doesn't tolerate the double-mount.
const root = document.getElementById('root');
if (!root) throw new Error('missing #root');

createRoot(root).render(<App />);
