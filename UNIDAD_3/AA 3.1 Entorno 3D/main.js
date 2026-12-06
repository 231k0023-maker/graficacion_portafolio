import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x141826); //0xf0f0f0

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.z = 5;


const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);


const geometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const material = new THREE.MeshStandardMaterial({
  color: 0xff0000, //rojo
  wireframe: true
  
});
const cubo = new THREE.Mesh(geometry, material);
scene.add(cubo);


const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
directionalLight.position.set(5, 5, 5);
scene.add(directionalLight);



function animate() {
  requestAnimationFrame(animate);

  
  cubo.rotation.x += 0.01;
  cubo.rotation.y += 0.01;

  let escala = 1 + Math.sin(Date.now() * 0.003) * 0.3; 
  cubo.scale.set(escala, escala, escala);
  
  renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
