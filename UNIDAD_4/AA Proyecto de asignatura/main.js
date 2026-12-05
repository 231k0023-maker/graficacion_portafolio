import * as THREE from 'three';

const FICHA_TECNICA = {
     institucion: "TECNOLÓGICO NACIONAL DE MÉXICO",
    carrera: "Ingeniería en Sistemas Computacionales",
    asignatura: "Graficación",
    semestre: "3° Semestre",
    grupo: "Grupo A",
    alumno: "Luis Angel Sosa Alvarado",
    docente: "MTI. Paloma Gongora Sabido",
    rutaLogoInstitucion: "./logos/logo_institucion.jpg",
    rutaLogoCarrera: "./logos/logo_carrera.png.avif"
};

const lienzo = document.querySelector('#lienzo');
const escena = new THREE.Scene();

function crearTexturaCielo() {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1024;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.4, '#3b82f6');
    grad.addColorStop(0.8, '#93c5fd');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2048, 1024);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (let i = 0; i < 80; i++) {
        const x = Math.random() * 2048;
        const y = 100 + Math.random() * 400;
        const rx = 60 + Math.random() * 150;
        const ry = 20 + Math.random() * 50;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(200, 200, 220, 0.4)';
        ctx.beginPath();
        ctx.ellipse(x - 10, y + 10, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    }
    return new THREE.CanvasTexture(c);
}

const texturaCielo = crearTexturaCielo();
escena.background = texturaCielo;
escena.background.mapping = THREE.EquirectangularReflectionMapping;
escena.fog = new THREE.FogExp2(0xbfdbfe, 0.004);

const camara = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);

const renderizador = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
renderizador.setSize(window.innerWidth, window.innerHeight);
renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderizador.shadowMap.enabled = true;
renderizador.shadowMap.type = THREE.PCFSoftShadowMap;
renderizador.toneMapping = THREE.ACESFilmicToneMapping;

function hash2(ix, iy, seed) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
}

function ruidoPeriodico(x, y, px, py, seed) {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const xa = ((x0 % px) + px) % px, xb = (xa + 1) % px;
    const ya = ((y0 % py) + py) % py, yb = (ya + 1) % py;
    const a = hash2(xa, ya, seed), b = hash2(xb, ya, seed);
    const c = hash2(xa, yb, seed), dd = hash2(xb, yb, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + dd) * sx * sy;
}

function fbm(u, v, fx, fy, octavas, semilla) {
    let amp = 0.5, suma = 0, norma = 0;
    for (let o = 0; o < octavas; o++) {
        const px = fx << o, py = fy << o;
        suma += amp * ruidoPeriodico(u * px, v * py, px, py, semilla + o);
        norma += amp;
        amp *= 0.5;
    }
    return suma / norma;
}

const mezclar = (a, b, t) => {
    t = Math.max(0, Math.min(1, t));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};

function generarMapas(tam, fn, fuerzaRelieve) {
    const crear = () => {
        const c = document.createElement('canvas');
        c.width = c.height = tam;
        const ctx = c.getContext('2d');
        return { c, ctx, img: ctx.createImageData(tam, tam) };
    };
    const col = crear(), rug = crear(), nor = crear();
    const alt = new Float32Array(tam * tam);

    for (let y = 0; y < tam; y++) {
        for (let x = 0; x < tam; x++) {
            const i = y * tam + x, k = i * 4;
            const p = fn(x / tam, y / tam);
            col.img.data[k] = p.c[0];
            col.img.data[k + 1] = p.c[1];
            col.img.data[k + 2] = p.c[2];
            col.img.data[k + 3] = 255;
            const r = Math.max(0, Math.min(255, p.r * 255));
            rug.img.data[k] = rug.img.data[k + 1] = rug.img.data[k + 2] = r;
            rug.img.data[k + 3] = 255;
            alt[i] = p.h;
        }
    }

    for (let y = 0; y < tam; y++) {
        for (let x = 0; x < tam; x++) {
            const xl = (x - 1 + tam) % tam, xr = (x + 1) % tam;
            const yu = (y - 1 + tam) % tam, yd = (y + 1) % tam;
            const dx = (alt[y * tam + xr] - alt[y * tam + xl]) * fuerzaRelieve;
            const dy = (alt[yd * tam + x] - alt[yu * tam + x]) * fuerzaRelieve;
            const nx = -dx, ny = dy, nz = 1;
            const l = Math.hypot(nx, ny, nz);
            const k = (y * tam + x) * 4;
            nor.img.data[k] = (nx / l * 0.5 + 0.5) * 255;
            nor.img.data[k + 1] = (ny / l * 0.5 + 0.5) * 255;
            nor.img.data[k + 2] = (nz / l * 0.5 + 0.5) * 255;
            nor.img.data[k + 3] = 255;
        }
    }

    [col, rug, nor].forEach((o) => o.ctx.putImageData(o.img, 0, 0));

    const aniso = renderizador.capabilities.getMaxAnisotropy();
    const tex = (canvas, srgb) => {
        const t = new THREE.CanvasTexture(canvas);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = aniso;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    };
    return { color: tex(col.c, true), rugosidad: tex(rug.c, false), normal: tex(nor.c, false) };
}

function repetir(mapas, x, y) {
    [mapas.color, mapas.rugosidad, mapas.normal].forEach((t) => t.repeat.set(x, y));
    return mapas;
}

function crearMateriales() {
    texturaCielo.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderizador);
    escena.environment = pmrem.fromEquirectangular(texturaCielo).texture;
    escena.environmentIntensity = 0.9;
    pmrem.dispose();

    const mConcreto = repetir(generarMapas(512, (u, v) => {
        const n1 = fbm(u, v, 4, 4, 5, 1);
        const n2 = fbm(u, v, 48, 48, 3, 7);
        const poro = fbm(u, v, 96, 96, 2, 9) > 0.7 ? 1 : 0;
        const junta = (v * 4) % 1 < 0.012 ? 1 : 0;
        const s = 150 + (n1 - 0.5) * 70 + (n2 - 0.5) * 30 - poro * 45 - junta * 60;
        return { c: [s, s * 0.98, s * 0.94], h: n1 * 0.4 + n2 * 0.5 - poro * 0.5 - junta * 1.5, r: 0.85 + n2 * 0.12 };
    }, 40), 1, 2);

    const mMetal = repetir(generarMapas(512, (u, v) => {
        const f = fbm(u, v, 2, 128, 3, 3);
        const g = fbm(u, v, 6, 6, 3, 4);
        const s = 110 + f * 80 + (g - 0.5) * 40;
        return { c: [s * 0.9, s * 0.95, s * 1.05], h: f * 0.4, r: 0.22 + f * 0.3 };
    }, 30), 2, 2);

    const mTezontle = repetir(generarMapas(512, (u, v) => {
        const n = fbm(u, v, 16, 16, 5, 11);
        const poros = fbm(u, v, 64, 64, 2, 12);
        const hueco = poros < 0.38 ? (0.38 - poros) * 4 : 0;
        let c = mezclar([70, 15, 12], [175, 55, 40], n * 1.6 - 0.3);
        c = mezclar(c, [25, 5, 5], hueco);
        return { c, h: n * 0.7 - Math.min(1, hueco) * 0.6, r: 0.95 };
    }, 40), 12, 12);

    const mPasto = repetir(generarMapas(1024, (u, v) => {
        const n = fbm(u, v, 6, 6, 4, 31);
        const fino = fbm(u, v, 160, 160, 2, 33);
        const seco = fbm(u, v, 3, 3, 3, 35);
        let c = mezclar([28, 78, 24], [100, 160, 48], n * 0.6 + fino * 0.6 - 0.1);
        c = mezclar(c, [135, 135, 60], (seco - 0.6) * 2.5);
        return { c, h: fino, r: 0.9 };
    }, 40), 12, 12);

    const mCorteza = generarMapas(512, (u, v) => {
        const f = fbm(u, v, 10, 2, 4, 5);
        const cresta = Math.min(1, Math.abs(f - 0.5) * 3);
        const g = fbm(u, v, 40, 6, 2, 6);
        const c = mezclar([20, 12, 8], [115, 82, 56], cresta).map((x) => x * (0.85 + g * 0.3));
        return { c, h: cresta, r: 0.95 };
    }, 30);

    const mFollaje = generarMapas(512, (u, v) => {
        const n = fbm(u, v, 20, 20, 4, 13);
        const m = fbm(u, v, 64, 64, 2, 14);
        return { c: mezclar([18, 70, 30], [85, 160, 55], n * 1.3 - 0.2 + (m - 0.5) * 0.3), h: m, r: 0.7 };
    }, 30);

    const mMadera = generarMapas(512, (u, v) => {
        const P = 4;
        const ip = Math.floor(v * P), fp = v * P - ip;
        const tono = 0.8 + hash2(ip, 3, 8) * 0.4;
        const warp = fbm(u, v, 2, 8, 4, 15) * 5;
        const t = v * 10 + warp + ip * 3.7;
        const aro = Math.sin(t * Math.PI * 2) * 0.5 + 0.5;
        const fib = fbm(u, v, 2, 220, 2, 16);
        let c = mezclar([105, 62, 32], [178, 122, 70], aro * 0.6 + fib * 0.5).map((x) => x * tono);
        let h = fib * 0.5 + aro * 0.2;
        if (fp < 0.012 || fp > 0.988) { c = [25, 14, 8]; h = -1; }
        return { c, h, r: 0.55 + fib * 0.25 };
    }, 20);

    const mPiso = repetir(generarMapas(512, (u, v) => {
        const N = 4;
        const cu = u * N, cv = v * N;
        const fu = cu - Math.floor(cu), fv = cv - Math.floor(cv);
        const dist = Math.min(fu, 1 - fu, fv, 1 - fv);
        const vena = Math.abs(fbm(u, v, 3, 3, 5, 21) - 0.5);
        let s = 60 + fbm(u, v, 8, 8, 3, 22) * 30;
        if (vena < 0.015) s += 70 * (1 - vena / 0.015);
        let h = 0, r = 0.12 + vena * 0.3;
        if (dist < 0.012) { s = 30; h = -1; r = 0.9; }
        return { c: [s * 0.85, s * 0.95, s * 1.15], h, r };
    }, 6), 6, 6);

    const mVidrio = generarMapas(512, (u, v) => {
        const banda = v > 0.42 && v < 0.58;
        const n = fbm(u, v, 64, 64, 2, 51);
        return { c: [255, 255, 255], h: banda ? n * 0.2 : 0, r: banda ? 0.45 + n * 0.2 : 0.03 + n * 0.02 };
    }, 10);

    const base = (m) => ({ map: m.color, roughnessMap: m.rugosidad, normalMap: m.normal, roughness: 1 });

    return {
        materialPasto: new THREE.MeshStandardMaterial({ ...base(mPasto), normalScale: new THREE.Vector2(0.6, 0.6) }),
        materialGravaRoja: new THREE.MeshStandardMaterial({ ...base(mTezontle), normalScale: new THREE.Vector2(1.2, 1.2) }),
        materialMetal: new THREE.MeshStandardMaterial({ ...base(mMetal), metalness: 0.9 }),
        materialCorteza: new THREE.MeshStandardMaterial({ ...base(mCorteza), normalScale: new THREE.Vector2(1.3, 1.3) }),
        materialFollaje: new THREE.MeshStandardMaterial({ ...base(mFollaje), normalScale: new THREE.Vector2(0.8, 0.8) }),
        materialConcreto: new THREE.MeshStandardMaterial({ ...base(mConcreto) }),
        materialMadera: new THREE.MeshStandardMaterial({ ...base(mMadera), normalScale: new THREE.Vector2(0.7, 0.7) }),
        materialExteriorDomo: new THREE.MeshPhysicalMaterial({
            color: 0x6b7c92,
            vertexColors: true,
            metalness: 0.95,
            roughness: 0.05,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            flatShading: true,
            envMap: escena.environment,
            envMapIntensity: 1.8,
            side: THREE.FrontSide
        }),
        materialInteriorDomo: new THREE.MeshPhysicalMaterial({
            color: 0x10264a,
            metalness: 0.2,
            roughness: 0.4,
            clearcoat: 0.5,
            clearcoatRoughness: 0.25,
            envMap: escena.environment,
            envMapIntensity: 0.35,
            side: THREE.BackSide
        }),
        materialMuro: new THREE.MeshPhysicalMaterial({
            color: 0x14305c,
            metalness: 0.35,
            roughness: 0.28,
            clearcoat: 0.7,
            clearcoatRoughness: 0.15,
            envMap: escena.environment,
            envMapIntensity: 0.6
        }),
        materialPisoInterior: new THREE.MeshPhysicalMaterial({
            ...base(mPiso), metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.08
        }),
        materialPuertaVidrio: new THREE.MeshPhysicalMaterial({
            color: 0xdff6ff, metalness: 0, roughness: 1,
            roughnessMap: mVidrio.rugosidad, normalMap: mVidrio.normal,
            normalScale: new THREE.Vector2(0.3, 0.3),
            transmission: 1, thickness: 0.3, ior: 1.5,
            attenuationColor: new THREE.Color(0xbfe9ff), attenuationDistance: 2
        })
    };
}

const {
    materialPasto, materialGravaRoja, materialMetal, materialCorteza, materialFollaje,
    materialConcreto, materialMadera, materialExteriorDomo, materialInteriorDomo, materialMuro,
    materialPisoInterior, materialPuertaVidrio
} = crearMateriales();

escena.add(new THREE.HemisphereLight(0xe0f2fe, 0x3f6212, 1.0));

