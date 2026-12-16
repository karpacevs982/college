import type { NextConfig } from 'next'
import { withPayload } from '@payloadcms/next/withPayload'

const nextConfig: NextConfig = {
    serverExternalPackages: ['pdfjs-dist', 'sharp'],
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'placehold.co',
                pathname: '/**',
            },
        ],
        dangerouslyAllowSVG: true,
    },
}

export default withPayload(nextConfig)
