import { ReactElement } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

interface Props {
  children: ReactElement
  allowedRoles?: Array<'STUDENT' | 'TEACHER'>
}

export default function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'TEACHER' ? '/teacher' : '/student'} replace />
  }

  return children
}
