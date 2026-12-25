import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Products from './Products'
import ModelViewer from './ModelViewer'
import Orders from './Orders'
import Analytics from './Analytics'

export default function App() {
  const [user, setUser] = useState(null)
  const [f, setF] = useState({ name:'', phone:'', email:'', password:'' })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(
      (_e, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const check = ({ error }) => error && alert(error.message)
  const signup = async () => check(await supabase.auth.signUp({
    email: f.email, password: f.password,
    options: { data: { name: f.name, phone: f.phone } } }))
  const login = async () => check(await supabase.auth.signInWithPassword({
    email: f.email, password: f.password }))

  if (user) return (
    <div className="p-6">
      <p>Welcome {user.email}</p>
      <button onClick={() => supabase.auth.signOut()}>Logout</button>
      <Analytics />
      <Products />
      <ModelViewer />
      <Orders />
    </div>)

  return (
    <div className="p-6 flex flex-col gap-3 max-w-sm mx-auto">
      {Object.keys(f).map(k => (
        <input key={k} className="border p-2 rounded" placeholder={k}
          type={k === 'password' ? 'password' : 'text'}
          onChange={e => setF({ ...f, [k]: e.target.value })} />))}
      <button className="border p-2 rounded" onClick={signup}>Sign up</button>
      <button className="border p-2 rounded" onClick={login}>Login</button>
    </div>)
}