const luzSolar = new THREE.DirectionalLight(0xfffbeb, 2.5);
luzSolar.position.set(20, 30, 15);
luzSolar.castShadow = true;
luzSolar.shadow.mapSize.set(2048, 2048);
const d = 50;
luzSolar.shadow.camera.left = -d; luzSolar.shadow.camera.right = d; luzSolar.shadow.camera.top = d; luzSolar.shadow.camera.bottom = -d;
luzSolar.shadow.bias = -0.0005;
escena.add(luzSolar);

const luzTunel = new THREE.SpotLight(0x38bdf8, 15, 25, Math.PI / 3, 0.5);
luzTunel.position.set(0, 4.5, 7);
luzTunel.target.position.set(0, 2.5, 14);
escena.add(luzTunel);
escena.add(luzTunel.target);

const luzInteriorDomo = new THREE.PointLight(0xe0f2fe, 5.0, 50);
luzInteriorDomo.position.set(0, 12, -4);
escena.add(luzInteriorDomo);

const RADIO_ESFERA = 19;
const CENTRO_ESFERA = new THREE.Vector3(0, 0, -4);

const geoTerreno = new THREE.PlaneGeometry(70, 70);
const terrenoPasto = new THREE.Mesh(geoTerreno, materialPasto);
terrenoPasto.rotation.x = -Math.PI / 2; terrenoPasto.position.y = -0.02; terrenoPasto.receiveShadow = true;
escena.add(terrenoPasto);

const camaGrava = new THREE.Mesh(new THREE.CircleGeometry(RADIO_ESFERA + 4, 64), materialGravaRoja);
camaGrava.rotation.x = -Math.PI / 2; camaGrava.position.set(CENTRO_ESFERA.x, 0.02, CENTRO_ESFERA.z); camaGrava.receiveShadow = true;
escena.add(camaGrava);

const senderoAcceso = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 20), materialConcreto);
senderoAcceso.position.set(0, 0.03, 18); senderoAcceso.receiveShadow = true;
escena.add(senderoAcceso);

function crearArbol(x, z, escala = 1) {
    const grupoArbol = new THREE.Group();
    grupoArbol.position.set(x, 0, z); grupoArbol.scale.set(escala, escala, escala);
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 3.5, 12), materialCorteza);
    tronco.position.y = 1.75; tronco.castShadow = true; tronco.receiveShadow = true;
    grupoArbol.add(tronco);
    const posicionesCopa = [{ x: 0, y: 4.5, z: 0, r: 1.8 }, { x: -1.2, y: 3.8, z: 0.5, r: 1.4 }, { x: 1.2, y: 4.0, z: -0.4, r: 1.3 }, { x: 0.3, y: 5.2, z: 0.8, r: 1.2 }];
    posicionesCopa.forEach((p) => {
        const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 1), materialFollaje);
        copa.position.set(p.x, p.y, p.z); copa.castShadow = true; copa.receiveShadow = true;
        grupoArbol.add(copa);
    });
    escena.add(grupoArbol);
}

const coordenadasArboles = [
    { x: -26, z: 5, s: 1.3 }, { x: 26, z: 5, s: 1.3 },
    { x: -22, z: -20, s: 1.4 }, { x: 22, z: -20, s: 1.4 },
    { x: -32, z: -12, s: 1.5 }, { x: 32, z: -12, s: 1.5 },
    { x: -12, z: -32, s: 1.4 }, { x: 12, z: -32, s: 1.4 }
];
coordenadasArboles.forEach((a) => crearArbol(a.x, a.z, a.s));

const ANGULO_HUECO = 0.28;

function crearGeometriaDomoGeodesico(radio, detalle) {
    const base = new THREE.IcosahedronGeometry(radio, detalle);
    const pos = base.attributes.position;
    const posiciones = [];
    const colores = [];
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const centro = new THREE.Vector3();

    const recortar = (poli, f) => {
        const salida = [];
        for (let i = 0; i < poli.length; i++) {
            const p = poli[i], q = poli[(i + 1) % poli.length];
            const fp = f(p), fq = f(q);
            if (fp >= 0) salida.push(p);
            if ((fp >= 0) !== (fq >= 0)) salida.push(p.clone().lerp(q, fp / (fp - fq)));
        }
        return salida;
    };
    const HUECO_X = 2.65, HUECO_Y = 4.75;

    for (let i = 0; i < pos.count; i += 3) {
        A.fromBufferAttribute(pos, i);
        B.fromBufferAttribute(pos, i + 1);
        C.fromBufferAttribute(pos, i + 2);
        centro.copy(A).add(B).add(C).divideScalar(3);

        if (Math.max(A.y, B.y, C.y) < 0.01) continue;

        let piezas = [[A.clone(), B.clone(), C.clone()]];
        if (centro.z > radio * 0.6) {
            const tri = piezas[0];
            const izq = recortar(tri, (p) => -HUECO_X - p.x);
            const resto1 = recortar(tri, (p) => p.x + HUECO_X);
            const der = recortar(resto1, (p) => p.x - HUECO_X);
            const resto2 = recortar(resto1, (p) => HUECO_X - p.x);
            const arriba = recortar(resto2, (p) => p.y - HUECO_Y);
            piezas = [izq, der, arriba];
        }

        const tono = 0.55 + Math.random() * 0.45;
        piezas.forEach((poli) => {
            for (let k = 1; k < poli.length - 1; k++) {
                [poli[0], poli[k], poli[k + 1]].forEach((v) => {
                    posiciones.push(v.x, Math.max(0, v.y), v.z);
                    colores.push(tono, tono, tono * 1.05);
                });
            }
        });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
    geo.computeVertexNormals();
    return geo;
}

const geoDomoGeodesico = crearGeometriaDomoGeodesico(RADIO_ESFERA, 6);
const domoExterior = new THREE.Mesh(geoDomoGeodesico, materialExteriorDomo);
domoExterior.position.copy(CENTRO_ESFERA);
domoExterior.castShadow = true;
domoExterior.receiveShadow = true;
escena.add(domoExterior);

const bordesDomo = new THREE.LineSegments(
    new THREE.EdgesGeometry(geoDomoGeodesico, 1),
    new THREE.LineBasicMaterial({ color: 0x0a1020 })
);
bordesDomo.scale.setScalar(1.002);
domoExterior.add(bordesDomo);

const domoInterior = new THREE.Mesh(
    new THREE.SphereGeometry(RADIO_ESFERA - 0.15, 36, 24, ANGULO_HUECO / 2, Math.PI * 2 - ANGULO_HUECO, 0, Math.PI / 2),
    materialInteriorDomo
);
domoInterior.rotation.y = Math.PI / 2;
domoInterior.position.copy(CENTRO_ESFERA);
escena.add(domoInterior);

const LLUVIA_W = 2048, LLUVIA_H = 512, LLUVIA_FUENTE = 16;
const lienzoLluvia = document.createElement('canvas');
lienzoLluvia.width = LLUVIA_W; lienzoLluvia.height = LLUVIA_H;
const ctxLluvia = lienzoLluvia.getContext('2d');
ctxLluvia.fillStyle = '#000';
ctxLluvia.fillRect(0, 0, LLUVIA_W, LLUVIA_H);
ctxLluvia.font = `bold ${LLUVIA_FUENTE}px "Courier New", monospace`;
ctxLluvia.textAlign = 'center';
ctxLluvia.textBaseline = 'top';

const FILAS_LLUVIA = LLUVIA_H / LLUVIA_FUENTE;
const nuevaColumna = (inicio) => ({
    y: inicio ? Math.random() * FILAS_LLUVIA : 0,
    vel: 0.25 + Math.random() * 0.6,
    brillo: 0.35 + Math.random() * 0.65,
    ultima: -1
});
const columnasLluvia = Array.from({ length: Math.floor(LLUVIA_W / LLUVIA_FUENTE) }, () => nuevaColumna(true));

const texturaLluvia = new THREE.CanvasTexture(lienzoLluvia);
texturaLluvia.colorSpace = THREE.SRGBColorSpace;
texturaLluvia.generateMipmaps = false;
texturaLluvia.minFilter = THREE.LinearFilter;

function pasoLluvia() {
    ctxLluvia.fillStyle = 'rgba(0,0,0,0.09)';
    ctxLluvia.fillRect(0, 0, LLUVIA_W, LLUVIA_H);
    columnasLluvia.forEach((c, i) => {
        const fila = Math.floor(c.y);
        if (fila !== c.ultima && fila < FILAS_LLUVIA) {
            const g = Math.floor(255 * c.brillo);
            ctxLluvia.fillStyle = `rgb(${g},${g},${g})`;
            ctxLluvia.fillText(String(Math.floor(Math.random() * 10)), i * LLUVIA_FUENTE + LLUVIA_FUENTE / 2, fila * LLUVIA_FUENTE);
            c.ultima = fila;
        }
        c.y += c.vel;
        if (c.y > FILAS_LLUVIA && Math.random() > 0.97) Object.assign(c, nuevaColumna(false));
    });
}
for (let i = 0; i < 150; i++) pasoLluvia();

let ultimoPasoLluvia = 0;
function actualizarLluvia(tiempo) {
    if (tiempo - ultimoPasoLluvia < 1 / 30) return;
    ultimoPasoLluvia = tiempo;
    pasoLluvia();
    texturaLluvia.needsUpdate = true;
}

materialInteriorDomo.color.set(0x050b18);
materialInteriorDomo.emissive.set(0xffffff);
materialInteriorDomo.emissiveMap = texturaLluvia;
materialInteriorDomo.emissiveIntensity = 0.85;
texturaLluvia.needsUpdate = true;

const pisoInterior = new THREE.Mesh(new THREE.CircleGeometry(RADIO_ESFERA - 0.15, 64), materialPisoInterior);
pisoInterior.rotation.x = -Math.PI / 2;
pisoInterior.position.set(CENTRO_ESFERA.x, 0.04, CENTRO_ESFERA.z);
pisoInterior.receiveShadow = true;
escena.add(pisoInterior);

function crearSeparador(angulo, distanciaDelCentro, largoMuro) {
    const muro = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.0, largoMuro), materialMuro);
    const x = CENTRO_ESFERA.x + Math.sin(angulo) * distanciaDelCentro;
    const z = CENTRO_ESFERA.z + Math.cos(angulo) * distanciaDelCentro;
    muro.position.set(x, 2.0, z);
    muro.rotation.y = angulo;
    muro.castShadow = true;
    muro.receiveShadow = true;
    escena.add(muro);
}
crearSeparador(Math.PI - 0.7, 11.5, 12);
crearSeparador(Math.PI + 0.7, 11.5, 12);

const POSICION_ENTRADA = new THREE.Vector3(0, 0, 14.8);

const arcoSuperior = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.7, 2.8), materialMetal);
arcoSuperior.position.set(0, 4.75, 14.6); arcoSuperior.castShadow = true;
escena.add(arcoSuperior);

const pilarIzq = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.1, 2.8), materialMetal);
pilarIzq.position.set(-2.65, 2.55, 14.6); pilarIzq.castShadow = true;
escena.add(pilarIzq);

const pilarDer = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.1, 2.8), materialMetal);
pilarDer.position.set(2.65, 2.55, 14.6); pilarDer.castShadow = true;
escena.add(pilarDer);

const hojaPuertaIzq = new THREE.Mesh(new THREE.BoxGeometry(2.35, 4.4, 0.18), materialPuertaVidrio);
hojaPuertaIzq.position.set(-1.18, 2.2, 14.8);
escena.add(hojaPuertaIzq);

const hojaPuertaDer = new THREE.Mesh(new THREE.BoxGeometry(2.35, 4.4, 0.18), materialPuertaVidrio);
hojaPuertaDer.position.set(1.18, 2.2, 14.8);
escena.add(hojaPuertaDer);

const luzSensorPuerta = new THREE.PointLight(0xef4444, 3, 8);
luzSensorPuerta.position.set(0, 4.3, 15.6);
escena.add(luzSensorPuerta);

function construirMamparaBienvenida() {
    const grupoMampara = new THREE.Group();
    grupoMampara.position.set(-6.5, 0, 20);
    grupoMampara.rotation.y = 0.3;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 0.8), materialMadera);
    base.position.y = 0.15; base.castShadow = true;
    grupoMampara.add(base);
    const posteIzq = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 16), materialMetal);
    posteIzq.position.set(-1.55, 1.6, 0); grupoMampara.add(posteIzq);
    const posteDer = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 16), materialMetal);
    posteDer.position.set(1.55, 1.6, 0); grupoMampara.add(posteDer);

    const lienzoFicha = document.createElement('canvas');
    lienzoFicha.width = 1024;
    lienzoFicha.height = 768;
    const pincel = lienzoFicha.getContext('2d');
    const texturaFicha = new THREE.CanvasTexture(lienzoFicha);
    texturaFicha.colorSpace = THREE.SRGBColorSpace;

    let logoInstListo = null;
    let logoCarrListo = null;

    function dibujarFicha() {
        pincel.fillStyle = '#0b1324'; pincel.fillRect(0, 0, 1024, 768);
        pincel.strokeStyle = '#38bdf8'; pincel.lineWidth = 10; pincel.strokeRect(20, 20, 984, 728);
        if (logoInstListo) pincel.drawImage(logoInstListo, 50, 45, 130, 130);
        if (logoCarrListo) pincel.drawImage(logoCarrListo, 844, 45, 130, 130);
        pincel.fillStyle = '#38bdf8'; pincel.font = 'bold 28px Arial'; pincel.textAlign = 'center'; pincel.fillText(FICHA_TECNICA.institucion, 512, 95);
        pincel.fillStyle = '#f1f5f9'; pincel.font = '24px Arial'; pincel.fillText(FICHA_TECNICA.carrera, 512, 140);
        pincel.fillStyle = '#10b981'; pincel.font = 'bold 28px Arial'; pincel.fillText("CENTRO DE DATOS Y CIBERSEGURIDAD", 512, 235);
        pincel.textAlign = 'left'; pincel.font = '26px Arial';
        const datos = [`Alumno: ${FICHA_TECNICA.alumno}`, `Asignatura: ${FICHA_TECNICA.asignatura}`, `Semestre: ${FICHA_TECNICA.semestre} - ${FICHA_TECNICA.grupo}`, `Docente: ${FICHA_TECNICA.docente}`];
        datos.forEach((linea, idx) => { pincel.fillStyle = '#e2e8f0'; pincel.fillText(linea, 90, 330 + idx * 65); });
        texturaFicha.needsUpdate = true;
    }

    dibujarFicha();

    const img1 = new Image();
    img1.src = FICHA_TECNICA.rutaLogoInstitucion;
    img1.onload = () => { logoInstListo = img1; dibujarFicha(); };

    const img2 = new Image();
    img2.src = FICHA_TECNICA.rutaLogoCarrera;
    img2.onload = () => { logoCarrListo = img2; dibujarFicha(); };

    const tablero = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.2, 0.12), new THREE.MeshStandardMaterial({ map: texturaFicha, roughness: 0.25 }));
    tablero.position.set(0, 1.9, 0); tablero.castShadow = true;
    grupoMampara.add(tablero);
    escena.add(grupoMampara);
}
construirMamparaBienvenida();

