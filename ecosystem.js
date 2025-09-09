document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const graphCanvas = document.getElementById('graphCanvas');
  const graphCtx = graphCanvas ? graphCanvas.getContext('2d') : null;
  const statsDisplay = document.getElementById('stats');
  const logDisplay = document.getElementById('logDisplay');

  if (!ctx || !graphCtx) {
    console.error('Canvas not found. Ensure the script is running in a browser with the correct HTML.');
    return;
  }

  // Global variables
  let agents = [];
  let weather = 'sunny'; // 'sunny', 'rainy', 'drought'
  let frameCount = 0;
  let simSpeed = 1;
  let mutationRate = 0.02;
  let weatherFreq = 300; // Weather change interval in frames
  let populationHistory = { plants: [], herbivores: [], predators: [] }; // For graphing
  let mutationCount = 0; // Track mutation occurrences

  class Agent {
    constructor(x, y, type, energy, traits = { speed: 2, efficiency: 0.1, darkness: 0 }) {
      this.x = x;
      this.y = y;
      this.type = type;
      this.energy = energy;
      this.size = type === 'plant' ? 5 : 10;
      this.traits = traits; // { speed, efficiency, darkness }
    }

    update(agents) {
      // Apply weather effects
      this.applyWeatherEffects();

      if (this.type === 'plant') {
        // Plants: Gain energy from photosynthesis (weather-dependent)
        this.energy += 0.12 * (weather === 'rainy' ? 2 : weather === 'drought' ? 0.5 : 1);
        if (this.energy > 20 && Math.random() < 0.008) {
          agents.push(this.reproduce());
          addLog(`Plant reproduced at (${Math.round(this.x)}, ${Math.round(this.y)})`);
        }
      } else {
        // Animals: Energy consumption from movement
        this.move();
        this.energy -= this.traits.efficiency;
        if (this.type === 'herbivore') {
          // Herbivores: Eat plants to gain energy
          const eaten = this.eat(agents, 'plant', 20);
          if (eaten) addLog(`Herbivore ate plant at (${Math.round(this.x)}, ${Math.round(this.y)})`);
        }
        if (this.type === 'predator') {
          // Predators: Eat herbivores to gain energy
          const eaten = this.eat(agents, 'herbivore', 40);
          if (eaten) addLog(`Predator ate herbivore at (${Math.round(this.x)}, ${Math.round(this.y)})`);
        }
        if (this.energy > 30 && Math.random() < 0.003) {
          agents.push(this.reproduce());
          addLog(`${this.type.charAt(0).toUpperCase() + this.type.slice(1)} reproduced at (${Math.round(this.x)}, ${Math.round(this.y)})`);
        }
        // Death if energy drops too low
        if (this.energy <= -15) {
          addLog(`${this.type.charAt(0).toUpperCase() + this.type.slice(1)} died at (${Math.round(this.x)}, ${Math.round(this.y)}) with energy ${this.energy.toFixed(2)}`);
          return false;
        }
      }
      return true;
    }

    applyWeatherEffects() {
      if (weather === 'drought' && this.type !== 'plant') this.energy -= 0.05;
      if (weather === 'rainy' && this.type === 'plant') this.energy += 0.05;
    }

    move() {
      this.x += (Math.random() * this.traits.speed * 2 - this.traits.speed);
      this.y += (Math.random() * this.traits.speed * 2 - this.traits.speed);
      // Keep within canvas bounds
      this.x = Math.max(this.size, Math.min(canvas.width - this.size, this.x));
      this.y = Math.max(this.size, Math.min(canvas.height - this.size, this.y));
    }

    eat(agents, targetType, energyGain) {
      for (let i = 0; i < agents.length; i++) {
        if (agents[i].type === targetType && this.distanceTo(agents[i]) < 20) {
          this.energy += energyGain;
          agents.splice(i, 1);
          return true;
        }
      }
      return false;
    }

    reproduce() {
      const newTraits = { ...this.traits };
      let mutated = false;
      if (Math.random() < mutationRate) {
        newTraits.speed += Math.random() * 0.5 - 0.25;
        mutated = true;
      }
      if (Math.random() < mutationRate) {
        newTraits.efficiency += Math.random() * 0.05 - 0.025;
        mutated = true;
      }
      if (Math.random() < mutationRate) {
        newTraits.darkness += Math.floor(Math.random() * 5) + 1 * (Math.random() < 0.5 ? -1 : 1);
        mutated = true;
      }
      if (mutated) mutationCount++;

      newTraits.speed = Math.max(1, Math.min(5, newTraits.speed));
      newTraits.efficiency = Math.max(0.1, Math.min(0.5, newTraits.efficiency));
      newTraits.darkness = Math.max(0, Math.min(99, newTraits.darkness));
      let newX = this.x + Math.random() * 20 - 10;
      let newY = this.y + Math.random() * 20 - 10;
      newX = Math.max(10, Math.min(canvas.width - 10, newX));
      newY = Math.max(10, Math.min(canvas.height - 10, newY));
      return new Agent(newX, newY, this.type, 15, newTraits);
    }

    distanceTo(other) {
      return Math.sqrt((this.x - other.x) ** 2 + (this.y - other.y) ** 2);
    }

    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      const baseColor = this.type === 'plant' ? [0, 255, 0] : this.type === 'herbivore' ? [0, 0, 255] : [255, 0, 0];
      const shade = 255 - Math.floor((this.traits.darkness / 99) * 255);
      const shadedColor = baseColor.map(c => Math.floor(c * (shade / 255)));
      ctx.fillStyle = `rgba(${shadedColor[0]}, ${shadedColor[1]}, ${shadedColor[2]}, ${0.5 + this.traits.speed / 10})`;
      ctx.fill();
    }
  }

  function addAgent(type) {
    const energy = type === 'plant' ? 10 : type === 'herbivore' ? 25 : 30;
    const traits = { speed: 2 + Math.random(), efficiency: 0.1 + Math.random() * 0.1 - 0.05, darkness: Math.floor(Math.random() * 100) };
    const x = Math.random() * (canvas.width - 20) + 10;
    const y = Math.random() * (canvas.height - 20) + 10;
    agents.push(new Agent(x, y, type, energy, traits));
    if (type === 'herbivore') {
      agents.push(new Agent(x + Math.random() * 20 - 10, y + Math.random() * 20 - 10, 'plant', 10, { speed: 0, efficiency: 0, darkness: 0 }));
    }
    addLog(`${type.charAt(0).toUpperCase() + type.slice(1)} added at (${Math.round(x)}, ${Math.round(y)})`);
  }

  function removeAgent() {
    if (agents.length > 0) {
      const index = Math.floor(Math.random() * agents.length);
      const removed = agents[index];
      addLog(`Removed ${removed.type} at (${Math.round(removed.x)}, ${Math.round(removed.y)})`);
      agents.splice(index, 1);
    }
  }

  function introduceInvasive() {
    for (let i = 0; i < 3; i++) {
      addAgent('predator');
      agents[agents.length - 1].energy = 50;
      agents[agents.length - 1].traits.speed = 4;
    }
    addLog('Introduced 3 invasive predators');
  }

  function setSpeed(value) { simSpeed = parseInt(value); }
  function setMutation(value) { mutationRate = parseFloat(value); }
  function setWeatherFreq(value) { weatherFreq = parseInt(value); }

  function updateWeather() {
    const weathers = ['sunny', 'rainy', 'drought'];
    const oldWeather = weather;
    weather = weathers[Math.floor(Math.random() * weathers.length)];
    if (oldWeather !== weather) addLog(`Weather changed to ${weather}`);
  }

  function drawGraph() {
    graphCtx.clearRect(0, 0, graphCanvas.width, graphCanvas.height);
    const maxHistory = 100;
    Object.keys(populationHistory).forEach((key, index) => {
      graphCtx.beginPath();
      graphCtx.strokeStyle = index === 0 ? 'green' : index === 1 ? 'blue' : 'red';
      const history = populationHistory[key].slice(-maxHistory);
      history.forEach((val, i) => {
        const x = (i / maxHistory) * graphCanvas.width;
        const y = graphCanvas.height - (val / 50) * graphCanvas.height;
        if (i === 0) graphCtx.moveTo(x, y);
        else graphCtx.lineTo(x, y);
      });
      graphCtx.stroke();
    });
  }

  function addLog(message) {
    const logEntry = document.createElement('p');
    logEntry.textContent = `[Frame ${frameCount}] ${message}`;
    logDisplay.appendChild(logEntry);
    if (logDisplay.children.length > 10) {
      logDisplay.removeChild(logDisplay.children[0]);
    }
    logDisplay.scrollTop = logDisplay.scrollHeight;
  }

  function update() {
    for (let s = 0; s < simSpeed; s++) {
      frameCount++;
      if (frameCount % weatherFreq === 0) updateWeather();
      agents = agents.filter(agent => agent.update(agents));

      if (frameCount % 10 === 0) {
        const plantCount = agents.filter(a => a.type === 'plant').length;
        const herbivoreCount = agents.filter(a => a.type === 'herbivore').length;
        const predatorCount = agents.filter(a => a.type === 'predator').length;
        populationHistory.plants.push(plantCount);
        populationHistory.herbivores.push(herbivoreCount);
        populationHistory.predators.push(predatorCount);
        // Log extinction events
        if (plantCount === 0 && herbivoreCount === 0 && predatorCount === 0) {
          addLog('All agents extinct!');
        } else if (plantCount === 0) {
          addLog('Plants extinct!');
        } else if (herbivoreCount === 0 && predatorCount > 0) {
          addLog('Herbivores extinct!');
        }
      }
    }

    // Clear canvas with light gray background
    ctx.fillStyle = '#F0F0F0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    agents.forEach(agent => agent.draw());
    drawGraph();

    const plantCount = agents.filter(a => a.type === 'plant').length;
    const herbivoreCount = agents.filter(a => a.type === 'herbivore').length;
    const predatorCount = agents.filter(a => a.type === 'predator').length;
    statsDisplay.textContent = `Plants: ${plantCount} | Herbivores: ${herbivoreCount} | Predators: ${predatorCount} | Mutations: ${mutationCount} | Weather: ${weather.charAt(0).toUpperCase() + weather.slice(1)}`;

    requestAnimationFrame(update);
  }

  // Expose functions to global scope for HTML event handlers
  window.addAgent = addAgent;
  window.removeAgent = removeAgent;
  window.introduceInvasive = introduceInvasive;
  window.setSpeed = setSpeed;
  window.setMutation = setMutation;
  window.setWeatherFreq = setWeatherFreq;

  // Initialize simulation
  for (let i = 0; i < 30; i++) addAgent('plant');
  for (let i = 0; i < 8; i++) addAgent('herbivore');
  for (let i = 0; i < 2; i++) addAgent('predator');
  update();
});