'use client'

import { useState } from 'react'

export function AdminLogoutButton({ fullWidth = false }: { fullWidth?: boolean }) {
    const [loading, setLoading] = useState(false)
    const [hovered, setHovered] = useState(false)

    const handleLogout = async () => {
        setLoading(true)
        try {
            await fetch('/api/payload/users/logout', {
                method: 'POST',
                credentials: 'include',
            })
        } catch {
            // Ігноруємо мережеву помилку і все одно переходимо на /admin/login
        }
        window.location.href = '/admin/login'
    }

    return (
        <button
            type="button"
            disabled={loading}
            onClick={handleLogout}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
                width: fullWidth ? '100%' : undefined,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '6px',
                border: hovered
                    ? '1px solid rgba(239, 68, 68, 0.45)'
                    : '1px solid var(--theme-elevation-200)',
                background: hovered ? 'rgba(239, 68, 68, 0.12)' : 'transparent',
                color: hovered ? '#ef4444' : 'var(--theme-elevation-700)',
                fontWeight: 500,
                fontSize: '13px',
                lineHeight: 1.25,
                whiteSpace: 'nowrap',
                cursor: loading ? 'wait' : 'pointer',
                opacity: loading ? 0.65 : 1,
                transition: 'background-color 150ms ease, border-color 150ms ease, color 150ms ease',
            }}
        >
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ flexShrink: 0 }}
            >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            <span>{loading ? 'Вихід...' : 'Вийти з акаунта'}</span>
        </button>
    )
}

export default AdminLogoutButton
