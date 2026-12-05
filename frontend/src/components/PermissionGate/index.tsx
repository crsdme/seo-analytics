import { useAuth } from '@/contexts/AuthContext'
import { hasPermission } from '@/utils/helpers/permission'

interface PermissionGateProps {
  permission: string | string[]
  children: React.ReactNode
  fallback?: React.ReactNode
}

export function PermissionGate({ permission, children, fallback = null }: PermissionGateProps) {
  const { user } = useAuth()
  const permissions = user?.permissions ?? []
  const allowed = hasPermission(permissions, permission)
  return <>{allowed ? children : fallback}</>
}
