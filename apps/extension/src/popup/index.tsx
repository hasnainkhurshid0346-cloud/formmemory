/**
 * Popup Entry Point
 *
 * This is the React entry point for the extension popup.
 * It mounts the React application into the #root element
 * defined in index.html.
 *
 * The popup is destroyed when the user clicks away from it
 * and recreated when they click the extension icon again.
 * Do not store important state here — use chrome.storage.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('[FormMemory Popup] Root element not found. Check index.html.');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);