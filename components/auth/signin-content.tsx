"use client";

import { getSession, signIn } from "next-auth/react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "../ui/card";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { INVALID_SESSION_ID } from "@/lib/constants";
import { type TranslationType } from "@/lib/i18n/dictionaries";
import { Button } from "../ui/button";

interface SignInContentProps {
	authDict: TranslationType["auth"];
	/** Page to open after sign-in; "/" lets the proxy pick the user's home. */
	callbackPath: string;
	hasCredentialsProvider?: boolean;
	hasGoogleProvider?: boolean;
}

export const SignInContent = ({
	authDict,
	callbackPath,
	hasCredentialsProvider = false,
	hasGoogleProvider = true,
}: SignInContentProps) => {
	const router = useRouter();
	const [hasCheckedSession, setHasCheckedSession] = useState(false);
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		async function checkSession() {
			const session = await getSession();
			// A session without a user in the database is sent back here by the app, so
			// following it would loop: show the sign-in buttons instead.
			if (session && session.user.id !== INVALID_SESSION_ID) {
				router.push(
					callbackPath === "/" ? `/${session.user.locale}` : callbackPath,
				);
			}
			setHasCheckedSession(true);
		}
		checkSession();
	}, [router, callbackPath]);

	const signInWithGoogle = () => {
		signIn("google", { callbackUrl: callbackPath });
	};

	const handleCredentialsSignIn = async (e: React.FormEvent) => {
		e.preventDefault();
		setIsLoading(true);
		setError("");
		const result = await signIn("credentials", {
			email,
			password,
			redirect: false,
			callbackUrl: callbackPath,
		});
		if (result?.error) {
			setError("Invalid credentials");
			setIsLoading(false);
		} else if (result?.ok) {
			router.push(callbackPath);
		}
	};

	if (!hasCheckedSession) {
		return null;
	}

	return (
		<div className="min-h-screen flex items-center justify-center bg-primary-10 px-4">
			<Card className="w-full max-w-md">
				<CardHeader className="text-center">
					<CardTitle
						level={1}
						className="font-sans text-2xl font-bold text-primary-700"
					>
						{authDict.title}
					</CardTitle>
					<CardDescription>{authDict.description}</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					{hasGoogleProvider && (
						<Button onClick={signInWithGoogle} className="w-full" size="lg">
							{authDict.signInWithGoogle}
						</Button>
					)}
					{hasCredentialsProvider && hasGoogleProvider && (
						<div className="relative">
							<div className="absolute inset-0 flex items-center">
								<span className="w-full border-t" />
							</div>
							<div className="relative flex justify-center text-xs uppercase">
								<span className="bg-background px-2 text-muted-foreground">
									or
								</span>
							</div>
						</div>
					)}
					{hasCredentialsProvider && (
						<form onSubmit={handleCredentialsSignIn} className="space-y-3">
							<input
								type="email"
								placeholder="Email"
								aria-label="Email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								className="w-full rounded-md border px-3 py-2 text-sm"
								required
							/>
							<input
								type="password"
								placeholder="Password"
								aria-label="Password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								className="w-full rounded-md border px-3 py-2 text-sm"
								required
							/>
							{error && (
								<p role="alert" className="text-sm text-destructive">
									{error}
								</p>
							)}
							<Button
								type="submit"
								className="w-full"
								size="lg"
								disabled={isLoading}
							>
								{isLoading ? "Signing in..." : "Sign in with credentials"}
							</Button>
						</form>
					)}
					<p className="pt-2 text-center text-sm leading-relaxed text-muted-foreground">
						{authDict.newAccountNote}
					</p>
				</CardContent>
			</Card>
		</div>
	);
};
