import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

export default function Analytics() {
  const [orders, setOrders] = useState(null)

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    const me = await supabase.from('users').select('role')
      .eq('id', user.id).single()
    if (me.data?.role !== 'admin') return
    const { data } = await supabase.from('orders').select('*')
    setOrders(data ?? [])
  }

  useEffect(() => {
    load()
    window.addEventListener('orders-changed', load)
    return () => window.removeEventListener('orders-changed', load)
  }, [])

  if (!orders) return null

  const revenue = orders.reduce((sum, o) => sum + Number(o.total_price), 0)

  const chart = (title, key) => {
    const count = {}
    orders.forEach(o => count[o[key]] = (count[o[key]] || 0) + 1)
    return (
      <div>
        <h3 className="font-bold mt-3">{title}</h3>
        {Object.entries(count).map(([name, n]) => (
          <div key={name}>
            <p>{name}: {n}</p>
            <div style={{ background: 'green', height: 10,
              width: `${n / orders.length * 100}%` }} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto mt-6 border rounded p-4">
      <h2 className="text-xl font-bold">Admin analytics</h2>
      <p>Total orders: {orders.length}</p>
      <p>Total order value: {'\u20B9'}{revenue}</p>
      {chart('Orders by status', 'order_status')}
      {chart('Popular materials', 'material')}
    </div>
  )
}