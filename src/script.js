import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
// import GUI from 'lil-gui'
import gsap from 'gsap'
import particlesVertexShader from './shaders/particles/vertex.glsl'
import particlesFragmentShader from './shaders/particles/fragment.glsl'

/**
 * Base
 */
// Debug
// const gui = new GUI({ width: 340 })
const debugObject = {}

// Canvas
const canvas = document.querySelector('canvas.webgl')

// Scene
const scene = new THREE.Scene()

// Loaders
const dracoLoader = new DRACOLoader()
dracoLoader.setDecoderPath('./draco/')
const gltfLoader = new GLTFLoader()
gltfLoader.setDRACOLoader(dracoLoader)



/**
 * Sizes
 */
const sizes = {
    width: window.innerWidth,
    height: window.innerHeight,
    pixelRatio: Math.min(window.devicePixelRatio, 2)
}

window.addEventListener('resize', () =>
{
    // Update sizes
    sizes.width = window.innerWidth
    sizes.height = window.innerHeight
    sizes.pixelRatio = Math.min(window.devicePixelRatio, 2)

    // Materials
    particles.material.uniforms.uResolution.value.set(sizes.width * sizes.pixelRatio, sizes.height * sizes.pixelRatio)

    // Update camera
    camera.aspect = sizes.width / sizes.height
    camera.updateProjectionMatrix()

    // Update renderer
    renderer.setSize(sizes.width, sizes.height)
    renderer.setPixelRatio(sizes.pixelRatio)
})

/**
 * Camera
 */
// Base camera
const camera = new THREE.PerspectiveCamera(35, sizes.width / sizes.height, 0.1, 100)
camera.position.set(0, 0, 8 * 2)
scene.add(camera)

// Controls
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true

/**
 * Renderer
 */
const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
})

renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(sizes.pixelRatio)

debugObject.clearColor = '#000000ff'
// gui.addColor(debugObject, 'clearColor').onChange(() => { renderer.setClearColor(debugObject.clearColor) })
renderer.setClearColor(debugObject.clearColor)

/**
 * Particles
 */
// const particles = {}

// // Geometry
// particles.geometry = new THREE.SphereGeometry(3)
// particles.geometry.setIndex(null)

// // Material
// particles.material = new THREE.ShaderMaterial({
//     vertexShader: particlesVertexShader,
//     fragmentShader: particlesFragmentShader,
//     blending : THREE.AdditiveBlending,
//     depthWrite: false,
//     uniforms:
//     {
//         uSize: new THREE.Uniform(0.4),
//         uResolution: new THREE.Uniform(new THREE.Vector2(sizes.width * sizes.pixelRatio, sizes.height * sizes.pixelRatio))
//     }
// })

// // Points
// particles.points = new THREE.Points(particles.geometry, particles.material)
// scene.add(particles.points)

let particles = null;

gltfLoader.load('./models.glb', (gltf) =>
{
const positions = gltf.scene.children.map(child => child.geometry.attributes.position)

    particles = {};

    particles.maxCount = 0;
    particles.positions = []
    let index = 0;
    for (const position of positions){
        particles.maxCount = Math.max(particles.maxCount, position.count);
    }

    let newArr = null

    for (const position of positions) {
        newArr = new Float32Array(particles.maxCount * 3);
        newArr.set(position.array, 0);
        particles.positions.push(new THREE.BufferAttribute(newArr, 3));
    }

    particles.geometry = new THREE.BufferGeometry();
    particles.geometry.setAttribute('position', particles.positions[1]);
    particles.geometry.setAttribute('aPositionTarget', particles.positions[3])


    particles.material = new THREE.ShaderMaterial({
        vertexShader: particlesVertexShader,
        fragmentShader: particlesFragmentShader,
        blending: THREE.AdditiveBlending,
        depthWrite: false,

        uniforms:
        {
            uSize: new THREE.Uniform(0.2),
            uResolution: new THREE.Uniform(new THREE.Vector2(sizes.width * sizes.pixelRatio, sizes.height * sizes.pixelRatio)),
            uProgress: new THREE.Uniform(0)
        }
    });

    // gui.add(particles.material.uniforms.uProgress, 'value', 0, 1, 0.01).name('progress');

    particles.points = new THREE.Points(particles.geometry, particles.material);
    scene.add(particles.points);

    // initial scale (will be updated by scroll handler)
    if (particles && particles.points) {
        particles.points.scale.setScalar(1)
    }

})

window.addEventListener('resize', () =>
{

    if(particles){
        particles.material.uniforms.uResolution.value.set(sizes.width * sizes.pixelRatio, sizes.height * sizes.pixelRatio);
    }

})




/**
 * Animate
 */
const tick = () =>
{
    // Update controls
    controls.update()

    // Render normal scene
    renderer.render(scene, camera)

    // Call tick again on the next frame
    window.requestAnimationFrame(tick)
}

tick()

let latestScroll = 0
let ticking = false

function onScroll() {
    latestScroll = window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)
    latestScroll = Math.max(0, Math.min(1, latestScroll))
    if (!ticking) {
        window.requestAnimationFrame(() => {
            // update shader uniform if available
            if (particles && particles.material && particles.material.uniforms && 'uProgress' in particles.material.uniforms) {
                particles.material.uniforms.uProgress.value = latestScroll
            }

            // interpolate mesh scale from 1 (top) to 0.3 (bottom)
            if (particles && particles.points) {
                const minScale = 0.3
                const maxScale = 1
                const scale = maxScale + (minScale - maxScale) * latestScroll
                particles.points.scale.setScalar(scale)
            }

            // link particle size uniform uSize to scroll (bigger at top, smaller at bottom)
            if (particles && particles.material && particles.material.uniforms && 'uSize' in particles.material.uniforms) {
                const maxSize = 0.25
                const minSize = 0.06
                const size = maxSize + (minSize - maxSize) * latestScroll
                particles.material.uniforms.uSize.value = size
            }

            ticking = false
        })
        ticking = true
    }
}

// initialize position and start listening
onScroll()
window.addEventListener('scroll', onScroll, { passive: true })

/* --- Start/info overlay behavior --- */
const startInfo = document.getElementById('startInfo')
const startButton = document.getElementById('startButton')

function hideStartInfo() {
    if (!startInfo) return
    startInfo.style.display = 'none'
    // focus the canvas so keyboard controls (if any) work
    canvas && canvas.focus && canvas.focus()
}

function onFirstInteraction() {
    hideStartInfo()
    // remove listeners so we don't run again
    window.removeEventListener('scroll', onFirstInteraction)
    window.removeEventListener('keydown', onFirstInteraction)
    window.removeEventListener('pointerdown', onFirstInteraction)
}

if (startButton) {
    startButton.addEventListener('click', () => {
        hideStartInfo()
    })
}

window.addEventListener('scroll', onFirstInteraction, { passive: true })
window.addEventListener('keydown', onFirstInteraction, { passive: true })
window.addEventListener('pointerdown', onFirstInteraction, { passive: true })