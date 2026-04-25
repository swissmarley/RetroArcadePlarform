const root = document.getElementById('app');
if (!root) throw new Error('#app missing in index.html');
root.innerHTML = `
  <div class="scanlines" style="
    width:100%; height:100%;
    display:flex; align-items:center; justify-content:center;
    color:var(--neon-magenta); text-shadow:var(--glow-magenta);
    letter-spacing:3px; font-size:16px;
  ">▌ INSERT COIN ▌</div>
`;
