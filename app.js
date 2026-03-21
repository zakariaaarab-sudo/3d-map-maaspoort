import * as THREE from 'https://unpkg.com/three@0.162.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.162.0/examples/jsm/controls/OrbitControls.js';

const routeKm = 858;
const aeroCd = 0.32;
const frontalArea = 2.02;
const rollingCoefficient = 0.013;
const drivetrainEfficiency = 0.85;
const airDensity = 1.225;
const fuelDensity = 0.745;
const wheelRadius = 0.29;
const tunedEngine = {
  powerKw: 114, // ~155 pk
  torqueNm: 190,
  wheelPowerKw: 114 * drivetrainEfficiency,
};

const inputs = {
  speed: document.querySelector('#speed'),
  mass: document.querySelector('#mass'),
  boostUse: document.querySelector('#boostUse'),
};

const outputs = {
  speed: document.querySelector('#speedValue'),
  mass: document.querySelector('#massValue'),
  boostUse: document.querySelector('#boostValue'),
  metrics: document.querySelector('#metrics'),
};

function solveMaxGradeSpeed({ massKg, grade, availableWheelPowerKw }) {
  const rollingForce = massKg * 9.81 * rollingCoefficient;
  const gradeForce = massKg * 9.81 * grade;
  let bestSpeedMs = 0;

  for (let speedMs = 1; speedMs <= 80; speedMs += 0.1) {
    const dragForce = 0.5 * airDensity * aeroCd * frontalArea * speedMs ** 2;
    const requiredPowerKw = ((dragForce + rollingForce + gradeForce) * speedMs) / 1000;
    if (requiredPowerKw <= availableWheelPowerKw) {
      bestSpeedMs = speedMs;
    }
  }

  return bestSpeedMs;
}

function calculateSimulation({ speedKmh, massKg, boostUsePercent }) {
  const speedMs = speedKmh / 3.6;
  const dragForce = 0.5 * airDensity * aeroCd * frontalArea * speedMs ** 2;
  const rollingForce = massKg * 9.81 * rollingCoefficient;
  const flatForce = dragForce + rollingForce;
  const flatPowerKw = (flatForce * speedMs) / 1000;

  const grade = 0.10;
  const gradeForce = massKg * 9.81 * grade;
  const totalGradeForce = flatForce + gradeForce;
  const climbPowerKw = (totalGradeForce * speedMs) / 1000;
  const wheelTorqueNeededNm = totalGradeForce * wheelRadius;

  const reserveKw = tunedEngine.wheelPowerKw - climbPowerKw;
  const maxSpeedOnGradeMs = solveMaxGradeSpeed({
    massKg,
    grade,
    availableWheelPowerKw: tunedEngine.wheelPowerKw,
  });

  const timeHours = routeKm / speedKmh;
  const baselineLitersPer100 = 6.6;
  const boostPenalty = 1 + boostUsePercent / 100 * 0.38;
  const speedPenalty = 1 + Math.max(0, speedKmh - 100) * 0.012;
  const consumptionL100 = baselineLitersPer100 * boostPenalty * speedPenalty;
  const tripLiters = (routeKm / 100) * consumptionL100;
  const fuelKg = tripLiters * fuelDensity;

  return {
    dragForce,
    flatPowerKw,
    climbPowerKw,
    totalGradeForce,
    wheelTorqueNeededNm,
    reserveKw,
    timeHours,
    consumptionL100,
    tripLiters,
    fuelKg,
    maxSpeedOnGradeKmh: Math.max(35, maxSpeedOnGradeMs * 3.6),
  };
}

function metric(title, value, detail) {
  return `
    <article class="metric">
      <h3>${title}</h3>
      <strong>${value}</strong>
      <small>${detail}</small>
    </article>
  `;
}

function renderMetrics() {
  const speedKmh = Number(inputs.speed.value);
  const massKg = Number(inputs.mass.value);
  const boostUsePercent = Number(inputs.boostUse.value);

  outputs.speed.textContent = speedKmh;
  outputs.mass.textContent = massKg;
  outputs.boostUse.textContent = boostUsePercent;

  const result = calculateSimulation({ speedKmh, massKg, boostUsePercent });
  const powerMargin = result.reserveKw > 0 ? 'voldoende marge' : 'onvoldoende marge';

  outputs.metrics.innerHTML = [
    metric(
      'Geschat verbruik',
      `${result.consumptionL100.toFixed(1)} L/100 km`,
      `Over ${routeKm} km betekent dat ongeveer ${result.tripLiters.toFixed(1)} liter benzine.`
    ),
    metric(
      'Reistijd',
      `${result.timeHours.toFixed(1)} uur`,
      `Constante snelwegkruissnelheid zonder stops tussen Den Bosch en Innsbruck.`
    ),
    metric(
      'Vermogen op 10% helling',
      `${result.climbPowerKw.toFixed(1)} kW`,
      `Benodigd aan de wielen bij ${speedKmh} km/u. De setup levert circa ${tunedEngine.wheelPowerKw.toFixed(1)} kW.`
    ),
    metric(
      'Kracht op 10% helling',
      `${result.totalGradeForce.toFixed(0)} N`,
      `Dat vraagt ongeveer ${result.wheelTorqueNeededNm.toFixed(0)} Nm effectief op het wiel.`
    ),
    metric(
      'Vermogensreserve',
      `${result.reserveKw.toFixed(1)} kW`,
      `Bij deze snelheid is de marge ${powerMargin}; lager dan 0 betekent terugschakelen of langzamer rijden.`
    ),
    metric(
      'Theoretische topsnelheid op 10%',
      `${result.maxSpeedOnGradeKmh.toFixed(0)} km/u`,
      `Praktische waarde op basis van deze simpele fysica, zonder hittesoak, gearing-limieten of hoogteverlies.`
    ),
  ].join('');
}