const listaInteractivos = [];
const listaAnimados = [];
const animadoresInternos = [];

function construirEspacioEstatuaCarrera() {
    const grupoEstatua = new THREE.Group();
    grupoEstatua.position.set(0, 0, -2.5);

    const baseInferior = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.35, 32), materialMetal);
    baseInferior.position.y = 0.175; baseInferior.receiveShadow = true;
    grupoEstatua.add(baseInferior);

    const baseSuperior = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.75, 32), materialMetal);
    baseSuperior.position.y = 0.725; baseSuperior.castShadow = true; baseSuperior.receiveShadow = true;
    grupoEstatua.add(baseSuperior);

    const focoEstatua = new THREE.SpotLight(0x38bdf8, 15, 18, Math.PI / 5, 0.4);
    focoEstatua.position.set(0, 12.5, -2.5); focoEstatua.target = baseSuperior;
    escena.add(focoEstatua);

    const contenedorEstatua = new THREE.Group();
    contenedorEstatua.position.y = 2.45;
    grupoEstatua.add(contenedorEstatua);

    const areaClic = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.0, 16), new THREE.MeshBasicMaterial({ visible: false }));
    areaClic.position.y = 2.0;
    areaClic.userData = {
        titulo: `Emblema: ${FICHA_TECNICA.carrera}`,
        descripcion: "Escudo oficial de Ingeniería en Sistemas Computacionales.",
        grupoVisual: contenedorEstatua
    };
    grupoEstatua.add(areaClic);
    listaInteractivos.push(areaClic);

    const cargadorTexturas = new THREE.TextureLoader();
    const texturaEscudo = cargadorTexturas.load(FICHA_TECNICA.rutaLogoCarrera);
    texturaEscudo.colorSpace = THREE.SRGBColorSpace;

    const materialCaraEscudo = new THREE.MeshStandardMaterial({
        map: texturaEscudo,
        roughness: 0.25,
        metalness: 0.1
    });
    const materialBordeMetal = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.2,
        metalness: 0.85
    });

    const bordeMedallon = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 48, 1, true), materialBordeMetal);
    bordeMedallon.rotation.x = Math.PI / 2;
    bordeMedallon.castShadow = true;
    contenedorEstatua.add(bordeMedallon);

    const caraFrontal = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), materialCaraEscudo);
    caraFrontal.position.z = 0.081;
    contenedorEstatua.add(caraFrontal);

    const caraTrasera = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), materialCaraEscudo);
    caraTrasera.rotation.y = Math.PI;
    caraTrasera.position.z = -0.081;
    contenedorEstatua.add(caraTrasera);

    const aroMarco = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.06, 16, 48), materialMetal);
    aroMarco.castShadow = true;
    contenedorEstatua.add(aroMarco);

    listaAnimados.push({ objeto: contenedorEstatua, tipo: 'estatua', alturaBase: 2.45 });
    escena.add(grupoEstatua);
}
construirEspacioEstatuaCarrera();

function matBrillo(color, intensidad = 1, extra = {}) {
    return new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: intensidad,
        roughness: 0.3, metalness: 0.2, ...extra
    });
}

const lineaEntre = (a, b, mat) =>
    new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), mat);

function construirModeloRed(color) {
    const g = new THREE.Group();
    const matCasco = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
    const matLinea = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.6 });

    const esfera = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.85, 1),
        new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.1 })
    );
    g.add(esfera);

    const router = new THREE.Group();
    router.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 6), matCasco));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.012, 8, 6), matBrillo(color, 1.5));
    aro.rotation.x = Math.PI / 2;
    router.add(aro);

    const puntas = [];
    for (const s of [-1, 0, 1]) {
        const antena = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), matCasco);
        antena.position.set(s * 0.1, 0.18, 0);
        antena.rotation.z = -s * 0.25;
        router.add(antena);
        const punta = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), matBrillo(color, 1.5));
        punta.position.set(s * 0.127, 0.287, 0);
        router.add(punta);
        puntas.push(punta);
    }
    g.add(router);

    const ondas = [];
    for (let i = 0; i < 3; i++) {
        const onda = new THREE.Mesh(
            new THREE.TorusGeometry(0.3, 0.006, 8, 48),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 })
        );
        onda.rotation.x = Math.PI / 2;
        onda.position.y = 0.3;
        g.add(onda);
        ondas.push(onda);
    }

    const N = 6, R = 0.6;
    const posiciones = [];
    for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const y = i % 2 ? 0.28 : -0.22;
        const pos = new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R);
        posiciones.push(pos);

        const nodo = new THREE.Group();
        nodo.position.copy(pos);
        if (i % 2 === 0) {
            nodo.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.14), matCasco));
            for (let k = 0; k < 4; k++) {
                const puerto = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.01), matBrillo(0x22c55e, 1.2));
                puerto.position.set(-0.075 + k * 0.05, 0, 0.071);
                nodo.add(puerto);
            }
        } else {
            const mon = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.02), matCasco);
            mon.position.y = 0.06;
            nodo.add(mon);
            const pant = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.1), matBrillo(color, 0.9));
            pant.position.set(0, 0.06, 0.011);
            nodo.add(pant);
            const pie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.06), matCasco);
            pie.position.y = -0.03;
            nodo.add(pie);
        }
        nodo.lookAt(pos.x * 2, y, pos.z * 2);
        g.add(nodo);
    }

    const paquetes = [];
    const crearEnlace = (a, b, vel, off, inv, grande) => {
        g.add(lineaEntre(a, b, matLinea));
        const p = new THREE.Mesh(
            new THREE.SphereGeometry(grande ? 0.04 : 0.028, 10, 8),
            matBrillo(grande ? 0xffffff : color, 2)
        );
        g.add(p);
        paquetes.push({ mesh: p, a, b, vel, off, inv });
    };
    const centro = new THREE.Vector3(0, 0, 0);
    posiciones.forEach((p, i) => {
        crearEnlace(centro, p, 0.35 + (i % 3) * 0.1, i * 0.17, i % 2 === 1, true);
        crearEnlace(p, posiciones[(i + 1) % N], 0.3, i * 0.23, false, false);
    });

    g.scale.setScalar(0.85);
    g.userData.animar = (t) => {
        paquetes.forEach((p) => {
            let f = (t * p.vel + p.off) % 1;
            if (p.inv) f = 1 - f;
            p.mesh.position.lerpVectors(p.a, p.b, f);
        });
        ondas.forEach((o, i) => {
            const f = (t * 0.5 + i / 3) % 1;
            o.scale.setScalar(0.5 + f * 1.8);
            o.material.opacity = (1 - f) * 0.6;
        });
        puntas.forEach((m, i) => { m.material.emissiveIntensity = 1 + Math.sin(t * 5 + i) * 0.8; });
        esfera.rotation.y = t * 0.2;
    };
    return g;
}

function construirModeloNube(color) {
    const g = new THREE.Group();
    const matCasco = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });

    const nube = new THREE.Group();
    nube.position.y = 0.5;
    const matNube = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9, roughness: 0.45, emissive: 0x7dd3fc, emissiveIntensity: 0.3
    });
    [[0, 0, 0, 0.26], [-0.3, -0.06, 0, 0.19], [0.3, -0.05, 0, 0.2], [0.1, 0.15, 0.02, 0.2],
     [-0.14, 0.1, -0.05, 0.17], [0, -0.06, 0.12, 0.19], [0, -0.06, -0.12, 0.18]].forEach(([x, y, z, r]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), matNube);
        s.position.set(x, y, z);
        s.castShadow = true;
        nube.add(s);
    });
    g.add(nube);

    const rack = new THREE.Group();
    rack.position.y = -0.55;
    const leds = [];
    const matPanel = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
        const y = i * 0.19;
        const srv = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.36), matCasco);
        srv.position.y = y;
        srv.castShadow = true;
        rack.add(srv);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.005), matPanel);
        panel.position.set(0, y, 0.182);
        rack.add(panel);
        const ranura = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.006), matCasco);
        ranura.position.set(0.15, y, 0.186);
        rack.add(ranura);
        for (let k = 0; k < 4; k++) {
            const led = new THREE.Mesh(
                new THREE.BoxGeometry(0.03, 0.03, 0.01),
                matBrillo(k % 2 ? 0x22c55e : color, 1)
            );
            led.position.set(-0.23 + k * 0.045, y, 0.19);
            rack.add(led);
            leds.push({ mesh: led, fase: Math.random() * 6 });
        }
    }
    for (const lado of [-1, 1]) {
        const lateral = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.62, 0.38), matCasco);
        lateral.position.set(lado * 0.33, 0.19, 0);
        rack.add(lateral);
    }
    g.add(rack);

    const matHaz = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25 });
    const paquetes = [];
    [-0.2, 0, 0.2].forEach((x, b) => {
        const haz = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), matHaz);
        haz.position.set(x, 0.09, 0.05);
        g.add(haz);
        for (let j = 0; j < 3; j++) {
            const sube = (b + j) % 2 === 0;
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), matBrillo(sube ? color : 0x22c55e, 1.8));
            g.add(p);
            paquetes.push({ mesh: p, x, sube, off: j / 3 + b * 0.11 });
        }
    });

    const orbita = new THREE.Group();
    orbita.position.y = 0.5;
    const anilloOrbita = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.004, 6, 64),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3 })
    );
    anilloOrbita.rotation.x = Math.PI / 2;
    orbita.add(anilloOrbita);
    const contenedores = [];
    [0x2496ed, 0xf59e0b, 0xa855f7, 0x22c55e].forEach((c, i) => {
        const cont = new THREE.Group();
        cont.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.08), matBrillo(c, 0.5)));
        const franja = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.02, 0.085), matCasco);
        franja.position.y = 0.01;
        cont.add(franja);
        const a = (i / 4) * Math.PI * 2;
        cont.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
        cont.rotation.y = -a;
        orbita.add(cont);
        contenedores.push({ cont, fase: i });
    });
    g.add(orbita);

    g.scale.setScalar(0.85);
    g.userData.animar = (t) => {
        leds.forEach((l) => {
            l.mesh.material.emissiveIntensity = Math.sin(t * 6 + l.fase) > 0.2 ? 1.8 : 0.15;
        });
        paquetes.forEach((p) => {
            const f = (t * 0.45 + p.off) % 1;
            const y = p.sube ? THREE.MathUtils.lerp(-0.08, 0.27, f) : THREE.MathUtils.lerp(0.27, -0.08, f);
            p.mesh.position.set(p.x, y, 0.05);
            p.mesh.scale.setScalar(Math.max(0.05, Math.sin(f * Math.PI)));
            p.mesh.rotation.y = t * 3;
        });
        orbita.rotation.y = t * 0.7;
        contenedores.forEach((c) => { c.cont.position.y = Math.sin(t * 2 + c.fase) * 0.05; });
        nube.scale.setScalar(1 + Math.sin(t * 1.5) * 0.025);
    };
    return g;
}

