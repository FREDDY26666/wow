// ============ Town / Haven hub logic ============

let selectedClass = 'warrior';

function renderTownScreen(meta) {
  document.getElementById('town-essence').textContent = meta.essence;
  document.getElementById('town-best-floor').textContent = meta.bestFloor;
  document.getElementById('town-kills').textContent = meta.totalKills;

  const classDiv = document.getElementById('class-select');
  classDiv.innerHTML = '';
  for (const key in CLASSES) {
    const cls = CLASSES[key];
    const card = document.createElement('div');
    card.className = 'class-card' + (key === selectedClass ? ' selected' : '');
    card.innerHTML = `<h4>${cls.icon} ${cls.name}</h4><p>${cls.desc}</p>`;
    card.onclick = () => { selectedClass = key; renderTownScreen(meta); };
    classDiv.appendChild(card);
  }

  const upDiv = document.getElementById('upgrade-list');
  upDiv.innerHTML = '';
  for (const up of META_UPGRADES) {
    const owned = meta.upgrades[up.key] || 0;
    const cost = up.cost + owned * Math.round(up.cost * 0.6);
    const maxed = owned >= up.max;
    const row = document.createElement('div');
    row.className = 'upgrade-row';
    row.innerHTML = `
      <div class="info"><strong>${up.name}</strong> (${owned}/${up.max})<div>${up.desc}</div></div>
      <button ${maxed ? 'disabled' : (meta.essence < cost ? 'disabled' : '')}>${maxed ? '완료' : `${cost} 💎`}</button>
    `;
    row.querySelector('button').onclick = () => {
      if (maxed || meta.essence < cost) return;
      meta.essence -= cost;
      meta.upgrades[up.key] = owned + 1;
      saveMeta(meta);
      renderTownScreen(meta);
    };
    upDiv.appendChild(row);
  }
}

function getSelectedClass() { return selectedClass; }
