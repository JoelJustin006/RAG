import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import {
    getAuthToken, setAuthToken, clearAuthToken,
    loginUser, registerUser, logoutUser, getCurrentUser
} from '../services/api'

const AuthContext = createContext()

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [isLoading, setIsLoading] = useState(true)

    const verifySession = useCallback(async () => {
        const token = getAuthToken()
        if (!token) {
            setUser(null)
            setIsLoading(false)
            return
        }
        try {
            const me = await getCurrentUser()
            setUser(me)
        } catch {
            clearAuthToken()
            setUser(null)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        verifySession()
    }, [verifySession])

    useEffect(() => {
        const onExpired = () => {
            clearAuthToken()
            setUser(null)
        }
        window.addEventListener('rag-auth-expired', onExpired)
        return () => window.removeEventListener('rag-auth-expired', onExpired)
    }, [])

    const login = async ({ email, password, rememberMe }) => {
        const data = await loginUser({ email, password, remember_me: rememberMe })
        setAuthToken(data.access_token, rememberMe)
        setUser(data.user)
        return data.user
    }

    const register = async ({ fullName, email, password, confirmPassword }) => {
        const data = await registerUser({
            full_name: fullName,
            email,
            password,
            confirm_password: confirmPassword,
        })
        setAuthToken(data.access_token, true)
        setUser(data.user)
        return data.user
    }

    const clearSession = useCallback(() => {
        clearAuthToken()
        setUser(null)
    }, [])

    const updateUser = useCallback((nextUser) => {
        setUser((prev) => (prev ? { ...prev, ...nextUser } : nextUser))
    }, [])

    const logout = async () => {
        try {
            if (getAuthToken()) {
                await logoutUser()
            }
        } catch {
            // ignore network/already-expired errors during logout
        } finally {
            clearSession()
        }
    }

    return (
        <AuthContext.Provider value={{
            user,
            isAuthenticated: Boolean(user),
            isLoading,
            login,
            register,
            logout,
            updateUser,
            clearSession,
        }}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)