function construirModeloSeguridad(color) {
    const g = new THREE.Group();
    const matMetal = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.25 });

    const forma = new THREE.Shape();
    forma.moveTo(0, 0.55);
    forma.lineTo(0.4, 0.4);
    forma.lineTo(0.4, 0.0);
    forma.quadraticCurveTo(0.4, -0.35, 0, -0.6);
    forma.quadraticCurveTo(-0.4, -0.35, -0.4, 0);
    forma.lineTo(-0.4, 0.4);
    forma.closePath();
    const geoEscudo = new THREE.ExtrudeGeometry(forma, {
        depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03,
        bevelSegments: 3, curveSegments: 16
    });
    geoEscudo.center();
    const matEscudo = new THREE.MeshStandardMaterial({
        color: 0x0f3b57, metalness: 0.8, roughness: 0.25, emissive: color, emissiveIntensity: 0.25
    });
    const escudo = new THREE.Mesh(geoEscudo, matEscudo);
    escudo.scale.setScalar(0.9);
    escudo.castShadow = true;
    g.add(escudo);

    const crearCandado = () => {
        const c = new THREE.Group();
        const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.05), matBrillo(0x10b981, 0.6, { metalness: 0.5 }));
        cuerpo.position.y = -0.03;
        c.add(cuerpo);
        const arco = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 10, 20, Math.PI), matMetal);
        arco.position.y = 0.055;
        c.add(arco);
        const ojo = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), new THREE.MeshBasicMaterial({ color: 0x020617 }));
        ojo.position.set(0, -0.025, 0.026);
        c.add(ojo);
        const ranura = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.045, 0.001), new THREE.MeshBasicMaterial({ color: 0x020617 }));
        ranura.position.set(0, -0.06, 0.026);
        c.add(ranura);
        return c;
    };
    const candadoFrente = crearCandado();
    candadoFrente.position.z = 0.1;
    g.add(candadoFrente);
    const candadoAtras = crearCandado();
    candadoAtras.position.z = -0.1;
    candadoAtras.rotation.y = Math.PI;
    g.add(candadoAtras);

    const crearAnillo = (radio, segmentos, col, grosor = 0.014) => {
        const a = new THREE.Group();
        const arco = (Math.PI * 2 / segmentos) * 0.72;
        for (let k = 0; k < segmentos; k++) {
            const seg = new THREE.Mesh(new THREE.TorusGeometry(radio, grosor, 8, 32, arco), matBrillo(col, 1.2));
            seg.rotation.z = (k * Math.PI * 2) / segmentos;
            a.add(seg);
        }
        return a;
    };
    const anillo1 = crearAnillo(0.62, 4, color);
    const anillo2 = crearAnillo(0.74, 6, 0xffffff, 0.01);
    const envoltura3 = new THREE.Group();
    envoltura3.rotation.x = 1.1;
    const anillo3 = crearAnillo(0.86, 3, color);
    envoltura3.add(anillo3);
    g.add(anillo1, anillo2, envoltura3);

    const amenazas = [];
    for (let i = 0; i < 8; i++) {
        const th = Math.random() * Math.PI * 2;
        const dir = new THREE.Vector3(Math.cos(th), (Math.random() - 0.5) * 1.2, Math.sin(th)).normalize();
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), matBrillo(0xef4444, 1.6));
        g.add(m);
        amenazas.push({ mesh: m, dir, off: i / 8 + Math.random() * 0.05 });
    }

    g.scale.setScalar(0.7);
    let impactoSuave = 0;
    g.userData.animar = (t) => {
        anillo1.rotation.z = t * 0.8;
        anillo2.rotation.z = -t * 0.6;
        anillo3.rotation.z = t * 1.1;

        let impacto = 0;
        amenazas.forEach((a) => {
            const f = (t * 0.3 + a.off) % 1;
            let r, s = 1;
            if (f < 0.85) {
                r = 1.25 - f * 0.35;
            } else {
                r = 0.95;
                s = 1 - (f - 0.85) / 0.15;
                impacto = Math.max(impacto, s);
            }
            a.mesh.position.copy(a.dir).multiplyScalar(r);
            a.mesh.scale.setScalar(Math.max(0.001, s));
            a.mesh.rotation.x = t * 3;
            a.mesh.rotation.y = t * 2;
        });
        impactoSuave = THREE.MathUtils.lerp(impactoSuave, impacto, 0.2);
        matEscudo.emissiveIntensity = 0.25 + impactoSuave * 0.7;
    };
    return g;
}

function construirModeloProcedural(tipo, color) {
    if (tipo === 'web') return construirModeloRed(color);
    if (tipo === 'movil') return construirModeloNube(color);
    return construirModeloSeguridad(color);
}

const ESCALA_MODELO = 1.6;

function crearPantallaInteractiva({ posX, posZ, rotY, tituloPantalla, subtitulo, tecnologias, tituloFicha, descripcionFicha, colorFoco, tipoAnimacion }) {
    const grupoEstacion = new THREE.Group();
    grupoEstacion.position.set(posX, 0, posZ); grupoEstacion.rotation.y = rotY;
    const consola = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 1.1), materialMetal);
    consola.position.y = 0.475; consola.castShadow = true; consola.receiveShadow = true;
    grupoEstacion.add(consola);

    const lienzoUI = document.createElement('canvas'); lienzoUI.width = 800; lienzoUI.height = 500;
    const ctx = lienzoUI.getContext('2d');
    ctx.fillStyle = '#090f1d'; ctx.fillRect(0, 0, 800, 500);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 780, 480);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(14, 14, 772, 46);
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(38, 37, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(64, 37, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(90, 37, 8, 0, Math.PI * 2); ctx.fill();

    ctx.textAlign = 'center';
    ctx.shadowColor = '#00ff66'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#39ff88'; ctx.font = 'bold 34px Arial'; ctx.fillText(tituloPantalla, 400, 125);
    ctx.fillStyle = '#22c55e'; ctx.font = '22px Arial'; ctx.fillText(subtitulo, 400, 170);
    ctx.fillStyle = '#4ade80'; ctx.font = 'bold 24px Arial'; ctx.fillText(tecnologias, 400, 260);
    ctx.fillStyle = '#22c55e'; ctx.font = '20px Arial'; ctx.fillText("[ Haz clic para abrir ficha técnica ]", 400, 420);
    ctx.shadowBlur = 0;

    const texturaPantalla = new THREE.CanvasTexture(lienzoUI);
    texturaPantalla.colorSpace = THREE.SRGBColorSpace;
    const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.65, 0.12),
        new THREE.MeshStandardMaterial({ map: texturaPantalla, emissiveMap: texturaPantalla, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.2 })
    );
    monitor.position.set(-0.7, 2.0, -0.15); monitor.castShadow = true;
    grupoEstacion.add(monitor);

    const contenedorModelo = new THREE.Group();
    contenedorModelo.position.set(1.8, 2.6, 0.1); grupoEstacion.add(contenedorModelo);
    const modelo = construirModeloProcedural(tipoAnimacion, colorFoco);
    modelo.scale.multiplyScalar(ESCALA_MODELO);
    contenedorModelo.add(modelo);
    animadoresInternos.push(modelo.userData.animar);

    listaAnimados.push({ objeto: contenedorModelo, tipo: tipoAnimacion, alturaBase: 2.6 });
    const luzFocal = new THREE.SpotLight(colorFoco, 12, 16, Math.PI / 5, 0.45);
    luzFocal.position.set(posX, 5.5, posZ + 2); luzFocal.target = consola;
    escena.add(luzFocal);

    const areaClic = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.8, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
    areaClic.position.set(0.4, 1.9, 0);
    areaClic.userData = { titulo: tituloFicha, descripcion: descripcionFicha, grupoVisual: contenedorModelo };
    grupoEstacion.add(areaClic); listaInteractivos.push(areaClic);
    escena.add(grupoEstacion);
}

crearPantallaInteractiva({ posX: -12.5, posZ: -2.0, rotY: Math.PI / 2.6, tituloPantalla: "INFRAESTRUCTURA DE RED", subtitulo: "Routers, Switches & Protocolos", tecnologias: "TCP/IP | DNS | Routing & Switching", tituloFicha: "Estación 1: Infraestructura de Red", descripcionFicha: "Así viajan los datos: routers, switches y protocolos que conectan a los usuarios con los servidores.", colorFoco: 0x38bdf8, tipoAnimacion: "web" });
crearPantallaInteractiva({ posX: 0, posZ: -16.5, rotY: 0, tituloPantalla: "LA NUBE", subtitulo: "Cloud Computing & Virtualización", tecnologias: "AWS | Azure | Docker | Bases de Datos", tituloFicha: "Estación 2: La Nube", descripcionFicha: "Servidores virtuales, contenedores y almacenamiento distribuido que alojan aplicaciones y datos.", colorFoco: 0x10b981, tipoAnimacion: "movil" });
crearPantallaInteractiva({ posX: 12.5, posZ: -2.0, rotY: -Math.PI / 2.6, tituloPantalla: "CIBERSEGURIDAD", subtitulo: "Protección de Datos", tecnologias: "Cifrado | Firewall | Hacking Ético", tituloFicha: "Estación 3: Ciberseguridad", descripcionFicha: "Cómo se protege la información: cifrado, control de acceso y detección de amenazas.", colorFoco: 0xf59e0b, tipoAnimacion: "juego" });

const MENSAJES_LEOPOLDO = [
    "¡Bienvenido al Centro de Datos y Ciberseguridad!",
    "¡Soy Leopoldo! Aquí verás cómo funcionan la red, la nube y la protección de datos."
];
const DISTANCIA_SALUDO = 10;
const SONIDO_TEXTO = true;

const GLOBO_W = 224, GLOBO_H = 80, GLOBO_CUERPO = 68;
const GLOBO_COLA_X = 104;
const GLOBO_ANCHO_MUNDO = 3.8;
const GLOBO_ANCLA_X = (GLOBO_COLA_X + 2) / GLOBO_W;

const lienzoGlobo = document.createElement('canvas');
lienzoGlobo.width = GLOBO_W; lienzoGlobo.height = GLOBO_H;
const ctxGlobo = lienzoGlobo.getContext('2d');

const lienzoTexto = document.createElement('canvas');
lienzoTexto.width = GLOBO_W; lienzoTexto.height = GLOBO_H;
const ctxTexto = lienzoTexto.getContext('2d', { willReadFrequently: true });

const texturaGlobo = new THREE.CanvasTexture(lienzoGlobo);
texturaGlobo.colorSpace = THREE.SRGBColorSpace;
texturaGlobo.magFilter = THREE.NearestFilter;
texturaGlobo.minFilter = THREE.NearestFilter;
texturaGlobo.generateMipmaps = false;

let fuentePixelLista = false;
(function cargarFuentePixel() {
    const enlace = document.createElement('link');
    enlace.rel = 'stylesheet';
    enlace.href = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap';
    enlace.onload = () => {
        if (document.fonts && document.fonts.load) {
            document.fonts.load('8px "Press Start 2P"').then((f) => { if (f.length) fuentePixelLista = true; }).catch(() => {});
        }
    };
    document.head.appendChild(enlace);
})();
const fuenteGlobo = () => (fuentePixelLista ? '8px "Press Start 2P"' : 'bold 10px "Courier New", monospace');

function envolverTexto(texto, anchoMax) {
    ctxTexto.font = fuenteGlobo();
    const lineas = [];
    let actual = '';
    for (const palabra of texto.split(' ')) {
        const prueba = actual ? actual + ' ' + palabra : palabra;
        if (!actual || ctxTexto.measureText(prueba).width <= anchoMax) actual = prueba;
        else { lineas.push(actual); actual = palabra; }
    }
    lineas.push(actual);
    return lineas;
}

function dibujarGloboRetro(texto, nChars, mostrarFlecha) {
    const g = ctxGlobo, W = GLOBO_W, C = GLOBO_CUERPO;
    g.clearRect(0, 0, W, GLOBO_H);
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

    const cuerpo = (c, k) => {
        R(4 + k, k, W - 8 - 2 * k, C - 2 * k, c);
        R(2 + k, 1 + k, W - 4 - 2 * k, C - 2 - 2 * k, c);
        R(1 + k, 2 + k, W - 2 - 2 * k, C - 4 - 2 * k, c);
        R(k, 4 + k, W - 2 * k, C - 8 - 2 * k, c);
    };
    cuerpo('#000', 0);
    cuerpo('#fff', 2);

    const tx = GLOBO_COLA_X;
    for (let i = 0; i < 12; i++) R(tx, C + i, Math.max(1, 12 - i), 1, '#000');
    for (let i = 0; i < 8; i++) R(tx + 2, C - 2 + i, Math.max(0, 8 - i), 1, '#fff');

    ctxTexto.clearRect(0, 0, W, GLOBO_H);
    ctxTexto.font = fuenteGlobo();
    ctxTexto.textBaseline = 'top';
    ctxTexto.fillStyle = '#000';
    const lineas = envolverTexto(texto, W - 20 - 18);
    let restante = nChars;
    lineas.forEach((linea, i) => {
        if (restante > 0) ctxTexto.fillText(linea.slice(0, restante), 10, 11 + i * 13);
        restante -= linea.length + 1;
    });
    const img = ctxTexto.getImageData(0, 0, W, GLOBO_H);
    for (let k = 3; k < img.data.length; k += 4) img.data[k] = img.data[k] > 110 ? 255 : 0;
    ctxTexto.putImageData(img, 0, 0);
    g.drawImage(lienzoTexto, 0, 0);

    if (mostrarFlecha) {
        const fx = W - 22, fy = 54;
        R(fx, fy, 9, 1, '#000'); R(fx + 1, fy + 1, 7, 1, '#000'); R(fx + 2, fy + 2, 5, 1, '#000');
        R(fx + 3, fy + 3, 3, 1, '#000'); R(fx + 4, fy + 4, 1, 1, '#000');
    }
    texturaGlobo.needsUpdate = true;
}

let audioCtx = null;
function activarAudio() {
    if (!SONIDO_TEXTO) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch {}
}
window.addEventListener('pointerdown', activarAudio);
window.addEventListener('keydown', activarAudio);

function sonidoTexto() {
    if (!SONIDO_TEXTO || !audioCtx || audioCtx.state !== 'running') return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gan = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = 520 + Math.random() * 120;
    gan.gain.setValueAtTime(0.025, t);
    gan.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(gan).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
}

const saludo = { estado: 'inactivo', indice: 0, chars: 0, temporizador: 0, t: 0, ultimaClave: '' };

function iniciarSaludo() {
    saludo.estado = 'hablando';
    saludo.indice = 0;
    saludo.chars = 0;
    saludo.temporizador = 0.5;
    saludo.ultimaClave = '';
    mascotaPuma.userData.burbuja.visible = true;
}

