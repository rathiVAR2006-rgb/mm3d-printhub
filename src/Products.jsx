
import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import ProductDetails from './ProductDetails'
import { placeOrder } from './placeOrder'

const empty = {
  product_name: '',
  description: '',
  price: '',
  material: '',
  image_url: ''
}

export default function Products() {
  const [items, setItems] = useState([])
  const [admin, setAdmin] = useState(false)
  const [f, setF] = useState(empty)
  const [editId, setEditId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState(null)

  const load = async () => {
    const { data } = await supabase.from('products')
      .select('*').order('id')
    setItems(data ?? [])
  }

  useEffect(() => {
    load()

    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return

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

    setF(empty)
    setEditId(null)
    load()
  }

  const save = async () => {
    if (!f.product_name || !f.price || !f.material) {
      return alert('Please fill product name, price and material')
    }

    done(editId
      ? await supabase.from('products').update(f).eq('id', editId)
      : await supabase.from('products').insert(f))
  }

  const remove = async id => {
    if (confirm('Are you sure you want to delete this product?')) {
      done(await supabase.from('products').delete().eq('id', id))
    }
  }

  const edit = p => {
    setEditId(p.id)
    setF({
      product_name: p.product_name,
      description: p.description,
      price: p.price,
      material: p.material,
      image_url: p.image_url
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (selected) {
    return (
      <ProductDetails
        p={selected}
        onBack={() => setSelected(null)}
      />
    )
  }

  return (
    <section className="products-section">

      <div className="section-heading">
        <div>
          <span className="section-tag">OUR COLLECTION</span>
          <h2>Explore 3D Products</h2>
          <p>Discover creative products made with 3D printing.</p>
        </div>
        <span className="dashboard-icon">🛍️</span>
      </div>

      {admin && (
        <div className="product-form-card">
          <h3>{editId ? '✏️ Edit Product' : '➕ Add New Product'}</h3>

          <div className="product-form-grid">
            {['product_name', 'description', 'price', 'material'].map(k => (
              <input
                key={k}
                placeholder={k.replace('_', ' ').replace(/^./,
                  c => c.toUpperCase())}
                value={f[k] ?? ''}
                onChange={e => setF({ ...f, [k]: e.target.value })}
              />
            ))}
          </div>

          <label className="upload-label">
            Product Image
            <input type="file" accept="image/*" onChange={upload} />
          </label>

          {f.image_url && (
            <img
              src={f.image_url}
              alt="Product preview"
              className="form-preview"
            />
          )}

          <div className="form-actions">
            <button onClick={save} disabled={busy}>
              {busy ? 'Uploading...' : editId ? 'Save Changes' : 'Add Product'}
            </button>

            {editId && (
              <button className="secondary-button" onClick={() => {
                setF(empty)
                setEditId(null)
              }}>
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      <div className="product-results-heading">
        <h3>Available Products</h3>
        <span>{items.length} Products</span>
      </div>

      <div className="products-grid">
        {items.map(p => (
          <article className="product-card" key={p.id}>

            <div className="product-image-wrap">
              {p.image_url ? (
                <img src={p.image_url} alt={p.product_name} />
              ) : (
                <div className="no-image">🖨️</div>
              )}
            </div>

            <div className="product-info">
              <span className="material-tag">{p.material}</span>

              <h3>{p.product_name}</h3>

              <p>{p.description}</p>

              <div className="product-price">
                ₹{p.price}
              </div>

              <div className="product-actions">
                <button
                  className="details-button"
                  onClick={() => setSelected(p)}
                >
                  View Details
                </button>

                <button onClick={() =>
                  placeOrder({ product_id: p.id })}>
                  Order Now
                </button>
              </div>

              {admin && (
                <div className="admin-product-actions">
                  <button onClick={() => edit(p)}>Edit</button>
                  <button className="delete-button"
                    onClick={() => remove(p.id)}>Delete</button>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {items.length === 0 && (
        <p className="empty-message">No products available yet.</p>
      )}

    </section>
  )
}
