
import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Products from './Products'
import ModelViewer from './ModelViewer'
import Orders from './Orders'
import Analytics from './Analytics'

export default function App() {
  const [user, setUser] = useState(null)
  const [isRecovery, setIsRecovery] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [f, setF] = useState({
    name: '',
    phone: '',
    email: '',
    password: ''
  })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null)

        if (event === 'PASSWORD_RECOVERY') {
          setIsRecovery(true)
        }
      }
    )

    return () => data.subscription.unsubscribe()
  }, [])

  const check = ({ error }) => {
    if (error) alert(error.message)
    return !error
  }

  const signup = async () => {
    check(await supabase.auth.signUp({
      email: f.email,
      password: f.password,
      options: {
        data: { name: f.name, phone: f.phone }
      }
    }))
  }

  const login = async () => {
    check(await supabase.auth.signInWithPassword({
      email: f.email,
      password: f.password
    }))
  }

  // Send password recovery email
  const forgotPassword = async () => {
    if (!resetEmail) {
      alert('Please enter your email')
      return
    }

    const { error } = await supabase.auth.resetPasswordForEmail(
      resetEmail,
      {
        redirectTo: 'http://localhost:5173'
      }
    )

    if (check({ error })) {
      alert('Password reset email sent! Check your inbox.')
    }
  }

  // Update password after clicking recovery link
  const updatePassword = async () => {
    if (newPassword.length < 6) {
      alert('Password must contain at least 6 characters')
      return
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword
    })

    if (check({ error })) {
      alert('Password updated successfully!')
      setIsRecovery(false)
      setNewPassword('')
    }
  }

  // Password recovery screen
  if (isRecovery) {
    return (
      <div className="p-6 flex flex-col gap-3 max-w-sm mx-auto">
        <h2 className="text-xl font-bold">
          Reset Your Password
        </h2>

        <input
          type="password"
          className="border p-2 rounded"
          placeholder="Enter new password"
          value={newPassword}
          onChange={e => setNewPassword(e.target.value)}
        />

        <button
          className="border p-2 rounded"
          onClick={updatePassword}
        >
          Update Password
        </button>
      </div>
    )
  }

  // Existing dashboard
  if (user) {
    return (
      <div className="p-6">
        <p>Welcome {user.email}</p>

        <button onClick={() => supabase.auth.signOut()}>
          Logout
        </button>

        <Analytics />
        <Products />
        <ModelViewer />
        <Orders />
      </div>
    )
  }

  // Existing login and signup
  return (
    <div className="p-6 flex flex-col gap-3 max-w-sm mx-auto">

      {Object.keys(f).map(k => (
        <input
          key={k}
          className="border p-2 rounded"
          placeholder={k}
          type={k === 'password' ? 'password' : 'text'}
          value={f[k]}
          onChange={e =>
            setF({ ...f, [k]: e.target.value })
          }
        />
      ))}

      <button
        className="border p-2 rounded"
        onClick={signup}
      >
        Sign up
      </button>

      <button
        className="border p-2 rounded"
        onClick={login}
      >
        Login
      </button>

      <hr />

      <h3 className="font-bold">Forgot Password?</h3>

      <input
        className="border p-2 rounded"
        type="email"
        placeholder="Enter your registered email"
        value={resetEmail}
        onChange={e => setResetEmail(e.target.value)}
      />

      <button
        className="border p-2 rounded"
        onClick={forgotPassword}
      >
        Send Reset Email
      </button>

    </div>
  )
}
