import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initStoredUiFont} from './lib/uiPreferences';

initStoredUiFont();
createRoot(document.getElementById('root')!).render(<App />);
