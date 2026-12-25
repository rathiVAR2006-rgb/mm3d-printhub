export default function ProductDetails({ p, onBack }) {
  return (
    <div className="max-w-md mx-auto mt-4 border rounded p-4 grid gap-2">
      <button onClick={onBack}>Back</button>
      {p.image_url && <img src={p.image_url} alt={p.product_name}
        className="w-full object-contain" />}
      <h2 className="text-2xl font-bold">{p.product_name}</h2>
      <p>{p.description}</p>
      <p>Material: {p.material}</p>
      <p className="text-xl">{'\u20B9'}{p.price}</p>
    </div>
  )
}