function actualizarSaludo(tiempo) {
    const S = saludo, u = mascotaPuma.userData;
    const dt = Math.min(tiempo - S.t, 0.1);
    S.t = tiempo;
    const distancia = camara.position.distanceTo(mascotaPuma.position);
    let hablandoAhora = false;

    if (S.estado === 'inactivo') {
        if (distancia < DISTANCIA_SALUDO && !guia.activo) iniciarSaludo();
    } else if (distancia > DISTANCIA_SALUDO + 14) {
        S.estado = 'inactivo';
        u.burbuja.visible = false;
    } else if (S.estado === 'hablando') {
        const msg = MENSAJES_LEOPOLDO[S.indice];
        S.temporizador -= dt;
        while (S.temporizador <= 0 && S.chars < msg.length) {
            const ch = msg[S.chars];
            S.chars++;
            S.temporizador += ',.!?'.includes(ch) ? 0.3 : 0.04;
            if (ch !== ' ' && S.chars % 2 === 0) sonidoTexto();
        }
        hablandoAhora = S.chars < msg.length;
        if (!hablandoAhora) {
            S.estado = 'esperando';
            S.temporizador = S.indice < MENSAJES_LEOPOLDO.length - 1 ? 2.0 : 3.5;
        }
    } else if (S.estado === 'esperando') {
        S.temporizador -= dt;
        if (S.temporizador <= 0) {
            if (S.indice < MENSAJES_LEOPOLDO.length - 1) {
                S.indice++; S.chars = 0; S.estado = 'hablando'; S.temporizador = 0.35;
            } else {
                S.estado = 'fin';
                u.burbuja.visible = false;
            }
        }
    } else if (S.estado === 'fin') {
        if (distancia > DISTANCIA_SALUDO + 6) S.estado = 'inactivo';
    }

    if (u.burbuja.visible) {
        const flecha = S.estado === 'esperando' && S.indice < MENSAJES_LEOPOLDO.length - 1 && Math.floor(tiempo * 2.5) % 2 === 0;
        const clave = `${S.indice}|${S.chars}|${flecha}|${fuentePixelLista}`;
        if (clave !== S.ultimaClave) {
            S.ultimaClave = clave;
            dibujarGloboRetro(MENSAJES_LEOPOLDO[S.indice], S.chars, flecha);
        }
    }

    const objetivo = hablandoAhora ? 1 + Math.abs(Math.sin(tiempo * 22)) * 0.7 : 1;
    u.sonrisa.scale.y = THREE.MathUtils.lerp(u.sonrisa.scale.y, objetivo, 0.35);
}

const UNO = new THREE.Vector3(1, 1, 1);

function crearMascotaPuma() {
    const mascota = new THREE.Group();

    const mPelaje = generarMapas(256, (u, v) => {
        const g = fbm(u, v, 5, 5, 3, 62);
        const f = fbm(u, v, 96, 96, 2, 61);
        return { c: mezclar([160, 110, 62], [196, 146, 88], g * 0.7 + f * 0.5 - 0.1), h: f, r: 0.95 };
    }, 10);
    const matPelaje = new THREE.MeshStandardMaterial({
        map: mPelaje.color, roughnessMap: mPelaje.rugosidad, normalMap: mPelaje.normal,
        normalScale: new THREE.Vector2(0.35, 0.35), roughness: 1
    });

    const lienzoPelo = document.createElement('canvas');
    lienzoPelo.width = lienzoPelo.height = 256;
    const cp = lienzoPelo.getContext('2d');
    cp.fillStyle = '#000'; cp.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
        const gris = 110 + Math.random() * 145;
        cp.fillStyle = `rgb(${gris},${gris},${gris})`;
        cp.beginPath();
        cp.arc(Math.random() * 256, Math.random() * 256, 0.8 + Math.random() * 0.9, 0, Math.PI * 2);
        cp.fill();
    }
    const alfaPelo = new THREE.CanvasTexture(lienzoPelo);
    alfaPelo.wrapS = alfaPelo.wrapT = THREE.RepeatWrapping;
    alfaPelo.repeat.set(3, 3);

    const capasPelo = (malla, color = 0xb6844e, n = 4, largo = 0.022) => {
        for (let i = 0; i < n; i++) {
            const geo = malla.geometry.clone();
            const p = geo.attributes.position, nr = geo.attributes.normal;
            const d = largo * (i + 1) / n;
            for (let j = 0; j < p.count; j++) {
                p.setXYZ(j, p.getX(j) + nr.getX(j) * d, p.getY(j) + nr.getY(j) * d, p.getZ(j) + nr.getZ(j) * d);
            }
            const capa = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
                color, alphaMap: alfaPelo, alphaTest: 0.18 + i * 0.17, roughness: 1
            }));
            malla.add(capa);
        }
        return malla;
    };

    const mat = (color, rug = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rug });
    const matCrema = mat(0xf6ead2, 0.9);
    const matOscuro = mat(0x5b3a29, 0.9);
    const matPolo = mat(0x1b2a86, 0.55);
    const matCuello = mat(0x24359e, 0.55);
    const matNaranja = mat(0xf97316, 0.5);
    const matVerde = mat(0x14b8a6, 0.5);
    const matPantalon = mat(0x0f172a, 0.8);
    const matZapato = mat(0xf1f5f9, 0.5);
    const matBlanco = mat(0xffffff, 0.3);
    const matIris = mat(0xe0a52c, 0.3);
    const matNegro = mat(0x0b0f19, 0.4);
    const matNariz = mat(0x6b2f2a, 0.4);

    const agregar = (padre, geo, material, x = 0, y = 0, z = 0) => {
        const m = new THREE.Mesh(geo, material);
        m.position.set(x, y, z);
        m.castShadow = true;
        padre.add(m);
        return m;
    };

    for (const lado of [-1, 1]) {
        agregar(mascota, new THREE.CylinderGeometry(0.11, 0.10, 0.7, 16), matPantalon, lado * 0.16, 0.45, 0);
        const zapato = agregar(mascota, new THREE.SphereGeometry(0.14, 16, 12), matZapato, lado * 0.16, 0.09, 0.06);
        zapato.scale.set(1, 0.65, 1.5);
    }

    const torso = agregar(mascota, new THREE.CylinderGeometry(0.36, 0.31, 0.72, 28), matPolo, 0, 1.14, 0);
    torso.scale.z = 0.68;

    const logoFuera = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), matBlanco);
    logoFuera.position.set(0.14, 1.35, 0.222);
    mascota.add(logoFuera);
    const logoDentro = new THREE.Mesh(new THREE.CircleGeometry(0.032, 24), matPolo);
    logoDentro.position.set(0.14, 1.35, 0.224);
    mascota.add(logoDentro);

    agregar(mascota, new THREE.CylinderGeometry(0.15, 0.17, 0.1, 20), matPelaje, 0, 1.55, 0);
    const collar = agregar(mascota, new THREE.TorusGeometry(0.17, 0.035, 10, 28), matCuello, 0, 1.5, 0);
    collar.rotation.x = Math.PI / 2;

    const cabeza = new THREE.Group();
    cabeza.position.set(0, 1.9, 0);
    mascota.add(cabeza);

    const craneo = agregar(cabeza, new THREE.SphereGeometry(0.38, 32, 24), matPelaje);
    craneo.scale.set(1.05, 0.95, 0.95);
    capasPelo(craneo);

    const hocico = agregar(cabeza, new THREE.SphereGeometry(0.2, 24, 16), matCrema, 0, -0.1, 0.3);
    hocico.scale.set(1.1, 0.8, 1);
    capasPelo(hocico, 0xf6ead2, 3, 0.014);
    const nariz = agregar(cabeza, new THREE.SphereGeometry(0.055, 16, 12), matNariz, 0, 0.03, 0.43);
    nariz.scale.set(1.3, 0.85, 1);
    const sonrisa = agregar(cabeza, new THREE.TorusGeometry(0.1, 0.012, 8, 24, Math.PI), matNegro, 0, -0.07, 0.49);
    sonrisa.rotation.z = Math.PI;

    for (const lado of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
            const bigote = agregar(cabeza, new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), matCrema,
                lado * 0.3, -0.1 + (i - 1) * 0.04, 0.4);
            bigote.rotation.z = Math.PI / 2 + lado * (i - 1) * 0.12;
        }
    }

    for (const lado of [-1, 1]) {
        const ojo = agregar(cabeza, new THREE.SphereGeometry(0.075, 16, 12), matBlanco, lado * 0.15, 0.1, 0.31);
        ojo.scale.set(1, 0.85, 0.6);
        agregar(cabeza, new THREE.SphereGeometry(0.042, 16, 12), matIris, lado * 0.15, 0.1, 0.34);
        agregar(cabeza, new THREE.SphereGeometry(0.022, 12, 10), matNegro, lado * 0.15, 0.1, 0.372);
        const parpado = agregar(cabeza, new THREE.SphereGeometry(0.08, 16, 12), matPelaje, lado * 0.15, 0.15, 0.325);
        parpado.scale.set(1.05, 0.5, 0.65);
        const ceja = agregar(cabeza, new THREE.BoxGeometry(0.15, 0.035, 0.05), matOscuro, lado * 0.15, 0.2, 0.275);
        ceja.rotation.z = lado * 0.25;
    }

    for (const lado of [-1, 1]) {
        const oreja = agregar(cabeza, new THREE.SphereGeometry(0.11, 16, 12), matPelaje, lado * 0.27, 0.33, -0.02);
        oreja.scale.set(1, 1.05, 0.55);
        capasPelo(oreja, 0xb6844e, 3, 0.012);
        const interior = agregar(cabeza, new THREE.SphereGeometry(0.07, 16, 12), matOscuro, lado * 0.27, 0.33, 0.01);
        interior.scale.set(1, 1, 0.5);
    }

    function crearBrazo(lado) {
        const hombro = new THREE.Group();
        hombro.position.set(lado * 0.42, 1.42, 0);
        mascota.add(hombro);
        agregar(hombro, new THREE.SphereGeometry(0.13, 16, 12), matPolo);

        const brazo = new THREE.Group();
        hombro.add(brazo);
        agregar(brazo, new THREE.CylinderGeometry(0.1, 0.115, 0.28, 16), matPolo, 0, -0.14, 0);
        const franjaVerde = agregar(brazo, new THREE.TorusGeometry(0.108, 0.014, 8, 20), matVerde, 0, -0.08, 0);
        franjaVerde.rotation.x = Math.PI / 2;
        const franjaNaranja = agregar(brazo, new THREE.TorusGeometry(0.114, 0.014, 8, 20), matNaranja, 0, -0.22, 0);
        franjaNaranja.rotation.x = Math.PI / 2;

        const codo = new THREE.Group();
        codo.position.y = -0.28;
        brazo.add(codo);
        const antebrazo = agregar(codo, new THREE.CylinderGeometry(0.075, 0.065, 0.42, 14), matPelaje, 0, -0.21, 0);
        capasPelo(antebrazo, 0xb6844e, 3, 0.014);
        const mano = agregar(codo, new THREE.SphereGeometry(0.09, 16, 12), matPelaje, 0, -0.46, 0);
        mano.scale.set(1, 1.15, 0.7);
        capasPelo(mano, 0xb6844e, 3, 0.012);
        for (let i = -1; i <= 1; i++) {
            const dedo = agregar(codo, new THREE.SphereGeometry(0.03, 8, 8), matPelaje, i * 0.045, -0.55, 0);
            dedo.scale.set(1, 1.3, 0.8);
        }
        return { brazo, codo };
    }
    const derecho = crearBrazo(1);
    const izquierdo = crearBrazo(-1);
    izquierdo.brazo.rotation.z = -0.15;
    izquierdo.codo.rotation.z = -0.25;

    const cola = new THREE.Group();
    cola.position.set(0, 0.95, -0.2);
    mascota.add(cola);
    const curva = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.15, -0.3),
        new THREE.Vector3(0.1, -0.33, -0.6),
        new THREE.Vector3(0.35, -0.33, -0.8),
        new THREE.Vector3(0.55, -0.1, -0.8),
        new THREE.Vector3(0.55, 0.2, -0.65)
    ]);
    const colaMalla = agregar(cola, new THREE.TubeGeometry(curva, 24, 0.065, 10, false), matPelaje);
    capasPelo(colaMalla, 0xb6844e, 3, 0.016);
    agregar(cola, new THREE.SphereGeometry(0.075, 12, 10), matOscuro, 0.55, 0.2, -0.65);

    const burbuja = new THREE.Sprite(new THREE.SpriteMaterial({
        map: texturaGlobo, transparent: true, toneMapped: false, fog: false, depthWrite: false
    }));
    burbuja.scale.set(GLOBO_ANCHO_MUNDO, GLOBO_ANCHO_MUNDO * GLOBO_H / GLOBO_W, 1);
    burbuja.center.set(GLOBO_ANCLA_X, 0);
    burbuja.position.set(0, 2.5, 0);
    burbuja.renderOrder = 10;
    burbuja.visible = false;
    mascota.add(burbuja);

    const areaClic = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.6, 12), new THREE.MeshBasicMaterial({ visible: false }));
    areaClic.position.y = 1.3;
    areaClic.userData = {
        titulo: "Leopoldo, tu guía",
        descripcion: "Soy Leopoldo, la mascota del Centro de Datos y Ciberseguridad. Recorre las tres estaciones para conocer la red, la nube y la protección de datos.",
        grupoVisual: cabeza,
        accion: iniciarSaludo
    };
    mascota.add(areaClic);
    listaInteractivos.push(areaClic);

    mascota.userData = {
        cabeza, torso, cola, burbuja, sonrisa,
        brazoDer: derecho.brazo, codoDer: derecho.codo,
        brazoIzq: izquierdo.brazo, codoIzq: izquierdo.codo
    };

    mascota.scale.setScalar(0.95);
    mascota.position.set(4.2, 0.03, 18);
    mascota.rotation.y = Math.atan2(-4.2, 13);
    escena.add(mascota);
    return mascota;
}

