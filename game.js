import { terrainGrass, terrainForest, buildingFarm, buildingLumber, buildingStone, buildingGold, buildingMana, buildingCrystal, buildingEssence, buildingHouse, buildingResearch, buildingWonder, heroHuman, heroElf, heroDwarf, logo } from './assets.js';

const ASSETS = {
  terrainGrass, terrainForest, buildingFarm, buildingLumber, buildingStone, buildingGold,
  buildingMana, buildingCrystal, buildingEssence, buildingHouse, buildingResearch, buildingWonder,
  heroHuman, heroElf, heroDwarf, logo
};

const images = {};
Object.keys(ASSETS).forEach(key => {
  const img = new Image();
  img.src = ASSETS[key];
  images[key] = img;
});

const GRID = 12;
const TILE = 60;
let map = Array(GRID).fill().map(() => Array(GRID).fill('terrainGrass'));
let buildings = {}; // "x,y": type
let selectedBuild = null;
let resources = { food: 100, wood: 100, stone: 50, gold: 50, pop: 10, mana: 20, crystals: 10, essence: 5 };
let race = null;
let turn = 1;
let season = 0; // 0 spring, 1 summer, 2 autumn, 3 winter
const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
let research = { basicMagic: false, advancedWonders: false };
let heroes = [];
let selectedHero = null;

const BUILDINGS = {
  farm: { name: 'Farm', cost: { food: 0, wood: 20, stone: 0, gold: 10 }, prod: { food: 5 }, img: 'buildingFarm', req: null },
  lumber: { name: 'Lumber Mill', cost: { wood: 0, stone: 10, gold: 15 }, prod: { wood: 4 }, img: 'buildingLumber', req: null },
  stone: { name: 'Stone Quarry', cost: { wood: 15, stone: 0, gold: 20 }, prod: { stone: 3 }, img: 'buildingStone', req: null },
  gold: { name: 'Market', cost: { wood: 10, stone: 10, gold: 0 }, prod: { gold: 3 }, img: 'buildingGold', req: null },
  mana: { name: 'Mana Tower', cost: { stone: 20, gold: 30, crystals: 5 }, prod: { mana: 4 }, img: 'buildingMana', req: 'basicMagic' },
  crystal: { name: 'Crystal Mine', cost: { wood: 10, stone: 15, gold: 25 }, prod: { crystals: 2 }, img: 'buildingCrystal', req: 'basicMagic' },
  essence: { name: 'Essence Well', cost: { gold: 40, mana: 10 }, prod: { essence: 1 }, img: 'buildingEssence', req: 'basicMagic' },
  house: { name: 'House', cost: { wood: 30, stone: 10, gold: 20 }, prod: { pop: 2 }, img: 'buildingHouse', req: null },
  research: { name: 'Arcane Library', cost: { wood: 40, stone: 20, gold: 50, crystals: 10 }, prod: { mana: 2 }, img: 'buildingResearch', req: null },
  wonder: { name: 'Arcane Citadel', cost: { stone: 100, gold: 200, crystals: 50, essence: 20 }, prod: { mana: 10, gold: 5 }, img: 'buildingWonder', req: 'advancedWonders' }
};

function init() {
  document.getElementById('logo').src = images.logo.src;
  document.querySelectorAll('#races button').forEach(btn => {
    btn.onclick = () => {
      race = btn.dataset.race;
      document.getElementById('start-btn').disabled = false;
      document.querySelectorAll('#races button').forEach(b => b.style.background = '#4a4e69');
      btn.style.background = '#e94560';
    };
  });
  document.getElementById('start-btn').onclick = startGame;
  document.getElementById('next-turn').onclick = nextTurn;
  const canvas = document.getElementById('map');
  canvas.onclick = onMapClick;
  // Wait for images
  setTimeout(render, 500);
}

function startGame() {
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('game').classList.remove('hidden');
  // Race bonuses
  if (race === 'human') resources.gold += 50;
  if (race === 'elf') resources.mana += 30;
  if (race === 'dwarf') resources.stone += 40;
  // Initial heroes
  heroes.push({ name: 'Hero', race, level: 1, img: race === 'elf' ? 'heroElf' : race === 'dwarf' ? 'heroDwarf' : 'heroHuman' });
  // Some forest tiles
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(Math.random() * GRID);
    const y = Math.floor(Math.random() * GRID);
    map[y][x] = 'terrainForest';
  }
  updateUI();
  log(`Welcome, ${race} ruler! Your realm begins.`);
}

