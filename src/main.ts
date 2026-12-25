import './style.css';
import { bootApp } from './ui/app';

function start(): void {
  bootApp();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
