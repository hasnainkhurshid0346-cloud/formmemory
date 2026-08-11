/**
 * Field Learning Lab — Entry Point
 *
 * Mounts the Lab React application into the #lab-root element
 * defined in lab.html.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { LabApp } from './LabApp';
import './lab.css';

const rootElement = document.getElementById('lab-root');

if (!rootElement) {
  throw new Error('[FormMemory Lab] Root element #lab-root not found.');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <LabApp />
  </React.StrictMode>
);