import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const steps = ['Placed', 'Printing', 'Shipped', 'Delivered']

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [admin, setAdmin] = useState(false)

  const load = () => supabase.from('orders')
    .select('*, products(product_name), custom_models(model_name, file_url), users(name, phone, email)')
    .order('id', { ascending: false })
    .then(({ data }) => setOrders(data ?? []))

  useEffect(() => {
    load()
    supabase.auth.getUser().then(async ({ data }) => {
      const res = await supabase.from('users').select('role')
        .eq('id', data.user.id).single()
      setAdmin(res.data?.role === 'admin')
    })
    window.addEventListener('orders-changed', load)
    return () => window.removeEventListener('orders-changed', load)
  }, [])

  const update = async (id, order_status) => {
    const { error } = await supabase.from('orders')
      .update({ order_status }).eq('id', id)
    if (error) alert(error.message)
    load()
  }

  const download = async path => {
    const { data, error } = await supabase.storage.from('models')
      .createSignedUrl(path, 60, { download: true })
    if (error) return alert(error.message)
    window.location.href = data.signedUrl
  }

  return (
    <div className="max-w-md mx-auto mt-6 grid gap-3">
      <h2 className="text-xl font-bold">{admin ? 'All orders' : 'My orders'}</h2>
      {orders.map(o => (
        <div key={o.id} className="border rounded p-4">
          <p className="font-bold">#{o.id} {o.products?.product_name ?? o.custom_models?.model_name}</p>
          <p>{o.material} x {o.quantity} = {'\u20B9'}{o.total_price}</p>
          <p>{new Date(o.created_at).toLocaleDateString()}</p>
          <div className="flex gap-1 justify-center text-sm my-2">
            {steps.map((s, i) => (
  <span key={s} style={{
    border: '1px solid gray', borderRadius: 6, padding: '2px 8px',
    background: i <= steps.indexOf(o.order_status) ? 'green' : 'white',
    color: i <= steps.indexOf(o.order_status) ? 'white' : 'black'
  }}>{s}</span>
))}
          </div>
          {admin && <>
            <p>{o.users?.name} - {o.users?.phone} - {o.users?.email}</p>
            <select className="border p-1" value={o.order_status}
              onChange={e => update(o.id, e.target.value)}>
              {steps.map(s => <option key={s}>{s}</option>)}
            </select>
            {o.custom_models && <button className="underline ml-3"
              onClick={() => download(o.custom_models.file_url)}>Download model</button>}
          </>}
        </div>
      ))}
    </div>
  )
}