for (const input of Object.values(inputs)) {
  input.addEventListener('input', renderMetrics);
}

renderMetrics();

const sceneHost = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
sceneHost.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x061018, 18, 60);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
camera.position.set(6.5, 3.2, 8.8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 1.2, 0);

scene.add(new THREE.AmbientLight(0xcce6ff, 1.8));
const sun = new THREE.DirectionalLight(0xffffff, 2.4);
sun.position.set(8, 12, 6);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x203040, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 8),
  new THREE.MeshStandardMaterial({ color: 0x2b313b, roughness: 0.9 })
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.01;
scene.add(road);

const laneStripeMaterial = new THREE.MeshStandardMaterial({ color: 0xf8f2b8, emissive: 0x524d16 });
for (let i = -5; i <= 5; i += 2) {
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2, 0.02, 0.12), laneStripeMaterial);
  stripe.position.set(i * 2.5, 0.03, 0);
  scene.add(stripe);
}

const car = new THREE.Group();
scene.add(car);

const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xb71c1c, metalness: 0.45, roughness: 0.4 });
const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.45, metalness: 0.1, roughness: 0.05 });
const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.7 });
const intercoolerMaterial = new THREE.MeshStandardMaterial({ color: 0xa7b7c9, metalness: 0.75, roughness: 0.3 });
const turboMaterial = new THREE.MeshStandardMaterial({ color: 0x93a5ad, metalness: 0.8, roughness: 0.35 });

const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.72, 1.69), bodyMaterial);
lowerBody.position.y = 0.76;
car.add(lowerBody);

const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.62, 1.48), bodyMaterial);
cabin.position.set(-0.1, 1.34, 0);
car.add(cabin);

const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 1.58), bodyMaterial);
hoodSlope.position.set(1.56, 1.1, 0);
hoodSlope.rotation.z = -0.14;
car.add(hoodSlope);

const rearSlope = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 1.56), bodyMaterial);
rearSlope.position.set(-1.88, 1.18, 0);
rearSlope.rotation.z = 0.18;
car.add(rearSlope);

const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.48, 1.4), glassMaterial);
windshield.position.set(0.82, 1.36, 0);
windshield.rotation.z = -0.45;
car.add(windshield);

const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 1.32), glassMaterial);
rearWindow.position.set(-1.2, 1.35, 0);
rearWindow.rotation.z = 0.54;
car.add(rearWindow);

const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.34, 1.26), glassMaterial);
sideGlass.position.set(-0.05, 1.36, 0);
car.add(sideGlass);

const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.18), intercoolerMaterial);
intercooler.position.set(2.1, 0.62, 0);
car.add(intercooler);

const turbo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.07, 18, 30), turboMaterial);
turbo.position.set(1.15, 1.05, 0.48);
turbo.rotation.y = Math.PI / 2;
car.add(turbo);

const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 12), darkMaterial);
exhaust.position.set(-2.2, 0.4, 0.42);
exhaust.rotation.z = Math.PI / 2;
car.add(exhaust);

const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x090909, roughness: 0.85 });
const rimMaterial = new THREE.MeshStandardMaterial({ color: 0xaeb7bf, metalness: 0.85, roughness: 0.35 });
const wheelPositions = [
  [1.42, 0.4, 0.82],
  [1.42, 0.4, -0.82],
  [-1.2, 0.4, 0.82],
  [-1.2, 0.4, -0.82],
];

for (const [x, y, z] of wheelPositions) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 32), wheelMaterial);
  tire.rotation.z = Math.PI / 2;
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 20), rimMaterial);
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  wheel.position.set(x, y, z);
  car.add(wheel);
}

const bbox = new THREE.Box3().setFromObject(car);
const size = bbox.getSize(new THREE.Vector3());
const label = document.createElement('div');
label.className = 'scale-label';
label.textContent = `3D schaal: ${size.x.toFixed(2)}m × ${size.z.toFixed(2)}m × ${size.y.toFixed(2)}m`;
sceneHost.appendChild(label);
Object.assign(label.style, {
  position: 'absolute',
  right: '24px',
  bottom: '24px',
  padding: '10px 14px',
  borderRadius: '999px',
  background: 'rgba(8, 16, 24, 0.72)',
  color: '#eaf3ff',
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: '0.92rem',
  border: '1px solid rgba(255,255,255,0.08)'
});
sceneHost.style.position = 'relative';

function resize() {
  const { clientWidth, clientHeight } = sceneHost;
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(clientWidth, clientHeight);
}

window.addEventListener('resize', resize);
resize();

function animate() {
  requestAnimationFrame(animate);
  car.rotation.y += 0.0025;
  controls.update();
  renderer.render(scene, camera);
}

animate();
