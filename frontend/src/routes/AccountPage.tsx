import { useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { authService } from "../services/auth.service";
import { validateImageFile, ALLOWED_IMAGE_ACCEPT } from "../utils/url";
import { useAuth } from "../contexts/useAuth";
import { CircleAlert, Download, LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "../components/ui/PageHeader";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DarkModeToggle } from "../components/ui/DarkModeToggle";
import { CalmModeToggle } from "../components/ui/CalmModeToggle";
import { LanguageToggle } from "../components/ui/LanguageToggle";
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
import { ImageWithSpinner } from "../components/ui/ImageWithSpinner";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { CharacterCount } from "../components/ui/CharacterCount";
import { Label } from "@/components/ui/label";
import { PwaInstallButton } from "../components/layout/PwaInstallButton";
import { useImagePreview } from "../hooks/useImagePreview";
import { reportApiError } from "../utils/form-api-error";
import {
  updateProfileSchema,
  changePasswordSchema,
  type UpdateProfileFormValues,
  type ChangePasswordFormValues,
} from "../schemas/auth";

export default function AccountPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuth();
  const [photo, setPhoto] = useState<File | null>(null);
  const { preview: photoPreview, setPreview: setPhotoPreview, setPreviewFromFile, clearPreview } = useImagePreview(user?.profile_photo_url ?? "");
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showWithdrawDialog, setShowWithdrawDialog] = useState(false);
  const [deleteRequested, setDeleteRequested] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isWithdrawingConsent, setIsWithdrawingConsent] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const profileForm = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      username: user?.username ?? "",
      email: user?.email ?? "",
      display_name: user?.display_name ?? "",
      nickname: user?.nickname ?? "",
    },
  });

  const passwordForm = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_password: "",
    },
  });

  const onPhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setPhoto(null);
      setPhotoPreview(user?.profile_photo_url ?? "");
      setRemovedPhoto(false);
      return;
    }
    const err = validateImageFile(file);
    if (err === "type") {
      toast.error(t("upload.invalidType"));
      event.target.value = "";
      return;
    }
    if (err === "size") {
      toast.error(t("upload.tooLarge"));
      event.target.value = "";
      return;
    }
    setPhoto(file);
    setRemovedPhoto(false);
    setPreviewFromFile(file);
  };

  const onProfileSubmit = async (data: UpdateProfileFormValues) => {
    try {
      const updatedUser = await authService.updateMe({
        username: data.username,
        email: data.email,
        display_name: data.display_name ?? "",
        nickname: data.nickname ?? "",
        ...(photo !== null ? { profile_photo: photo } : removedPhoto ? { profile_photo: null } : {}),
      });
      setUser(updatedUser);
      setPhoto(null);
      setRemovedPhoto(false);
      setPhotoPreview(updatedUser.profile_photo_url);
      toast.success(t("account.profile.saved"));
      profileForm.reset({
        username: updatedUser.username,
        email: updatedUser.email,
        display_name: updatedUser.display_name ?? "",
        nickname: updatedUser.nickname ?? "",
      });
    } catch (error) {
      reportApiError({
        setError: profileForm.setError,
        error,
        fallbackMessage: t("account.profile.error"),
      });
    }
  };

  const onPasswordSubmit = async (data: ChangePasswordFormValues) => {
    try {
      await authService.changePassword({
        current_password: data.current_password,
        new_password: data.new_password,
        confirm_password: data.confirm_password,
      });
      passwordForm.reset();
      toast.success(t("account.password.saved"));
    } catch (error) {
      reportApiError({
        setError: passwordForm.setError,
        error,
        fallbackMessage: t("account.password.error"),
      });
    }
  };

  const onExportData = async () => {
    setIsExporting(true);
    try {
      await authService.exportData();
      toast.success(t("account.privacy.export.success"));
    } catch {
      toast.error(t("account.privacy.export.error"));
    } finally {
      setIsExporting(false);
    }
  };

  const onWithdrawConsent = async () => {
    setIsWithdrawingConsent(true);
    try {
      await authService.withdrawConsent();
      setDeleteRequested(true);
      toast.success(t("account.rights.withdraw.success"));
    } catch {
      toast.error(t("account.rights.withdraw.error"));
    } finally {
      setIsWithdrawingConsent(false);
    }
  };

  async function onDeleteAccount() {
    setIsDeleting(true);
    try {
      await authService.deleteAccount(user?.is_google_account ? undefined : { password: deletePassword });
      setDeleteRequested(true);
      setShowDeleteDialog(false);
      setDeletePassword("");
    } catch {
      toast.error(t("account.delete.error"));
    } finally {
      setIsDeleting(false);
    }
  }

  const profileRootError = profileForm.formState.errors.root?.message;
  const passwordRootError = passwordForm.formState.errors.root?.message;

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader title={t("account.title")} description={t("account.subtitle")} />

      <AccountSection id="profile" title={t("account.sections.profile")}>
        <Form {...profileForm}>
          <form className="space-y-4" onSubmit={profileForm.handleSubmit(onProfileSubmit)} noValidate>
            <div className="flex items-center gap-4">
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border border-border bg-secondary">
                {photoPreview ? (
                  <ImageWithSpinner
                    src={photoPreview}
                    alt={t("account.photoAlt")}
                    wrapperClassName="h-24 w-24"
                    className="h-24 w-24 object-cover"
                    spinnerClassName="rounded-full"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted">
                    <UserRound className="h-10 w-10" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="flex flex-col items-start gap-1.5">
                <Button asChild variant="outline" size="sm">
                  <label className="cursor-pointer">
                    {t("account.profile.changePhoto")}
                    <input type="file" accept={ALLOWED_IMAGE_ACCEPT} className="sr-only" onChange={onPhotoChange} />
                  </label>
                </Button>
                {photoPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto(null);
                      clearPreview();
                      setRemovedPhoto(true);
                    }}
                    className="text-sm text-muted underline-offset-4 hover:text-text hover:underline"
                  >
                    {t("account.profile.removePhoto")}
                  </button>
                )}
              </div>
            </div>
            <FormField
              control={profileForm.control}
              name="display_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("account.profile.name")}</FormLabel>
                  <FormControl>
                    <Input maxLength={150} {...field} />
                  </FormControl>
                  <CharacterCount value={field.value} max={150} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={profileForm.control}
              name="nickname"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("account.profile.nickname")}{" "}
                    <span className="font-normal text-muted">{t("common.optional")}</span>
                  </FormLabel>
                  <FormControl>
                    <Input maxLength={80} {...field} />
                  </FormControl>
                  <CharacterCount value={field.value} max={80} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={profileForm.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("account.profile.username")}</FormLabel>
                  <FormControl>
                    <Input maxLength={150} autoComplete="username" {...field} />
                  </FormControl>
                  <CharacterCount value={field.value} max={150} />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={profileForm.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("account.profile.email")}</FormLabel>
                  <FormControl>
                    <Input type="email" maxLength={254} autoComplete="email" {...field} />
                  </FormControl>
                  <CharacterCount value={field.value} max={254} />
                  <FormMessage />
                </FormItem>
              )}
            />
            {profileRootError && <InlineError message={profileRootError} />}
            <Button
              type="submit"
              className="w-full sm:w-auto"
              disabled={(!profileForm.formState.isDirty && !photo && !removedPhoto) || profileForm.formState.isSubmitting}
            >
              {profileForm.formState.isSubmitting && <LoadingSpinner className="h-4 w-4" />}
              {t("account.profile.save")}
            </Button>
          </form>
        </Form>
      </AccountSection>

      <AccountSection id="appearance" title={t("account.sections.appearance")} description={t("account.sections.appearanceDescription")}>
        <div className="divide-y divide-border">
          <div className="pb-3"><DarkModeToggle /></div>
          <div className="py-3"><CalmModeToggle withDescription /></div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
            <span className="text-base text-text">{t("account.menu.language")}</span>
            <LanguageToggle />
          </div>
        </div>
        <PwaInstallButton variant="inline" />
      </AccountSection>

      <AccountSection id="security" title={t("account.sections.security")}>
        {!user?.is_google_account && (
          <Form {...passwordForm}>
            <form className="space-y-4" onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} noValidate>
              <h3 className="text-base font-semibold text-text">{t("account.password.title")}</h3>
              <FormField
                control={passwordForm.control}
                name="current_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("account.password.current")}</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="current-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="new_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("account.password.next")}</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="confirm_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("account.password.confirm")}</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {passwordRootError && <InlineError message={passwordRootError} />}
              <Button type="submit" className="w-full sm:w-auto" disabled={passwordForm.formState.isSubmitting}>
                {passwordForm.formState.isSubmitting && <LoadingSpinner className="h-4 w-4" />}
                {t("account.password.save")}
              </Button>
            </form>
          </Form>
        )}
        <div className={user?.is_google_account ? "" : "border-t border-border pt-4"}>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              await logout();
              navigate("/login", { replace: true });
            }}
          >
            <LogOut aria-hidden="true" />
            {t("account.menu.logout")}
          </Button>
        </div>
      </AccountSection>

      <AccountSection id="rights" title={t("account.sections.privacy")} description={t("account.privacy.description")}>
        {user?.terms_accepted_at && (
          <p className="text-sm text-muted">
            {t("account.privacy.acceptedAt", { date: new Date(user.terms_accepted_at).toLocaleString() })}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onExportData} disabled={isExporting}>
            {isExporting ? <LoadingSpinner className="h-4 w-4" /> : <Download aria-hidden="true" />}
            {t("account.privacy.export.button")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowWithdrawDialog(true)}
            disabled={isWithdrawingConsent || deleteRequested}
          >
            {t("account.rights.withdrawConsent")}
          </Button>
        </div>
      </AccountSection>

      <AccountSection id="danger-zone" title={t("account.sections.danger")} description={t("account.delete.description")}>
        <p className="text-sm text-muted">{t("account.delete.grace")}</p>
        {deleteRequested ? (
          <p role="status" className="text-sm font-medium text-text">{t("account.delete.scheduled")}</p>
        ) : (
          <Button type="button" variant="outline" className="border-destructive/50 text-destructive hover:bg-destructive/5" onClick={() => setShowDeleteDialog(true)}>
            {t("account.delete.button")}
          </Button>
        )}
      </AccountSection>

      <ConfirmDialog
        open={showWithdrawDialog}
        onOpenChange={setShowWithdrawDialog}
        title={t("account.rights.withdrawConfirm.title")}
        description={t("account.rights.withdrawConfirm.description")}
        confirmLabel={t("account.rights.withdrawConsent")}
        destructive
        pending={isWithdrawingConsent}
        onConfirm={async () => {
          await onWithdrawConsent();
          setShowWithdrawDialog(false);
        }}
      />

      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title={t("account.delete.confirm.title")}
        description={t("account.delete.confirm.description")}
        confirmLabel={isDeleting ? t("account.delete.deleting") : t("account.delete.confirm.action")}
        destructive
        pending={isDeleting}
        confirmDisabled={!user?.is_google_account && !deletePassword}
        onConfirm={onDeleteAccount}
      >
        {!user?.is_google_account && (
          <div className="space-y-2">
            <Label htmlFor="delete-account-password">{t("account.delete.confirm.password")}</Label>
            <PasswordInput
              id="delete-account-password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              autoComplete="current-password"
            />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}

function AccountSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-testid="account-section"
      className="scroll-mt-24 space-y-4 rounded-lg border border-border bg-surface p-4 sm:p-6"
    >
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="text-lg font-semibold text-text">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function InlineError({ message }: { message: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-border bg-surface p-3 text-sm text-text">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
      {message}
    </p>
  );
}
