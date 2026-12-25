import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { supabase } from './supabaseClient'
import { placeOrder } from './placeOrder'

// density (g/cm3), rate (rupees per gram)
const materials = {
  PLA: { density: 1.24, rate: 5 },
  ABS: { density: 1.04, rate: 6 },
  PETG: { density: 1.27, rate: 7 },
}

function getVolume(model) {
  let total = 0
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  model.updateMatrixWorld(true)
  model.traverse(m => {
    if (!m.isMesh) return
    const pos = m.geometry.attributes.position
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i)
      b.fromBufferAttribute(pos, i + 1)
      c.fromBufferAttribute(pos, i + 2)
      total += a.dot(b.cross(c)) / 6
    }
  })
  return Math.abs(total) / 1000 // mm3 to cm3
}

export default function ModelViewer() {
  const box = useRef(null)
  const [file, setFile] = useState(null)
  const [size, setSize] = useState('')
  const [volume, setVolume] = useState(0)
  const [material, setMaterial] = useState('PLA')
  const [busy, setBusy] = useState(false)

  const { density, rate } = materials[material]
  const price = Math.round(50 + volume * density * rate)

  useEffect(() => {
    if (!file) return
    let stop = false
    setVolume(0)
    const el = box.current
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / 300, 0.1, 100000)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(el.clientWidth, 300)
    el.appendChild(renderer.domElement)
    const controls = new OrbitControls(camera, renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 3))

    const show = async () => {
      const mat = new THREE.MeshStandardMaterial({ color: 0xff7a00 })
      let model
      if (file.name.toLowerCase().endsWith('.stl')) {
        const geo = new STLLoader().parse(await file.arrayBuffer())
        model = new THREE.Mesh(geo, mat)
        model.rotation.x = -Math.PI / 2
      } else {
        model = new OBJLoader().parse(await file.text())
        model.traverse(m => { if (m.isMesh) m.material = mat })
      }
      if (stop) return
      setVolume(getVolume(model))
      const bounds = new THREE.Box3().setFromObject(model)
      const s = bounds.getSize(new THREE.Vector3())
      model.position.sub(bounds.getCenter(new THREE.Vector3()))
      scene.add(model)
      camera.position.set(1, 1, 1).multiplyScalar(s.length())
      controls.update()
      setSize(`${s.x.toFixed(1)} x ${s.y.toFixed(1)} x ${s.z.toFixed(1)} mm`)
      renderer.setAnimationLoop(() => renderer.render(scene, camera))
    }
    show()

    return () => {
      stop = true
      renderer.setAnimationLoop(null)
      controls.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [file])

  const save = async () => {
  setBusy(true)
  const { data } = await supabase.auth.getUser()
  const ext = file.name.split('.').pop().toLowerCase()
  const path = `${data.user.id}/${Date.now()}.${ext}`
  let saved
  let { error } = await supabase.storage.from('models').upload(path, file)
  if (!error) ({ data: saved, error } = await supabase.from('custom_models')
    .insert({ model_name: file.name, file_url: path,
      material, estimated_price: price }).select().single())
  setBusy(false)
  if (error) return alert(error.message)
  if (confirm('Model saved! Order now?'))
    placeOrder({ custom_model_id: saved.id })
}

  return (
    <div className="max-w-md mx-auto mt-6 border rounded p-4 grid gap-2">
      <h2 className="font-bold">Upload your 3D model</h2>
      <input type="file" accept=".stl,.obj"
        onChange={e => setFile(e.target.files[0])} />
      <div ref={box} />
      {file && <>
        <p>Size: {size}</p>
        <select className="border p-2 rounded" value={material}
          onChange={e => setMaterial(e.target.value)}>
          {Object.keys(materials).map(m => <option key={m}>{m}</option>)}
        </select>
        <p className="text-xl">Estimated: {'\u20B9'}{price}</p>
        <button className="border rounded p-2" onClick={save}
          disabled={busy || !volume}>
          {busy ? 'Saving...' : 'Save model'}</button>
      </>}
    </div>
  )
}