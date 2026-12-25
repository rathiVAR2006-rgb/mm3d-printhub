import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import ProductDetails from './ProductDetails'
import { placeOrder } from './placeOrder'

const empty = { product_name:'', description:'', price:'', material:'', image_url:'' }

export default function Products() {
  const [items, setItems] = useState([])
  const [admin, setAdmin] = useState(false)
  const [f, setF] = useState(empty)
  const [editId, setEditId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState(null)

  const load = () => supabase.from('products').select('*').order('id')
    .then(({ data }) => setItems(data ?? []))

  useEffect(() => {
    load()
    supabase.auth.getUser().then(async ({ data }) => {
      const res = await supabase.from('users').select('role')
        .eq('id', data.user.id).single()
      setAdmin(res.data?.role === 'admin')
    })
  }, [])

  const upload = async e => {
    const file = e.target.files[0]
    if (!file) return
    setBusy(true)
    const path = `${Date.now()}.${file.name.split('.').pop()}`
    const bucket = supabase.storage.from('product-images')
    const { error } = await bucket.upload(path, file)
    setBusy(false)
    if (error) return alert(error.message)
    const url = bucket.getPublicUrl(path).data.publicUrl
    setF(old => ({ ...old, image_url: url }))
  }

  const done = ({ error }) => {
    if (error) return alert(error.message)
    setF(empty); setEditId(null); load()
  }

  const save = async () => done(editId
    ? await supabase.from('products').update(f).eq('id', editId)
    : await supabase.from('products').insert(f))

  const remove = async id => confirm('Delete?') &&
    done(await supabase.from('products').delete().eq('id', id))

  const edit = p => {
    setEditId(p.id)
    setF({ product_name: p.product_name, description: p.description,
      price: p.price, material: p.material, image_url: p.image_url })
  }
if (selected) return (
  <ProductDetails p={selected} onBack={() => setSelected(null)} />)
  return (
    <div className="grid gap-3 mt-4 max-w-md mx-auto">
      {admin && <div className="grid gap-2 border rounded p-4">
        {['product_name','description','price','material'].map(k => (
          <input key={k} className="border p-2 rounded" placeholder={k}
            value={f[k] ?? ''}
            onChange={e => setF({ ...f, [k]: e.target.value })} />))}
        <input type="file" accept="image/*" onChange={upload} />
        {f.image_url && <img src={f.image_url} className="h-24 mx-auto" />}
        <button className="border rounded p-2" onClick={save} disabled={busy}>
          {busy ? 'Uploading...' : editId ? 'Save' : 'Add product'}</button>
      </div>}

      {items.map(p => (
        <div key={p.id} className="border rounded p-4">
          {p.image_url && <img src={p.image_url} alt={p.product_name}
             className="h-40 mx-auto object-contain" />}
          <h2 className="font-bold">{p.product_name}</h2>
             <button className="underline" onClick={() => setSelected(p)}>
  View details</button>
<button className="border rounded px-3"
  onClick={() => placeOrder({ product_id: p.id })}>Order</button>
          <p>{p.description}</p>
          <p>{'\u20B9'}{p.price} - {p.material}</p>
          {admin && <div className="flex gap-4 justify-center">
            <button onClick={() => edit(p)}>Edit</button>
            <button onClick={() => remove(p.id)}>Delete</button>
          </div>}
        </div>
      ))}
    </div>
  )
}