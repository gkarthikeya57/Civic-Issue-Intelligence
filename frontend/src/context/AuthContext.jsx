import React, { createContext, useContext, useState } from 'react'
import { api } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('cii_user')
    return raw ? JSON.parse(raw) : null
  })

  const saveSession = (authData) => {
    localStorage.setItem('cii_token', authData.token)
    const userObj = {
      userId: authData.userId,
      fullName: authData.fullName,
      email: authData.email,
      role: authData.role,
    }
    localStorage.setItem('cii_user', JSON.stringify(userObj))
    setUser(userObj)
    return userObj
  }

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    return saveSession(data)
  }

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload)
    return saveSession(data)
  }

  const logout = () => {
    localStorage.removeItem('cii_token')
    localStorage.removeItem('cii_user')
    setUser(null)
  }

  const updateLocalUser = (partial) => {
    const updated = { ...user, ...partial }
    localStorage.setItem('cii_user', JSON.stringify(updated))
    setUser(updated)
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout, updateLocalUser, isAdmin: user?.role === 'ROLE_ADMIN' }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
