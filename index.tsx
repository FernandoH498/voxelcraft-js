
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

console.log("%c[VoxelCraft JS]%c Inicializando Engine...", "color: #ff0000; font-weight: bold", "color: inherit");

const rootElement = document.getElementById('root');

if (rootElement) {
  // O React automaticamente remove o conteúdo interno de #root (o loader) ao renderizar
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} else {
  console.error("Erro crítico: Div #root não encontrada.");
}
