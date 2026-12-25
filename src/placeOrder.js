import { supabase } from './supabaseClient'

export async function placeOrder(item) {
  const quantity = parseInt(prompt('Quantity?', '1'))
  if (!(quantity > 0)) return
  const { error } = await supabase.from('orders')
    .insert({ ...item, quantity })
  alert(error ? error.message : 'Order placed!')
  window.dispatchEvent(new Event('orders-changed'))
}