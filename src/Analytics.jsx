
import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

export default function Analytics() {
  const [orders, setOrders] = useState(null)

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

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

  const revenue = orders.reduce(
    (sum, o) => sum + Number(o.total_price || 0), 0
  )

  const statusCount = orders.reduce((acc, o) => {
    const key = o.order_status || 'Unknown'
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  const materialCount = orders.reduce((acc, o) => {
    const key = o.material || 'Unknown'
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})

  const chart = (title, data, icon) => (
    <div className="analytics-chart">
      <h3>{icon} {title}</h3>

      {Object.entries(data).length === 0 ? (
        <p>No data available</p>
      ) : Object.entries(data).map(([name, count]) => (
        <div className="chart-row" key={name}>
          <div className="chart-label">
            <span>{name}</span>
            <strong>{count}</strong>
          </div>

          <div className="chart-track">
            <div
              className="chart-fill"
              style={{
                width: `${orders.length
                  ? count / orders.length * 100 : 0}%`
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )

  return (
    <section className="analytics-section">
      <div className="section-heading">
        <div>
          <span className="section-tag">OVERVIEW</span>
          <h2>Admin Dashboard</h2>
          <p>Monitor your store performance</p>
        </div>
        <span className="dashboard-icon">📊</span>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-icon">📦</span>
          <p>Total Orders</p>
          <h2>{orders.length}</h2>
          <small>All customer orders</small>
        </div>

        <div className="stat-card">
          <span className="stat-icon">💰</span>
          <p>Total Order Value</p>
          <h2>₹{revenue.toLocaleString('en-IN')}</h2>
          <small>Combined order value</small>
        </div>

        <div className="stat-card">
          <span className="stat-icon">🚚</span>
          <p>Shipped Orders</p>
          <h2>{orders.filter(o =>
            o.order_status === 'Shipped').length}</h2>
          <small>Orders shipped</small>
        </div>

        <div className="stat-card">
          <span className="stat-icon">✅</span>
          <p>Delivered Orders</p>
          <h2>{orders.filter(o =>
            o.order_status === 'Delivered').length}</h2>
          <small>Successfully delivered</small>
        </div>
      </div>

      <div className="analytics-grid">
        {chart('Orders by Status', statusCount, '📦')}
        {chart('Popular Materials', materialCount, '🧵')}
      </div>
    </section>
  )
}
