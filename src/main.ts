import { Cabinet } from './shell/cabinet/Cabinet.js';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing in index.html');

const wrap = document.createElement('div');
wrap.style.cssText = `
  width:100%; height:100%;
  display:flex; align-items:center; justify-content:center;
`;
const cabinet = new Cabinet({ id: 'breakout', title: 'BREAKOUT', locked: false });
wrap.appendChild(cabinet.el);
root.appendChild(wrap);
