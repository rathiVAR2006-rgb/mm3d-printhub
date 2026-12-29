
import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const steps = ['Placed', 'Printing', 'Shipped', 'Delivered']

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [admin, setAdmin] = useState(false)

  const load = async () => {
    const { data } = await supabase.from('orders')
      .select('*, products(product_name), custom_models(model_name, file_url), users(name, phone, email)')
      .order('id', { ascending: false })

    setOrders(data ?? [])
  }

  useEffect(() => {
    load()

    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return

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

    if (error) return alert(error.message)

    load()
    window.dispatchEvent(new Event('orders-changed'))
  }

  const download = async path => {
    const { data, error } = await supabase.storage.from('models')
      .createSignedUrl(path, 60, { download: true })

    if (error) return alert(error.message)

    window.location.href = data.signedUrl
  }

  return (
    <section className="orders-section">

      <div className="section-heading">
        <div>
          <span className="section-tag">ORDER MANAGEMENT</span>
          <h2>{admin ? 'All Orders' : 'My Orders'}</h2>
          <p>Track and manage your 3D printing orders.</p>
        </div>
        <span className="dashboard-icon">🚚</span>
      </div>

      <div className="order-summary">
        <div>
          <strong>{orders.length}</strong>
          <span>Total Orders</span>
        </div>
        <div>
          <strong>{orders.filter(o =>
            o.order_status === 'Printing').length}</strong>
          <span>Printing</span>
        </div>
        <div>
          <strong>{orders.filter(o =>
            o.order_status === 'Shipped').length}</strong>
          <span>Shipped</span>
        </div>
        <div>
          <strong>{orders.filter(o =>
            o.order_status === 'Delivered').length}</strong>
          <span>Delivered</span>
        </div>
      </div>

      <div className="orders-grid">

        {orders.map(o => {
          const current = steps.indexOf(o.order_status)

          return (
            <article className="order-card" key={o.id}>

              <div className="order-card-header">
                <div>
                  <span className="order-number">ORDER #{o.id}</span>
                  <h3>
                    {o.products?.product_name ??
                      o.custom_models?.model_name ?? 'Custom Model'}
                  </h3>
                </div>

                <span className={`status-badge status-${(o.order_status || 'placed').toLowerCase()}`}>
                  {o.order_status}
                </span>
              </div>

              <div className="order-details">
                <div>
                  <span>Material</span>
                  <strong>{o.material}</strong>
                </div>
                <div>
                  <span>Quantity</span>
                  <strong>{o.quantity}</strong>
                </div>
                <div>
                  <span>Order Value</span>
                  <strong>₹{o.total_price}</strong>
                </div>
                <div>
                  <span>Order Date</span>
                  <strong>{new Date(o.created_at).toLocaleDateString()}</strong>
                </div>
              </div>

              <div className="order-progress">
                {steps.map((s, i) => (
                  <div className="progress-step" key={s}>
                    <span className={i <= current ? 'step-dot active' : 'step-dot'}>
                      {i <= current ? '✓' : ''}
                    </span>
                    <small>{s}</small>
                  </div>
                ))}
              </div>

              {admin && (
                <div className="customer-info">
                  <h4>Customer Details</h4>
                  <p>{o.users?.name} · {o.users?.phone}</p>
                  <p>{o.users?.email}</p>

                  <label>Update Order Status</label>
                  <select
                    value={o.order_status}
                    onChange={e => update(o.id, e.target.value)}
                  >
                    {steps.map(s => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}

              {o.custom_models && (
                <button className="download-button"
                  onClick={() => download(o.custom_models.file_url)}>
                  ↓ Download 3D Model
                </button>
              )}

            </article>
          )
        })}

      </div>

      {orders.length === 0 && (
        <p className="empty-message">No orders found.</p>
      )}

    </section>
  )
}
