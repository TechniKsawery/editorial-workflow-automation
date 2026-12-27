// ==============================================================================
// GŁÓWNY PUNKT WEJŚCIA FRONTENDU (Entry Point)
// ==============================================================================
// Inicjalizacja aplikacji React, ładowanie głównych stylów oraz montowanie 
// komponentu App do elementu root w pliku index.html.

import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Uwaga: React.StrictMode zostało celowo wyłączone, ponieważ podwójnie wywołuje
// useEffect w trybie deweloperskim, co niszczy działanie useBlocker (blokowanie
// nawigacji przy niezapisanych zmianach). StrictMode jest niezgodny z tym wzorcem.
const render = () => ReactDOM.createRoot(document.getElementById('root')!).render(<App />);

// Wersja demo (GitHub Pages) działa bez backendu; w zwykłym buildzie ten kod jest pomijany.
if (import.meta.env.VITE_DEMO === 'true') {
  import('./demo/server').then(({ installDemoServer }) => {
    installDemoServer();
    render();
  });
} else {
  render();
}