const mascotaPuma = crearMascotaPuma();

function animarMascota(tiempo) {
    const u = mascotaPuma.userData;

    u.brazoDer.rotation.z = 2.45 + Math.sin(tiempo * 2) * 0.05;
    u.codoDer.rotation.z = 0.5 + Math.sin(tiempo * 7) * 0.4;
    u.brazoIzq.rotation.z = -0.15 + Math.sin(tiempo * 1.5) * 0.03;

    u.torso.scale.y = 1 + Math.sin(tiempo * 2) * 0.012;
    u.cabeza.position.y = 1.9 + Math.sin(tiempo * 2 + 0.6) * 0.012;
    u.cola.rotation.y = Math.sin(tiempo * 2.2) * 0.25;
    u.cabeza.scale.lerp(UNO, 0.08);

    const ang = Math.atan2(camara.position.x - mascotaPuma.position.x, camara.position.z - mascotaPuma.position.z);
    const diff = Math.atan2(Math.sin(ang - mascotaPuma.rotation.y), Math.cos(ang - mascotaPuma.rotation.y));
    u.cabeza.rotation.y = THREE.MathUtils.lerp(u.cabeza.rotation.y, THREE.MathUtils.clamp(diff, -0.9, 0.9), 0.06);
    mascotaPuma.rotation.y += diff * 0.02;

    actualizarSaludo(tiempo);
}

const elementoVideo = document.createElement('video');
elementoVideo.src = './videos/video_short.mp4';
elementoVideo.crossOrigin = 'anonymous';
elementoVideo.loop = true;
elementoVideo.playsInline = true;
elementoVideo.preload = 'auto';
elementoVideo.muted = false;
elementoVideo.volume = 0.6;

const texturaVideo = new THREE.VideoTexture(elementoVideo);
texturaVideo.colorSpace = THREE.SRGBColorSpace;
texturaVideo.minFilter = THREE.LinearFilter;
texturaVideo.magFilter = THREE.LinearFilter;

function crearPantallaVideoVertical(posX, posY, posZ, rotY, escala = 1) {
    const grupoTV = new THREE.Group();
    grupoTV.position.set(posX, posY, posZ);
    grupoTV.rotation.y = rotY;
    grupoTV.scale.setScalar(escala);

    const marco = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 3.4, 0.15),
        materialMetal
    );
    marco.castShadow = true;
    grupoTV.add(marco);

    const pantalla = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 3.2),
        new THREE.MeshBasicMaterial({ map: texturaVideo, toneMapped: false })
    );
    pantalla.position.z = 0.08;
    grupoTV.add(pantalla);

    const dx = posX - CENTRO_ESFERA.x, dz = posZ - CENTRO_ESFERA.z;
    const yTecho = Math.sqrt(RADIO_ESFERA ** 2 - dx * dx - dz * dz) - 0.2;
    const largoPoste = (yTecho - posY) / escala - 1.7;
    const poste = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, largoPoste, 12),
        materialMetal
    );
    poste.position.y = 1.7 + largoPoste / 2;
    grupoTV.add(poste);

    escena.add(grupoTV);
}

crearPantallaVideoVertical(0, 8.5, -9.0, 0, 2.2);

function iniciarVideoConAudio() {
    elementoVideo.muted = false;
    elementoVideo.volume = 0.6;
    elementoVideo.play().then(() => {
        ['pointerdown', 'click', 'keydown', 'touchstart'].forEach((ev) =>
            window.removeEventListener(ev, iniciarVideoConAudio));
    }).catch((err) => console.warn('Esperando otra interacción:', err));
}
['pointerdown', 'click', 'keydown', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, iniciarVideoConAudio));

const ALTURA_OJOS = 1.7;
const RADIO_JUGADOR = 0.45;

camara.rotation.order = 'YXZ';
camara.position.set(0, ALTURA_OJOS, 30);
let yaw = 0;
let pitch = 0;

function aplicarOrientacion() {
    camara.rotation.set(pitch, yaw, 0);
}
aplicarOrientacion();

const obstaculosCirculares = [
    { x: 0, z: -2.5, r: 2.6 },
    { x: -12.5, z: -2.0, r: 2.0 },
    { x: 0, z: -16.5, r: 2.0 },
    { x: 12.5, z: -2.0, r: 2.0 },
    { x: -6.5, z: 20, r: 2.0 },
    { x: mascotaPuma.position.x, z: mascotaPuma.position.z, r: 0.8 },
    ...coordenadasArboles.map((a) => ({ x: a.x, z: a.z, r: 0.5 * a.s + 0.4 }))
];

const obstaculosCaja = [
    ...[Math.PI - 0.7, Math.PI + 0.7].map((ang) => ({
        x: CENTRO_ESFERA.x + Math.sin(ang) * 11.5,
        z: CENTRO_ESFERA.z + Math.cos(ang) * 11.5,
        ang, semiAncho: 0.2, semiLargo: 6
    })),
    { x: -2.65, z: 14.6, ang: 0, semiAncho: 0.35, semiLargo: 1.4 },
    { x: 2.65, z: 14.6, ang: 0, semiAncho: 0.35, semiLargo: 1.4 }
];

function posicionLibre(x, z) {
    if (Math.hypot(x, z) > 45) return false;

    const d = Math.hypot(x - CENTRO_ESFERA.x, z - CENTRO_ESFERA.z);
    if (Math.abs(d - RADIO_ESFERA) < 0.6) {
        const enEntrada = Math.abs(x) < 2.2 && z > 0;
        if (!enEntrada) return false;
    }

    for (const o of obstaculosCirculares) {
        if (Math.hypot(x - o.x, z - o.z) < o.r + RADIO_JUGADOR) return false;
    }
    for (const b of obstaculosCaja) {
        const dx = x - b.x, dz = z - b.z;
        const c = Math.cos(b.ang), s = Math.sin(b.ang);
        const lx = dx * c - dz * s;
        const lz = dx * s + dz * c;
        if (Math.abs(lx) < b.semiAncho + RADIO_JUGADOR && Math.abs(lz) < b.semiLargo + RADIO_JUGADOR) return false;
    }
    return true;
}

const detectorClics = new THREE.Raycaster();
const punteroRaton = new THREE.Vector2();
const tarjetaFlotante = document.querySelector('#tarjeta-informativa');
const etiquetaTitulo = document.querySelector('#titulo-pieza');
const etiquetaDescripcion = document.querySelector('#descripcion-pieza');

document.querySelector('#boton-cerrar').addEventListener('click', () => {
    tarjetaFlotante.classList.add('oculta');
});

function intentarInteraccion(clientX, clientY) {
    punteroRaton.x = (clientX / window.innerWidth) * 2 - 1;
    punteroRaton.y = -(clientY / window.innerHeight) * 2 + 1;
    detectorClics.setFromCamera(punteroRaton, camara);
    const colisiones = detectorClics.intersectObjects(listaInteractivos);
    if (colisiones.length > 0) {
        const datos = colisiones[0].object.userData;
        etiquetaTitulo.textContent = datos.titulo;
        etiquetaDescripcion.textContent = datos.descripcion;
        tarjetaFlotante.classList.remove('oculta');
        datos.grupoVisual.scale.set(1.3, 1.3, 1.3);
        if (datos.accion) datos.accion();
    }
}

const ESTACIONES = [
    { posX: -12.5, posZ: -2.0, rotY: Math.PI / 2.6 },
    { posX: 0, posZ: -16.5, rotY: 0 },
    { posX: 12.5, posZ: -2.0, rotY: -Math.PI / 2.6 }
];

function aMundo(est, lx, lz) {
    const c = Math.cos(est.rotY), s = Math.sin(est.rotY);
    return new THREE.Vector3(est.posX + lx * c + lz * s, 0, est.posZ - lx * s + lz * c);
}
const difAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

obstaculosCirculares.push(...ESTACIONES.map((e) => {
    const p = aMundo(e, 1.8, 0);
    return { x: p.x, z: p.z, r: 1.4 };
}));

function crearGloboRetro(escalaPadre = 1) {
    const lienzo = document.createElement('canvas');
    lienzo.width = GLOBO_W; lienzo.height = GLOBO_H;
    const g = lienzo.getContext('2d');
    const lienzoT = document.createElement('canvas');
    lienzoT.width = GLOBO_W; lienzoT.height = GLOBO_H;
    const gt = lienzoT.getContext('2d', { willReadFrequently: true });

    const textura = new THREE.CanvasTexture(lienzo);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.magFilter = THREE.NearestFilter;
    textura.minFilter = THREE.NearestFilter;
    textura.generateMipmaps = false;

    function dibujar(texto, nChars, mostrarFlecha) {
        const W = GLOBO_W, C = GLOBO_CUERPO;
        g.clearRect(0, 0, W, GLOBO_H);
        const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        const cuerpo = (c, k) => {
            R(4 + k, k, W - 8 - 2 * k, C - 2 * k, c);
            R(2 + k, 1 + k, W - 4 - 2 * k, C - 2 - 2 * k, c);
            R(1 + k, 2 + k, W - 2 - 2 * k, C - 4 - 2 * k, c);
            R(k, 4 + k, W - 2 * k, C - 8 - 2 * k, c);
        };
        cuerpo('#000', 0);
        cuerpo('#fff', 2);
        const tx = GLOBO_COLA_X;
        for (let i = 0; i < 12; i++) R(tx, C + i, Math.max(1, 12 - i), 1, '#000');
        for (let i = 0; i < 8; i++) R(tx + 2, C - 2 + i, Math.max(0, 8 - i), 1, '#fff');

        gt.clearRect(0, 0, W, GLOBO_H);
        gt.font = fuenteGlobo();
        gt.textBaseline = 'top';
        gt.fillStyle = '#000';
        const lineas = envolverTexto(texto, W - 20 - 18);
        let restante = nChars;
        lineas.forEach((linea, i) => {
            if (restante > 0) gt.fillText(linea.slice(0, restante), 10, 11 + i * 13);
            restante -= linea.length + 1;
        });
        const img = gt.getImageData(0, 0, W, GLOBO_H);
        for (let k = 3; k < img.data.length; k += 4) img.data[k] = img.data[k] > 110 ? 255 : 0;
        gt.putImageData(img, 0, 0);
        g.drawImage(lienzoT, 0, 0);

        if (mostrarFlecha) {
            const fx = W - 22, fy = 54;
            R(fx, fy, 9, 1, '#000'); R(fx + 1, fy + 1, 7, 1, '#000'); R(fx + 2, fy + 2, 5, 1, '#000');
            R(fx + 3, fy + 3, 3, 1, '#000'); R(fx + 4, fy + 4, 1, 1, '#000');
        }
        textura.needsUpdate = true;
    }

    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textura, transparent: true, toneMapped: false, fog: false, depthWrite: false
    }));
    sprite.scale.set(GLOBO_ANCHO_MUNDO / escalaPadre, (GLOBO_ANCHO_MUNDO * GLOBO_H / GLOBO_W) / escalaPadre, 1);
    sprite.center.set(GLOBO_ANCLA_X, 0);
    sprite.renderOrder = 10;
    sprite.visible = false;
    return { sprite, dibujar };
}

function crearHablante(mensajes, globo, boca) {
    const S = { estado: 'inactivo', indice: 0, chars: 0, temporizador: 0, clave: '', hablando: false };

    S.iniciar = () => {
        Object.assign(S, { estado: 'hablando', indice: 0, chars: 0, temporizador: 0.5, clave: '' });
        globo.sprite.visible = true;
    };
    S.detener = () => {
        S.estado = 'inactivo';
        globo.sprite.visible = false;
    };
    S.actualizar = (tiempo, dt) => {
        S.hablando = false;
        if (S.estado === 'hablando') {
            const msg = mensajes[S.indice];
            S.temporizador -= dt;
            while (S.temporizador <= 0 && S.chars < msg.length) {
                const ch = msg[S.chars];
                S.chars++;
                S.temporizador += ',.!?:'.includes(ch) ? 0.3 : 0.04;
                if (ch !== ' ' && S.chars % 2 === 0) sonidoTexto();
            }
            S.hablando = S.chars < msg.length;
            if (!S.hablando) {
                S.estado = 'esperando';
                S.temporizador = S.indice < mensajes.length - 1 ? 2.2 : 3.5;
            }
        } else if (S.estado === 'esperando') {
            S.temporizador -= dt;
            if (S.temporizador <= 0) {
                if (S.indice < mensajes.length - 1) {
                    S.indice++; S.chars = 0; S.estado = 'hablando'; S.temporizador = 0.35;
                } else {
                    S.estado = 'fin';
                    globo.sprite.visible = false;
                }
            }
        }
        if (globo.sprite.visible) {
            const flecha = S.estado === 'esperando' && S.indice < mensajes.length - 1 && Math.floor(tiempo * 2.5) % 2 === 0;
            const clave = `${S.indice}|${S.chars}|${flecha}|${fuentePixelLista}`;
            if (clave !== S.clave) {
                S.clave = clave;
                globo.dibujar(mensajes[S.indice], S.chars, flecha);
            }
        }
        const objetivo = S.hablando ? 1 + Math.abs(Math.sin(tiempo * 22)) * 0.7 : 1;
        boca.scale.y = THREE.MathUtils.lerp(boca.scale.y, objetivo, 0.35);
    };
    return S;
}

