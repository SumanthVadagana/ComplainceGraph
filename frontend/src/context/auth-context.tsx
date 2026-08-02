"use client"

import React, { createContext, useContext, useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export interface User {
  id: string
  name: string
  email: string
  organization: string
  role: string
}

interface AuthContextType {
  user: User | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  signup: (data: SignupData) => Promise<{ success: boolean; error?: string }>
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>
  logout: () => void
}

export interface SignupData {
  name: string
  email: string
  password: string
  organization?: string
  role?: string
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  // On mount, restore session or start Firebase listener
  useEffect(() => {
    const hasFirebase = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY
    console.log("[Auth] Firebase Active Status:", hasFirebase, "API_KEY:", process.env.NEXT_PUBLIC_FIREBASE_API_KEY ? "CONFIGURED" : "MISSING")

    if (!hasFirebase) {
      // Local Auth Flow fallback
      const savedToken = localStorage.getItem("auth_token")
      if (!savedToken) {
        setIsLoading(false)
        return
      }

      fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
        .then((res) => {
          if (!res.ok) throw new Error("Token invalid")
          return res.json()
        })
        .then((userData: User) => {
          setToken(savedToken)
          setUser(userData)
        })
        .catch(() => {
          localStorage.removeItem("auth_token")
        })
        .finally(() => setIsLoading(false))
      return
    }

    // Firebase Auth Flow
    let unsubscribe = () => {}
    
    const initFirebase = async () => {
      try {
        const { auth } = await import("@/lib/firebase")
        unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
          if (firebaseUser) {
            try {
              const idToken = await firebaseUser.getIdToken()
              
              // Fetch user profile from SQLite backend using the token
              const res = await fetch(`${API_BASE}/api/v1/auth/me`, {
                headers: { Authorization: `Bearer ${idToken}` },
              })
              
              if (res.ok) {
                const userData = await res.json()
                setToken(idToken)
                setUser(userData)
              } else {
                // Firebase account exists but no SQLite profile yet
                setToken(idToken)
                setUser({
                  id: firebaseUser.uid,
                  name: firebaseUser.displayName || "Operator",
                  email: firebaseUser.email || "",
                  organization: "",
                  role: "Auditor"
                })
              }
            } catch (err) {
              console.error("Error verifying Firebase session:", err)
              setToken(null)
              setUser(null)
            }
          } else {
            setToken(null)
            setUser(null)
          }
          setIsLoading(false)
        })
      } catch (err) {
        console.error("Firebase failed to load. Falling back:", err)
        setIsLoading(false)
      }
    }

    initFirebase()
    return () => unsubscribe()
  }, [])

  const login = useCallback(
    async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
      const hasFirebase = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY

      if (!hasFirebase) {
        // Fallback local auth login
        try {
          const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          })

          const data = await res.json()

          if (!res.ok) {
            return { success: false, error: data.detail || "Login failed. Please check your credentials." }
          }

          localStorage.setItem("auth_token", data.access_token)
          setToken(data.access_token)
          setUser(data.user)
          router.push("/dashboard")
          return { success: true }
        } catch {
          return { success: false, error: "Cannot connect to server. Is the backend running?" }
        }
      }

      // Firebase client sign in
      try {
        const { auth } = await import("@/lib/firebase")
        const { signInWithEmailAndPassword } = await import("firebase/auth")

        const userCredential = await signInWithEmailAndPassword(auth, email, password)
        const idToken = await userCredential.user.getIdToken()

        // Fetch SQLite custom profile metadata
        const res = await fetch(`${API_BASE}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${idToken}` },
        })

        if (!res.ok) {
          await auth.signOut()
          return { success: false, error: "Authentication succeeded, but no matching profile was found in local database." }
        }

        const userData = await res.json()
        setToken(idToken)
        setUser(userData)
        router.push("/dashboard")
        return { success: true }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Firebase login failed."
        return { success: false, error: msg }
      }
    },
    [router]
  )

  const signup = useCallback(
    async (signupData: SignupData): Promise<{ success: boolean; error?: string }> => {
      const hasFirebase = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY

      if (!hasFirebase) {
        // Fallback local auth signup
        try {
          const res = await fetch(`${API_BASE}/api/v1/auth/signup`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(signupData),
          })

          const data = await res.json()

          if (!res.ok) {
            return { success: false, error: data.detail || "Signup failed. Please try again." }
          }

          localStorage.setItem("auth_token", data.access_token)
          setToken(data.access_token)
          setUser(data.user)
          router.push("/dashboard")
          return { success: true }
        } catch {
          return { success: false, error: "Cannot connect to server. Is the backend running?" }
        }
      }

      // Firebase signup and SQLite metadata registration
      try {
        const { auth } = await import("@/lib/firebase")
        const { createUserWithEmailAndPassword, updateProfile } = await import("firebase/auth")

        const userCredential = await createUserWithEmailAndPassword(auth, signupData.email, signupData.password)
        await updateProfile(userCredential.user, { displayName: signupData.name })
        const idToken = await userCredential.user.getIdToken()

        // Submit SQLite user profile details linking them with Firebase uid
        const res = await fetch(`${API_BASE}/api/v1/auth/signup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({
            name: signupData.name,
            email: signupData.email,
            organization: signupData.organization || "",
            role: signupData.role || "Auditor"
          }),
        })

        const data = await res.json()

        if (!res.ok) {
          // If SQLite profile insertion fails, rollback Firebase user account creation
          await userCredential.user.delete()
          return { success: false, error: data.detail || "Failed to create user profile in backend database." }
        }

        setToken(idToken)
        setUser(data.user)
        router.push("/dashboard")
        return { success: true }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Firebase signup failed."
        return { success: false, error: msg }
      }
    },
    [router]
  )

  const loginWithGoogle = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    const hasFirebase = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY

    if (!hasFirebase) {
      return { success: false, error: "Firebase is not configured. Google Sign-In is unavailable." }
    }

    try {
      const { auth } = await import("@/lib/firebase")
      const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth")

      const provider = new GoogleAuthProvider()
      const userCredential = await signInWithPopup(auth, provider)
      const idToken = await userCredential.user.getIdToken()

      // 1. Fetch user profile from SQLite
      const res = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${idToken}` },
      })

      if (res.ok) {
        const userData = await res.json()
        setToken(idToken)
        setUser(userData)
        router.push("/dashboard")
        return { success: true }
      } else {
        // 2. User profile doesn't exist in SQLite yet: register them on-the-fly!
        const signupRes = await fetch(`${API_BASE}/api/v1/auth/signup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({
            name: userCredential.user.displayName || "Google Operator",
            email: userCredential.user.email || "",
            organization: "Google Account Profile",
            role: "Auditor"
          }),
        })

        if (!signupRes.ok) {
          await auth.signOut()
          const data = await signupRes.json().catch(() => ({}))
          return { success: false, error: data.detail || "Failed to create user profile in backend database." }
        }

        const data = await signupRes.json()
        setToken(idToken)
        setUser(data.user)
        router.push("/dashboard")
        return { success: true }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Google authentication failed."
      return { success: false, error: msg }
    }
  }, [router])

  const logout = useCallback(async () => {
    const hasFirebase = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY
    if (hasFirebase) {
      try {
        const { auth } = await import("@/lib/firebase")
        await auth.signOut()
      } catch (err) {
        console.error("Firebase logout error:", err)
      }
    } else {
      localStorage.removeItem("auth_token")
    }
    setToken(null)
    setUser(null)
    router.push("/login")
  }, [router])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user && !!token,
        login,
        signup,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider")
  return ctx
}
