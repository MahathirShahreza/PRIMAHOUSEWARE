import { render } from 'preact';
import './style.css';
import { App } from './app.jsx';
import { load } from './store.js';
import { isNative } from './lib/platform.js';

render(<App />, document.getElementById('app'));
load();
if ('serviceWorker' in navigator && !isNative() && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
