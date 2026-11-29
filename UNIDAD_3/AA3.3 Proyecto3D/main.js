import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const canvas = document.querySelector('#canvas');

const escena = new THREE.Scene();
escena.background = new THREE.Color(0xc5d9e8); // Fondo azul claro como en la foto

const camara = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);
camara.position.set(0, 3, 8); 

const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true }); 
renderizador.setSize(window.innerWidth, window.innerHeight);
renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));

renderizador.shadowMap.enabled = true;
renderizador.shadowMap.type = THREE.PCFSoftShadowMap;

// Luz ambiental para que no quede tan oscuro
const luzAmbiental = new THREE.AmbientLight(0xffffff, 0.7);
escena.add(luzAmbiental);

const luzSolar = new THREE.DirectionalLight(0xffffff, 0.8);
luzSolar.position.set(5, 10, 5);
luzSolar.castShadow = true;
luzSolar.shadow.mapSize.width = 1024;
luzSolar.shadow.mapSize.height = 1024;
luzSolar.shadow.camera.bias = -0.005;
escena.add(luzSolar);

const control = new OrbitControls(camara, renderizador.domElement);
control.enableDamping = true;
control.dampingFactor = 0.05; 


const textureLoader = new THREE.TextureLoader();
const geometriaCubo = new THREE.BoxGeometry(1, 1, 1);
const materialCubol = new THREE.MeshStandardMaterial({
    color: 0xffffff, 
    map: textureLoader.load('https://threejs.org/examples/textures/crate.gif'),
    roughness: 0.7,
    metalness: 0.1,
});

const cubo = new THREE.Mesh(geometriaCubo, materialCubol);
cubo.castShadow = true;
escena.add(cubo);


const pedestalArriba = 0.8; 
const pedestalFondo = 1.0;
const separacionPedestal = 0.8;
const pedestalSegmentos = 6;

const geometriaPedestal = new THREE.CylinderGeometry(pedestalArriba, pedestalFondo, 0.6, pedestalSegmentos);
const materialPedestal = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.5 });
const pedestal = new THREE.Mesh(geometriaPedestal, materialPedestal);

pedestal.position.y = 0;
pedestal.castShadow = true;
pedestal.receiveShadow = true;
escena.add(pedestal);


const esferaRadio = 0.3;
const esferaSegmentos = 32;
const geometriaEsfera = new THREE.SphereGeometry(esferaRadio, esferaSegmentos, esferaSegmentos); 
const materialEsfera = new THREE.MeshLambertMaterial({ color: 0xff0000 });

const esfera = new THREE.Mesh(geometriaEsfera, materialEsfera);
esfera.position.y = 2.2;
esfera.castShadow = true;
esfera.receiveShadow = true;
escena.add(esfera);

cubo.position.y = 0.2 + separacionPedestal;

window.addEventListener('resize', () => {
    camara.aspect = window.innerWidth / window.innerHeight;
    camara.updateProjectionMatrix();
    renderizador.setSize(window.innerWidth, window.innerHeight);
    renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

function animar() {
    cubo.rotation.y += 0.01;
    control.update();
    renderizador.render(escena, camara); 
}

renderizador.setAnimationLoop(animar);