const ESCALA_ING = 1.3;

function crearIngeniero(cfg) {
    const ing = new THREE.Group();
    const mat = (color, rug = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rug, ...extra });
    const matPiel = mat(cfg.piel, 0.6);
    const matPelo = mat(cfg.pelo, 0.45);
    const matPantalon = mat(0x0f172a, 0.8);
    const matZapato = mat(0xf1f5f9, 0.5);
    const matRopa = mat(0x1b2a86, 0.55);
    const matCuelloPolo = mat(0x24359e, 0.55);
    const matNaranja = mat(0xf97316, 0.5);
    const matVerde = mat(0x14b8a6, 0.5);
    const matBlancoLogo = mat(0xffffff, 0.3);
    const matNegro = mat(0x0b0f19, 0.2);
    const matBrillo = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const matMejilla = mat(0xff8fa3, 0.9, { transparent: true, opacity: 0.5 });

    const add = (padre, geo, material, x = 0, y = 0, z = 0) => {
        const m = new THREE.Mesh(geo, material);
        m.position.set(x, y, z);
        m.castShadow = true;
        padre.add(m);
        return m;
    };

    for (const lado of [-1, 1]) {
        add(ing, new THREE.CylinderGeometry(0.085, 0.075, 0.42, 14), matPantalon, lado * 0.1, 0.28, 0);
        const z = add(ing, new THREE.SphereGeometry(0.1, 14, 10), matZapato, lado * 0.1, 0.07, 0.04);
        z.scale.set(1, 0.65, 1.5);
    }

    const torso = add(ing, new THREE.CylinderGeometry(0.2, 0.17, 0.52, 24), matRopa, 0, 0.72, 0);
    torso.scale.z = 0.75;
    add(ing, new THREE.CylinderGeometry(0.07, 0.08, 0.1, 12), matPiel, 0, 1.0, 0);

    const cuelloPolo = add(ing, new THREE.TorusGeometry(0.1, 0.04, 10, 20), matCuelloPolo, 0, 1.0, 0);
    cuelloPolo.rotation.x = Math.PI / 2;
    const logoFuera = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), matBlancoLogo);
    logoFuera.position.set(0.08, 0.86, 0.136);
    ing.add(logoFuera);
    const logoDentro = new THREE.Mesh(new THREE.CircleGeometry(0.019, 24), matRopa);
    logoDentro.position.set(0.08, 0.86, 0.138);
    ing.add(logoDentro);

    add(ing, new THREE.BoxGeometry(0.09, 0.12, 0.012), mat(0xffffff, 0.4), -0.1, 0.8, 0.152);
    add(ing, new THREE.BoxGeometry(0.09, 0.03, 0.014), mat(0x2563eb, 0.4), -0.1, 0.845, 0.152);

    const largoManga = 0.15;
    function crearBrazo(lado) {
        const hombro = new THREE.Group();
        hombro.position.set(lado * 0.25, 0.93, 0);
        ing.add(hombro);
        add(hombro, new THREE.SphereGeometry(0.08, 12, 10), matRopa);
        const brazo = new THREE.Group();
        hombro.add(brazo);
        add(brazo, new THREE.CylinderGeometry(0.068, 0.062, largoManga, 12), matRopa, 0, -largoManga / 2, 0);
        const franjaVerde = add(brazo, new THREE.TorusGeometry(0.069, 0.009, 8, 20), matVerde, 0, -0.05, 0);
        franjaVerde.rotation.x = Math.PI / 2;
        const franjaNaranja = add(brazo, new THREE.TorusGeometry(0.066, 0.009, 8, 20), matNaranja, 0, -0.12, 0);
        franjaNaranja.rotation.x = Math.PI / 2;
        add(brazo, new THREE.CylinderGeometry(0.058, 0.052, 0.36 - largoManga, 12), matPiel, 0, -(largoManga + 0.36) / 2, 0);
        add(brazo, new THREE.SphereGeometry(0.06, 12, 10), matPiel, 0, -0.4, 0);
        return brazo;
    }
    const brazoA = crearBrazo(1);
    const brazoB = crearBrazo(-1);

    const cabeza = new THREE.Group();
    cabeza.position.set(0, 1.27, 0);
    ing.add(cabeza);

    const craneo = add(cabeza, new THREE.SphereGeometry(0.36, 32, 24), matPiel);
    craneo.scale.set(1, 0.96, 0.95);
    const zSup = (x, y) => 0.342 * Math.sqrt(Math.max(0.05, 1 - (x / 0.36) ** 2 - (y / 0.346) ** 2));

    const ojos = [];
    for (const lado of [-1, 1]) {
        const x = lado * 0.125;
        const ojo = add(cabeza, new THREE.SphereGeometry(0.05, 16, 12), matNegro, x, 0.02, zSup(x, 0.02));
        ojo.scale.set(0.9, 1.25, 0.55);
        ojos.push(ojo);
        add(cabeza, new THREE.SphereGeometry(0.013, 8, 8), matBrillo, x + 0.012, 0.045, zSup(x, 0.045) + 0.02);
        const ceja = add(cabeza, new THREE.BoxGeometry(0.1, 0.022, 0.02), matPelo, x, 0.115, zSup(x, 0.115) + 0.005);
        ceja.rotation.z = lado * 0.12;
        const mej = add(cabeza, new THREE.SphereGeometry(0.055, 12, 10), matMejilla, lado * 0.2, -0.07, zSup(lado * 0.2, -0.07));
        mej.scale.set(1, 0.65, 0.3); mej.rotation.y = lado * 0.5;
        const oreja = add(cabeza, new THREE.SphereGeometry(0.06, 12, 10), matPiel, lado * 0.355, -0.02, -0.01);
        oreja.scale.set(0.45, 1, 0.8);
    }
    const nariz = add(cabeza, new THREE.SphereGeometry(0.03, 10, 8), matPiel, 0, -0.045, zSup(0, -0.045) + 0.012);
    nariz.scale.set(1, 0.9, 0.9);

    const anchoBoca = cfg.sonrisa ? 0.06 : 0.05;
    const boca = add(cabeza, new THREE.TorusGeometry(anchoBoca, 0.009, 8, 20, Math.PI), mat(cfg.labio, 0.5), 0, -0.115, zSup(0, -0.115) + 0.006);
    boca.rotation.z = Math.PI;

    const gorra = (largoTeta, inclinacion, escala = 1.05) => {
        const m = add(cabeza, new THREE.SphereGeometry(0.36 * escala, 32, 20, 0, Math.PI * 2, 0, Math.PI * largoTeta), matPelo);
        m.scale.set(1, 0.96, 0.95);
        m.rotation.x = inclinacion;
        return m;
    };
    const mechon = (x, y, rotZ, r = 0.075) => {
        const t = add(cabeza, new THREE.SphereGeometry(r, 10, 8), matPelo, x, y, zSup(x, y) + 0.015);
        t.scale.set(1, 1.5, 0.6);
        t.rotation.z = rotZ;
        return t;
    };

    if (cfg.tipo === 'lorenzo') {
        gorra(0.5, -0.3, 1.05);
        for (let i = -3; i <= 3; i++) mechon(i * 0.095, 0.19 - Math.abs(i) * 0.012 + (i % 2 ? 0.02 : 0), -i * 0.1);
        [[0, 0.34, 0.05], [0.14, 0.31, -0.02], [-0.14, 0.31, 0], [0.07, 0.3, -0.13], [-0.08, 0.3, -0.14], [0.2, 0.24, 0.04], [-0.2, 0.24, 0.03]]
            .forEach(([x, y, z]) => {
                const c = add(cabeza, new THREE.ConeGeometry(0.07, 0.17, 6), matPelo, x, y, z);
                c.rotation.z = -x * 2.2; c.rotation.x = z * 2.5;
            });
    } else if (cfg.tipo === 'hannia') {
        gorra(0.44, -0.15, 1.05);
        const fondo = add(cabeza, new THREE.SphereGeometry(0.33, 24, 16), matPelo, 0, -0.12, -0.1);
        fondo.scale.set(1.05, 1.25, 0.85);
        for (const lado of [-1, 1]) {
            const l = add(cabeza, new THREE.SphereGeometry(0.13, 14, 12), matPelo, lado * 0.3, -0.2, 0);
            l.scale.set(0.7, 2.4, 0.9);
            add(cabeza, new THREE.SphereGeometry(0.085, 10, 8), matPelo, lado * 0.31, -0.5, 0.03);
            add(cabeza, new THREE.SphereGeometry(0.06, 10, 8), matPelo, lado * 0.27, -0.43, 0.08);
        }

        const matMarco = mat(0x5a2a18, 0.35, { metalness: 0.1 });
        const matLente = mat(0xbfe9ff, 0.1, { transparent: true, opacity: 0.18 });
        for (const lado of [-1, 1]) {
            const x = lado * 0.13, z = zSup(x, 0.03) + 0.02;
            const aro = add(cabeza, new THREE.TorusGeometry(0.088, 0.012, 8, 24), matMarco, x, 0.03, z);
            aro.scale.set(1.05, 0.9, 1);
            const lente = new THREE.Mesh(new THREE.CircleGeometry(0.085, 20), matLente);
            lente.position.set(x, 0.03, z);
            lente.scale.set(1.05, 0.9, 1);
            cabeza.add(lente);
            const sien = add(cabeza, new THREE.CylinderGeometry(0.008, 0.008, 0.31, 6), matMarco, lado * 0.283, 0.04, 0.14);
            sien.rotation.set(Math.PI / 2, 0, lado * 0.384);
        }
        const puente = add(cabeza, new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), matMarco, 0, 0.045, zSup(0, 0.045) + 0.025);
        puente.rotation.z = Math.PI / 2;
    } else {
        gorra(0.52, -0.2, 1.05);
        const fondo = add(cabeza, new THREE.SphereGeometry(0.34, 24, 16), matPelo, 0, -0.05, -0.1);
        fondo.scale.set(1, 0.85, 0.8);
        for (const lado of [-1, 1]) {
            const l = add(cabeza, new THREE.SphereGeometry(0.1, 12, 10), matPelo, lado * 0.335, -0.17, 0.03);
            l.scale.set(0.55, 1.7, 0.7);
        }
        [-3, -2, -1, 1, 2, 3].forEach((i) => mechon(i * 0.085, 0.2 - Math.abs(i) * 0.01, Math.sign(i) * 0.4, 0.07));
    }

    const globo = crearGloboRetro(ESCALA_ING);
    globo.sprite.position.set(0, 1.72, 0);
    ing.add(globo.sprite);
    const hablante = crearHablante(cfg.mensajes, globo, boca);

    const areaClic = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.2, 12), new THREE.MeshBasicMaterial({ visible: false }));
    areaClic.position.y = 1.1;
    areaClic.userData = {
        titulo: cfg.titulo,
        descripcion: cfg.descripcion,
        grupoVisual: cabeza,
        accion: hablante.iniciar
    };
    ing.add(areaClic);
    listaInteractivos.push(areaClic);

    ing.userData = { cabeza, torso, brazoA, brazoB, ojos, hablante, fase: cfg.fase };

    const p = aMundo(cfg.est, cfg.lx, cfg.lz);
    ing.position.set(p.x, 0.04, p.z);
    ing.rotation.y = cfg.est.rotY + 0.5;
    ing.scale.setScalar(ESCALA_ING);
    escena.add(ing);
    return ing;
}

const ingenieros = [
    crearIngeniero({
        tipo: 'lorenzo', est: ESTACIONES[0], lx: -3.0, lz: 1.0, fase: 0,
        piel: 0xd9a47c, pelo: 0x14100e, labio: 0x8a4a3f,
        titulo: "Ing. Lorenzo · Infraestructura de Red",
        descripcion: "Los datos viajan en pequeños paquetes por routers y switches. Cada paquete puede tomar una ruta distinta y se reensambla al llegar.",
        mensajes: [
            "¡Soy el Ing. Lorenzo! Tus datos viajan en pequeños paquetes por routers y switches.",
            "Dato: cada paquete puede tomar una ruta distinta y se reensambla al llegar."
        ]
    }),
    crearIngeniero({
        tipo: 'hannia', est: ESTACIONES[1], lx: -3.0, lz: 1.0, fase: 2,
        piel: 0xe6b896, pelo: 0x3b2216, labio: 0xd45d7c,
        titulo: "Ing. Hannia · La Nube",
        descripcion: "La nube son servidores reales en enormes centros de datos. Con contenedores como Docker, una app corre igual en cualquier lugar.",
        mensajes: [
            "¡Soy la Ing. Hannia! La nube son servidores reales en enormes centros de datos.",
            "Dato: con contenedores como Docker, una app corre igual en cualquier lugar."
        ]
    }),
    crearIngeniero({
        tipo: 'wendy', est: ESTACIONES[2], lx: -3.0, lz: 1.0, fase: 4, sonrisa: true,
        piel: 0xe2ae88, pelo: 0x23150f, labio: 0xc4545c,
        titulo: "Ing. Wendy · Ciberseguridad",
        descripcion: "La seguridad funciona por capas: firewall, control de acceso y cifrado, que vuelve tus datos ilegibles sin la llave correcta.",
        mensajes: [
            "¡Soy la Ing. Wendy! La ciberseguridad protege tu información con varias capas.",
            "Dato: el cifrado vuelve tus datos ilegibles sin la llave correcta."
        ]
    })
];
obstaculosCirculares.push(...ingenieros.map((i) => ({ x: i.position.x, z: i.position.z, r: 0.6 })));

