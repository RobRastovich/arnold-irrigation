'use client'

import { useAdminFeatures } from '@/components/AdminFeatureContext'

type AdminEnvBadgeProps = {
  variant?: 'light' | 'dark' | 'header'
}

export default function AdminEnvBadge({ variant = 'light' }: AdminEnvBadgeProps) {
  const { environment } = useAdminFeatures()
  if (!environment) return null

  const isDev = environment === 'development'
  const label = isDev ? 'Development' : 'Production'
  const detail = isDev ? 'Sandbox' : 'Live'

  if (variant === 'header') {
    return (
      <div className="text-right">
        <p
          className={`text-xs font-semibold uppercase tracking-wide ${
            isDev ? 'text-amber-700' : 'text-emerald-800'
          }`}
        >
          {label}
        </p>
        <p className="text-[11px] text-gray-500">{detail}</p>
      </div>
    )
  }

  const classes = isDev
    ? variant === 'dark'
      ? 'bg-amber-400 text-gray-900'
      : 'bg-amber-100 text-amber-900 border border-amber-300'
    : variant === 'dark'
      ? 'bg-emerald-700 text-white'
      : 'bg-emerald-50 text-emerald-900 border border-emerald-200'

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ${classes}`}
      title={isDev ? 'This app is connected to the sandbox database' : 'This app is connected to the production database'}
    >
      {label}
    </span>
  )
}
