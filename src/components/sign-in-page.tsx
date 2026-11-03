"use client"

import { ArrowRight, ShieldCheck } from "lucide-react"
import { useActionState, useState } from "react"

import { register, signIn } from "@/app/actions/account"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type CredentialsFormProps = {
  mode: "login" | "register"
  onToggleMode: () => void
}

export function SignInForm() {
  const [mode, setMode] = useState<"login" | "register">("login")
  return (
    <CredentialsForm
      key={mode}
      mode={mode}
      onToggleMode={() => setMode(mode === "login" ? "register" : "login")}
    />
  )
}

function CredentialsForm({ mode, onToggleMode }: CredentialsFormProps) {
  const [result, formAction, isSubmitting] = useActionState(
    mode === "register" ? register : signIn,
    null
  )
  const error = result?.ok === false ? result : null
  const [username, setUsername] = useState<string | null>(null)
  const [password, setPassword] = useState<string | null>(null)

  return (
    <div className="rounded-xl border border-border bg-card p-7 shadow-sm sm:p-9 dark:border-border dark:bg-card">
      <p className="text-sm font-medium text-muted-foreground dark:text-muted-foreground">
        Welcome
      </p>
      <h2 className="mt-2 text-3xl font-medium tracking-tight">
        {mode === "login" ? "Your subscriptions, at a glance." : "Create your account."}
      </h2>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {mode === "login"
          ? "Sign in to organize recurring payments and see what’s coming up."
          : "Choose a username and password to start tracking recurring payments."}
      </p>

      <form className="mt-6 space-y-4" action={formAction}>
        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <Input
            autoComplete="username"
            id="username"
            name="username"
            required
            maxLength={32}
            aria-invalid={Boolean(error?.fieldErrors?.username)}
            aria-describedby={error?.fieldErrors?.username ? "username-error" : undefined}
            value={username ?? ""}
            onChange={(event) => setUsername(event.target.value || null)}
          />
          {error?.fieldErrors?.username && (
            <p id="username-error" className="text-sm text-destructive">
              {error.fieldErrors.username}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            id="password"
            name="password"
            required
            type="password"
            aria-invalid={Boolean(error?.fieldErrors?.password)}
            aria-describedby={error?.fieldErrors?.password ? "password-error" : undefined}
            value={password ?? ""}
            onChange={(event) => setPassword(event.target.value || null)}
          />
          {error?.fieldErrors?.password && (
            <p id="password-error" className="text-sm text-destructive">
              {error.fieldErrors.password}
            </p>
          )}
        </div>

        {error && (
          <p
            className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
            role="alert"
          >
            {error.message}
          </p>
        )}

        <Button
          className="h-11 w-full rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting
            ? mode === "login"
              ? "Signing in…"
              : "Creating account…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
          <ArrowRight className="ml-auto" aria-hidden="true" />
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        {mode === "login" ? "New to Subspace?" : "Already have an account?"}{" "}
        <button
          className="font-medium text-foreground underline-offset-4 hover:underline"
          onClick={onToggleMode}
          type="button"
          disabled={isSubmitting}
        >
          {mode === "login" ? "Create an account" : "Sign in"}
        </button>
      </p>
      <div className="mt-6 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p>Your subscription data is private to your account.</p>
      </div>
    </div>
  )
}