const DISTANCIA_ING = 7;

function animarIngenieros(tiempo, dt) {
    ingenieros.forEach((ing) => {
        const u = ing.userData, h = u.hablante;
        const dist = Math.hypot(camara.position.x - ing.position.x, camara.position.z - ing.position.z);

        if (!guia.activo) {
            if (h.estado === 'inactivo' && dist < DISTANCIA_ING) h.iniciar();
            else if (h.estado === 'fin' && dist > DISTANCIA_ING + 5) h.estado = 'inactivo';
            else if (h.estado !== 'inactivo' && h.estado !== 'fin' && dist > DISTANCIA_ING + 12) h.detener();
        }
        h.actualizar(tiempo, dt);

        const ang = Math.atan2(camara.position.x - ing.position.x, camara.position.z - ing.position.z);
        const diff = difAng(ang, ing.rotation.y);
        u.cabeza.rotation.y = THREE.MathUtils.lerp(u.cabeza.rotation.y, THREE.MathUtils.clamp(diff, -0.9, 0.9), 0.06);
        ing.rotation.y += diff * 0.025;
        u.cabeza.scale.lerp(UNO, 0.08);

        u.torso.scale.y = 1 + Math.sin(tiempo * 2 + u.fase) * 0.012;
        u.cabeza.position.y = 1.27 + Math.sin(tiempo * 2 + u.fase + 0.6) * 0.01;
        const parpadeo = ((tiempo * 0.7 + u.fase) % 4) > 3.85;
        u.ojos.forEach((o) => { o.scale.y = THREE.MathUtils.lerp(o.scale.y, parpadeo ? 0.15 : 1.25, 0.5); });

        const habla = h.hablando;
        u.brazoA.rotation.x = THREE.MathUtils.lerp(u.brazoA.rotation.x, habla ? -0.95 + Math.sin(tiempo * 6 + u.fase) * 0.22 : 0.05, 0.12);
        u.brazoA.rotation.z = THREE.MathUtils.lerp(u.brazoA.rotation.z, habla ? 0.35 : 0.08, 0.12);
        u.brazoB.rotation.z = -0.08 + Math.sin(tiempo * 1.5 + u.fase) * 0.02;
    });
}

let ruta = [];
const guia = { activo: false, paso: 0, fase: 'ir', t: 0, objetivo: null };

function crearPunto(posicion, enfoque) {
    const f = enfoque.clone().sub(posicion);
    return { pos: posicion, yaw: Math.atan2(-f.x, -f.z), pitch: Math.atan2(f.y, Math.hypot(f.x, f.z)) };
}

function marcarBotonActivo(idBoton) {
    document.querySelectorAll('.grupo-botones button').forEach((boton) => boton.classList.remove('activo'));
    document.getElementById(idBoton)?.classList.add('activo');
}

function cancelarRecorrido() {
    if (ruta.length || guia.activo) {
        ruta = [];
        guia.activo = false;
        marcarBotonActivo('boton-libre');
    }
}

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function construirRuta(destPos, destMira, destDentro, via = []) {
    const distCentro = (p) => Math.hypot(p.x - CENTRO_ESFERA.x, p.z - CENTRO_ESFERA.z);
    const dentroAhora = distCentro(camara.position) < RADIO_ESFERA - 0.8;
    const pts = [];
    if (dentroAhora !== destDentro) {
        pts.push(...(dentroAhora
            ? [V3(0, ALTURA_OJOS, 11), V3(0, ALTURA_OJOS, 22)]
            : [V3(0, ALTURA_OJOS, 22), V3(0, ALTURA_OJOS, 11)]));
    }
    pts.push(...via.map((v) => v.clone()));
    pts.push(destPos.clone());
    return pts.map((p, i) => crearPunto(
        p,
        i < pts.length - 1 ? V3(pts[i + 1].x, ALTURA_OJOS, pts[i + 1].z) : destMira
    ));
}

function vistaIngeniero(est) {
    const pos = aMundo(est, -1.2, 4.3); pos.y = ALTURA_OJOS;
    const mira = aMundo(est, -2.4, 1.2); mira.y = 2.3;
    return { pos, mira };
}

const PASOS_GUIA = [
    {
        pos: V3(2.0, ALTURA_OJOS, 23.5), mira: V3(4.2, 2.0, 18), dentro: false, via: [],
        hablar: () => iniciarSaludo(), listo: () => saludo.estado === 'fin', pausa: 1.0
    },
    { pos: V3(0, ALTURA_OJOS, 6), mira: V3(0, 2.6, -2.5), dentro: true, via: [], pausa: 3.5 },
    { pos: V3(0, ALTURA_OJOS, 6), mira: V3(0, 8.5, -9), dentro: true, via: [], pausa: 3.5 },
    ...ingenieros.map((ing, i) => {
        const v = vistaIngeniero(ESTACIONES[i]);
        return {
            pos: v.pos, mira: v.mira, dentro: true,
            via: i === 0 ? [] : [V3(i === 1 ? -1.2 : 1.2, ALTURA_OJOS, -7.5)],
            hablar: () => ing.userData.hablante.iniciar(),
            listo: () => ing.userData.hablante.estado === 'fin',
            pausa: 1.2
        };
    })
];

function iniciarPaso(i) {
    guia.paso = i % PASOS_GUIA.length;
    const p = PASOS_GUIA[guia.paso];
    ruta = construirRuta(p.pos, p.mira, p.dentro, p.via);
    guia.objetivo = crearPunto(p.pos, p.mira);
    guia.fase = 'ir';
    guia.t = 0;
}

function actualizarGuia(dt) {
    const G = guia, p = PASOS_GUIA[G.paso];
    if (G.fase === 'ir') {
        if (!ruta.length) {
            G.fase = 'hablar'; G.t = 0;
            if (p.hablar) p.hablar();
        }
    } else if (G.fase === 'hablar') {
        G.t += dt;
        if (!p.listo || p.listo() || G.t > 40) { G.fase = 'pausa'; G.t = 0; }
    } else {
        G.t += dt;
        if (G.t >= p.pausa) iniciarPaso(G.paso + 1);
    }
}

function iniciarGuia() {
    guia.activo = true;
    ingenieros.forEach((i) => i.userData.hablante.detener());
    iniciarPaso(0);
    marcarBotonActivo('boton-guiado');
}

function detenerGuia() {
    guia.activo = false;
    ruta = [];
    marcarBotonActivo('boton-libre');
}

document.getElementById('boton-libre').addEventListener('click', detenerGuia);
document.getElementById('boton-guiado').addEventListener('click', iniciarGuia);

const teclasPresionadas = {
    w: false, a: false, s: false, d: false,
    arrowup: false, arrowdown: false, arrowleft: false, arrowright: false,
    shift: false
};

window.addEventListener('keydown', (evento) => {
    const tecla = evento.key.toLowerCase();
    if (tecla in teclasPresionadas) {
        if (tecla.startsWith('arrow')) evento.preventDefault();
        teclasPresionadas[tecla] = true;
        if (tecla !== 'shift') cancelarRecorrido();
    }
});
window.addEventListener('keyup', (evento) => {
    const tecla = evento.key.toLowerCase();
    if (tecla in teclasPresionadas) teclasPresionadas[tecla] = false;
});
window.addEventListener('blur', () => {
    Object.keys(teclasPresionadas).forEach((k) => { teclasPresionadas[k] = false; });
});

const elementoLienzo = renderizador.domElement;
elementoLienzo.style.touchAction = 'none';
elementoLienzo.style.cursor = 'grab';

let arrastrando = false;
let distanciaArrastre = 0;
let ultimoX = 0;
let ultimoY = 0;

elementoLienzo.addEventListener('pointerdown', (e) => {
    arrastrando = true;
    distanciaArrastre = 0;
    ultimoX = e.clientX;
    ultimoY = e.clientY;
    elementoLienzo.setPointerCapture(e.pointerId);
    elementoLienzo.style.cursor = 'grabbing';
});

elementoLienzo.addEventListener('pointermove', (e) => {
    if (!arrastrando) return;
    const dx = e.clientX - ultimoX;
    const dy = e.clientY - ultimoY;
    ultimoX = e.clientX;
    ultimoY = e.clientY;
    distanciaArrastre += Math.abs(dx) + Math.abs(dy);
    if (distanciaArrastre > 4) cancelarRecorrido();
    yaw -= dx * 0.0035;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0035, -1.3, 1.3);
});

elementoLienzo.addEventListener('pointerup', (e) => {
    arrastrando = false;
    elementoLienzo.style.cursor = 'grab';
    if (distanciaArrastre < 5) intentarInteraccion(e.clientX, e.clientY);
});

const tiempoInicio = performance.now();
let tiempoPrevio = tiempoInicio;
let intensidadBalanceo = 0;

window.addEventListener('resize', () => {
    camara.aspect = window.innerWidth / window.innerHeight;
    camara.updateProjectionMatrix();
    renderizador.setSize(window.innerWidth, window.innerHeight);
});

function actualizarJugador(dt, tiempo) {
    const T = teclasPresionadas;

    if (guia.activo) actualizarGuia(dt);

    if (ruta.length) {
        const p = ruta[0];
        const dir = p.pos.clone().sub(camara.position);
        const dist = dir.length();
        const velocidadTour = THREE.MathUtils.clamp(dist * 1.6, 1.5, 10);
        camara.position.addScaledVector(dir.normalize(), Math.min(dist, velocidadTour * dt));
        const k = 1 - Math.exp(-4 * dt);
        yaw += difAng(p.yaw, yaw) * k;
        pitch += (p.pitch - pitch) * k;
        if (dist < 0.06 || (ruta.length > 1 && dist < 1.2)) ruta.shift();
        intensidadBalanceo = 0;
    } else if (guia.activo) {
        const o = guia.objetivo;
        const k = 1 - Math.exp(-4 * dt);
        yaw += difAng(o.yaw, yaw) * k;
        pitch += (o.pitch - pitch) * k;
        intensidadBalanceo = 0;
    } else {
        const avanzar = ((T.w || T.arrowup) ? 1 : 0) - ((T.s || T.arrowdown) ? 1 : 0);
        const lateral = (T.d ? 1 : 0) - (T.a ? 1 : 0);
        if (T.arrowleft) yaw += 1.8 * dt;
        if (T.arrowright) yaw -= 1.8 * dt;

        const moviendo = avanzar !== 0 || lateral !== 0;
        if (moviendo) {
            const velocidad = (T.shift ? 8 : 4.5) * dt;
            const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
            const rx = Math.cos(yaw), rz = -Math.sin(yaw);
            let mx = fx * avanzar + rx * lateral;
            let mz = fz * avanzar + rz * lateral;
            const largo = Math.hypot(mx, mz) || 1;
            mx = (mx / largo) * velocidad;
            mz = (mz / largo) * velocidad;
            if (posicionLibre(camara.position.x + mx, camara.position.z)) camara.position.x += mx;
            if (posicionLibre(camara.position.x, camara.position.z + mz)) camara.position.z += mz;
        }

        intensidadBalanceo = THREE.MathUtils.lerp(intensidadBalanceo, moviendo ? 1 : 0, 0.1);
        camara.position.y = ALTURA_OJOS + Math.sin(tiempo * (T.shift ? 13 : 9)) * 0.035 * intensidadBalanceo;
    }

    aplicarOrientacion();
}

function cicloAnimacion() {
    requestAnimationFrame(cicloAnimacion);

    const ahora = performance.now();
    const dt = Math.min((ahora - tiempoPrevio) / 1000, 0.05);
    tiempoPrevio = ahora;
    const tiempo = (ahora - tiempoInicio) * 0.001;

    const distanciaPuerta = camara.position.distanceTo(POSICION_ENTRADA);
    const puertaAbierta = distanciaPuerta < 8.0;
    const destinoXIzq = puertaAbierta ? -3.45 : -1.18;
    const destinoXDer = puertaAbierta ? 3.45 : 1.18;

    hojaPuertaIzq.position.x = THREE.MathUtils.lerp(hojaPuertaIzq.position.x, destinoXIzq, 0.08);
    hojaPuertaDer.position.x = THREE.MathUtils.lerp(hojaPuertaDer.position.x, destinoXDer, 0.08);
    luzSensorPuerta.color.setHex(puertaAbierta ? 0x10b981 : 0xef4444);

    listaAnimados.forEach((el) => {
        el.objeto.scale.lerp(UNO, 0.08);
        if (el.tipo === 'estatua') {
            el.objeto.position.y = el.alturaBase + Math.sin(tiempo * 1.8) * 0.15;
            el.objeto.rotation.y = tiempo * 0.5;
        } else if (el.tipo === 'web') {
            el.objeto.position.y = el.alturaBase + Math.sin(tiempo * 2.2) * 0.14;
            el.objeto.rotation.y = tiempo * 0.8;
        } else if (el.tipo === 'movil') {
            el.objeto.position.y = el.alturaBase + Math.cos(tiempo * 2.0) * 0.14;
            el.objeto.rotation.y = -tiempo * 0.9;
        } else {
            el.objeto.position.y = el.alturaBase + Math.sin(tiempo * 2.5) * 0.16;
            el.objeto.rotation.y = tiempo * 1.2;
            el.objeto.rotation.x = Math.cos(tiempo * 1.5) * 0.2;
        }
    });

    animadoresInternos.forEach((fn) => fn(tiempo));

    actualizarLluvia(tiempo);
    animarMascota(tiempo);
    animarIngenieros(tiempo, dt);
    actualizarJugador(dt, tiempo);

    renderizador.render(escena, camara);
}

cicloAnimacion();
