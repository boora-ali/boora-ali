import { useCallback, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { useAuth } from "../contexts/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { PasswordInput } from "../components/ui/PasswordInput";
import { LanguageToggle } from "../components/ui/LanguageToggle";
import { GoogleSignInButton } from "../components/auth/GoogleSignInButton";
import { TurnstileWidget } from "../components/auth/TurnstileWidget";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { reportApiError } from "../utils/form-api-error";
import { SESSION_INVALIDATED_KEY } from "../utils/constants";
import { AuthDivider, AuthLayout, AuthNotice } from "../components/auth/AuthLayout";
import { discoveryService } from "../services/discovery.service";
import { setCachedDiscoveryConfig } from "../hooks/useDiscovery";
import { loginSchema, type LoginFormValues } from "../schemas/auth";

export default function LoginPage() {
  const { t } = useTranslation();
  const { login, googleLogin } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState(false);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const showEmailSentMessage = (location.state as { emailSent?: boolean } | null)?.emailSent === true;
  const [showSessionMessage] = useState(() => {
    if (localStorage.getItem(SESSION_INVALIDATED_KEY)) {
      localStorage.removeItem(SESSION_INVALIDATED_KEY);
      return true;
    }
    return false;
  });

  const form = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const handleTurnstileToken = useCallback((token: string) => {
    setTurnstileError(false);
    setTurnstileToken(token);
  }, []);
  const handleTurnstileExpire = useCallback(() => setTurnstileToken(""), []);
  const handleTurnstileReady = useCallback(() => setTurnstileError(false), []);
  const handleTurnstileError = useCallback(() => {
    setTurnstileToken("");
    setTurnstileError(true);
  }, []);

  const hasTurnstile = !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

  const resolvePostLoginRoute = async (): Promise<string> => {
    try {
      const cfg = await discoveryService.getConfig();
      setCachedDiscoveryConfig(cfg);
      return cfg.enabled ? "/descobrir" : "/places";
    } catch {
      return "/places";
    }
  };

  const onSubmit = async (data: LoginFormValues) => {
    if (hasTurnstile && !turnstileToken && !turnstileError) {
      toast.error(t("auth.login.turnstileRequired"));
      form.setError("root", { message: t("auth.login.turnstileRequired") });
      return;
    }
    try {
      form.clearErrors("root");
      await login(data.username, data.password, turnstileToken || undefined);
      nav(await resolvePostLoginRoute());
    } catch (error) {
      reportApiError({
        setError: form.setError,
        error,
        fallbackMessage: t("auth.login.error"),
        mapMessage: (apiError) =>
          apiError.code === "email_not_verified"
            ? t("auth.login.emailNotVerified")
            : apiError.message,
      });
      setTurnstileReset((n) => n + 1);
      setTurnstileToken("");
    }
  };

  return (
    <>
      <Helmet>
        <title>Boora Ali — Entre na sua conta</title>
        <meta name="description" content="Acesse seu diário de lugares e experiências. Salve e reviva memórias dos lugares que você visitou." />
        <link rel="canonical" href="https://booraali.com.br/login" />
      </Helmet>
      <AuthLayout titleId="login-title" title={t("auth.login.title")} subtitle={t("auth.login.subtitle")}>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {showEmailSentMessage && (
              <AuthNotice>{t("auth.login.emailSent")}</AuthNotice>
            )}
            {showSessionMessage && (
              <AuthNotice>{t("auth.login.sessionExpired")}</AuthNotice>
            )}
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("auth.login.username")}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("auth.login.password")}</FormLabel>
                  <FormControl>
                    <PasswordInput {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <TurnstileWidget
              onToken={handleTurnstileToken}
              onExpire={handleTurnstileExpire}
              onReady={handleTurnstileReady}
              onError={handleTurnstileError}
              resetKey={turnstileReset}
            />
            {form.formState.errors.root && (
              <p role="alert" className="rounded-md border border-border bg-surface p-3 text-sm text-text">
                {form.formState.errors.root.message}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && (
                <LoadingSpinner className="mr-2 h-4 w-4" />
              )}
              {t("auth.login.submit")}
            </Button>
            <AuthDivider label={t("auth.or")} />
            <GoogleSignInButton
              onSuccess={async (idToken) => {
                try {
                  form.clearErrors("root");
                  await googleLogin(idToken);
                  nav(await resolvePostLoginRoute());
                } catch (error) {
                  reportApiError({
                    setError: form.setError,
                    error,
                    fallbackMessage: t("auth.login.googleError"),
                  });
                }
              }}
            />
            <p className="text-center text-sm text-muted">
              {t("auth.login.noAccount")}{" "}
              <Link to="/register" className="font-medium text-primary underline-offset-4 hover:underline">
                {t("auth.login.register")}
              </Link>
            </p>
            <div className="flex justify-center pt-1">
              <LanguageToggle />
            </div>
          </form>
        </Form>
      </AuthLayout>
    </>
  );
}