function updateUI() {
  const resDiv = document.getElementById('resources');
  resDiv.innerHTML = Object.entries(resources).map(([k, v]) => `<span class="resource">${k}: ${Math.floor(v)}</span>`).join('');
  document.getElementById('season').textContent = `Season: ${seasons[season]}`;
  document.getElementById('turn').textContent = `Turn: ${turn}`;
  // Palette
  const palette = document.getElementById('build-palette');
  palette.innerHTML = '';
  Object.entries(BUILDINGS).forEach(([key, b]) => {
    if (b.req && !research[b.req]) return;
    const btn = document.createElement('button');
    btn.className = 'build-btn';
    btn.textContent = `${b.name} (${Object.entries(b.cost).map(([c,a]) => `${a} ${c}`).join(', ')})`;
    btn.onclick = () => { selectedBuild = key; log(`Selected ${b.name}`); };
    palette.appendChild(btn);
  });
  // Research
  const resPanel = document.getElementById('research');
  resPanel.innerHTML = '';
  if (!research.basicMagic) {
    const btn = document.createElement('button');
    btn.textContent = 'Research Basic Magic (50 mana, 20 crystals)';
    btn.onclick = () => {
      if (resources.mana >= 50 && resources.crystals >= 20) {
        resources.mana -= 50; resources.crystals -= 20;
        research.basicMagic = true;
        log('Basic Magic researched! Mana towers unlocked.');
        updateUI();
      } else log('Not enough resources.');
    };
    resPanel.appendChild(btn);
  }
  if (research.basicMagic && !research.advancedWonders) {
    const btn = document.createElement('button');
    btn.textContent = 'Research Advanced Wonders (100 mana, 50 essence)';
    btn.onclick = () => {
      if (resources.mana >= 100 && resources.essence >= 50) {
        resources.mana -= 100; resources.essence -= 50;
        research.advancedWonders = true;
        log('Advanced Wonders researched! Citadel unlocked.');
        updateUI();
      } else log('Not enough resources.');
    };
    resPanel.appendChild(btn);
  }
  // Heroes
  const heroesDiv = document.getElementById('heroes');
  heroesDiv.innerHTML = heroes.map(h => `<div>${h.name} (Lv ${h.level}) <img src="${images[h.img].src}" width="40"></div>`).join('');
}

function onMapClick(e) {
  if (!selectedBuild) return;
  const rect = e.target.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / TILE);
  const y = Math.floor((e.clientY - rect.top) / TILE);
  if (x < 0 || x >= GRID || y < 0 || y >= GRID) return;
  const key = `${x},${y}`;
  if (buildings[key]) { log('Tile occupied'); return; }
  const b = BUILDINGS[selectedBuild];
  let canAfford = true;
  for (const [res, amt] of Object.entries(b.cost)) {
    if ((resources[res] || 0) < amt) canAfford = false;
  }
  if (!canAfford) { log('Cannot afford'); return; }
  for (const [res, amt] of Object.entries(b.cost)) {
    resources[res] -= amt;
  }
  buildings[key] = selectedBuild;
  log(`Built ${b.name} at ${x},${y}`);
  updateUI();
  render();
}

function nextTurn() {
  turn++;
  // Production
  Object.values(buildings).forEach(type => {
    const b = BUILDINGS[type];
    for (const [res, amt] of Object.entries(b.prod || {})) {
      let mult = 1;
      if (season === 1) mult = 1.2; // summer
      if (season === 3) mult = 0.7; // winter
      resources[res] = (resources[res] || 0) + amt * mult;
    }
  });
  // Pop consumption
  resources.food -= resources.pop * 0.5;
  if (resources.food < 0) { resources.food = 0; log('Food shortage! Population unhappy.'); }
  // Season
  if (turn % 10 === 0) {
    season = (season + 1) % 4;
    log(`Season changed to ${seasons[season]}`);
    if (Math.random() < 0.3) {
      const events = ['Magical storm boosts mana!', 'Earthquake damages stone production temporarily.', 'Festival increases gold.', 'Dragon sighting scares workers.'];
      log(events[Math.floor(Math.random() * events.length)]);
    }
  }
  // Hero leveling simple
  heroes.forEach(h => { if (Math.random() < 0.1) { h.level++; log(`${h.name} leveled up to ${h.level}!`); } });
  updateUI();
  render();
}

function render() {
  const canvas = document.getElementById('map');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const terrain = map[y][x];
      if (images[terrain]) ctx.drawImage(images[terrain], x * TILE, y * TILE, TILE, TILE);
      const key = `${x},${y}`;
      if (buildings[key] && images[BUILDINGS[buildings[key]].img]) {
        ctx.drawImage(images[BUILDINGS[buildings[key]].img], x * TILE, y * TILE, TILE, TILE);
      }
    }
  }
}

function log(msg) {
  const logDiv = document.getElementById('log');
  logDiv.innerHTML += `<div>${msg}</div>`;
  logDiv.scrollTop = logDiv.scrollHeight;
}

window.onload = init;
