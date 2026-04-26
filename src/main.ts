import { App } from './shell/App.js';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');
const app = new App(root);
app.start();
