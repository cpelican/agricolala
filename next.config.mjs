/** @type {import('next').NextConfig} */
const nextConfig = {
	// For trying on a real mobile
	allowedDevOrigins: process.env.VERCEL_ENV !== "production" ? ['192.168.126.59'] : undefined,
	devIndicators: process.env.PLAYWRIGHT ? false : undefined,
	// Otherwise `next dev` adds a block to AGENTS.md when an agent runs it.
	agentRules: process.env.PLAYWRIGHT ? false : undefined,
	experimental: {
		taint: true,
		// app/global-not-found.tsx: the app has two root layouts (app/[lang], app/auth).
		globalNotFound: true,
		staleTimes: {
			dynamic: 60,
			static: 300,
		},
		serverActions: {
			allowedOrigins: [
				"www.agricolala.eu",
				"agricolala.eu",
				"agricolala-eta.vercel.app",
				"*.agricolala-eta.vercel.app",
			],
		},
		webVitalsAttribution: ['CLS', 'LCP', 'FCP', 'TTFB', 'INP'],
	},
	turbopack: {
		rules: {
			"*.svg": {
				loaders: ["@svgr/webpack"],
				as: "*.js",
			},
		},
	},
	serverExternalPackages: ["@prisma/client"],
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "lh3.googleusercontent.com",
			},
		],
	},
	async redirects() {
		return [
			// The cellar was its own app, "Cantinanana", before it became Agricolala's Cantina section.
			{
				source: "/:lang(en|it|fr)/cantinanana/:path*",
				destination: "/:lang/cantina/:path*",
				permanent: true,
			},
		];
	},
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{
						key: "Permissions-Policy",
						value: "geolocation=(self)",
					},
				],
			},
		];
	},
};

export default nextConfig;
