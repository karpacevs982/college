import React from 'react'
import { AdminLogoutButton } from './AdminLogoutButton'

export function AdminNavSiteLink() {
    return (
        <div
            style={{
                width: '100%',
                paddingBottom: '12px',
                marginBottom: '12px',
                borderBottom: '1px solid var(--theme-elevation-150)',
            }}
        >
            <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid rgba(59, 130, 246, 0.35)',
                    background: 'rgba(37, 99, 235, 0.14)',
                    color: '#60a5fa',
                    fontWeight: 500,
                    fontSize: '13px',
                    lineHeight: 1.25,
                    whiteSpace: 'nowrap',
                    textDecoration: 'none',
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
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                    <path d="M2 12h20" />
                </svg>
                <span>Відкрити сайт</span>
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ flexShrink: 0, opacity: 0.75 }}
                >
                    <path d="M7 17 17 7" />
                    <path d="M7 7h10v10" />
                </svg>
            </a>
        </div>
    )
}

export function AdminNavFooter() {
    return (
        <div
            style={{
                width: '100%',
                marginTop: '16px',
                paddingTop: '12px',
                borderTop: '1px solid var(--theme-elevation-150)',
            }}
        >
            <AdminLogoutButton fullWidth />
        </div>
    )
}

export default AdminNavSiteLink
