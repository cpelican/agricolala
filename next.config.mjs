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
		// Default sizes plus 480: phone-sized images (about 270px wide at 1.75x) otherwise
		// jump from 384 straight to 640 and download a third more than they show.
		imageSizes: [32, 48, 64, 96, 128, 256, 384, 480],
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
					// The app opens no cross-origin popups and is never embedded in a frame.
					{
						key: "Cross-Origin-Opener-Policy",
						value: "same-origin",
					},
					{
						key: "X-Frame-Options",
						value: "DENY",
					},
					{
						key: "Content-Security-Policy",
						value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
					},
				],
			},
		];
	},
};

export default nextConfig;
