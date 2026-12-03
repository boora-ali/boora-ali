import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { collectionsService, type Collection } from "../services/collections.service";
import { collectionSchema, type CollectionFormValues } from "../schemas/collection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { PageState } from "../components/ui/PageState";
import { PageHeader } from "../components/ui/PageHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { OverflowMenu } from "../components/ui/OverflowMenu";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";

const EMPTY_FORM: CollectionFormValues = { emoji: "📍", name: "", description: "" };

function NewCollectionDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (collection: Collection) => void;
}) {
  const { t } = useTranslation();
  const form = useForm<CollectionFormValues>({
    resolver: zodResolver(collectionSchema),
    defaultValues: EMPTY_FORM,
  });
  const {
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = form;

  const onSubmit = async (values: CollectionFormValues) => {
    try {
      const created = await collectionsService.create({
        name: values.name,
        emoji: values.emoji || "📍",
        description: values.description,
      });
      onCreated(created);
      reset(EMPTY_FORM);
      onOpenChange(false);
      toast.success(t("collections.createdToast"));
    } catch {
      // values stay in the form (spec: form-experience, server error)
      setError("root", { message: t("collections.saveError") });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("collections.new")}</DialogTitle>
          <DialogDescription>{t("collections.newDescription")}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="new-collection-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="flex gap-3">
              <FormField
                control={form.control}
                name="emoji"
                render={({ field }) => (
                  <FormItem className="w-20">
                    <FormLabel>{t("collections.emoji_label")}</FormLabel>
                    <FormControl>
                      <Input maxLength={4} className="text-center text-lg" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel>{t("collections.name_label")}</FormLabel>
                    <FormControl>
                      <Input maxLength={100} placeholder={t("collections.name_placeholder")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("collections.description_label")}{" "}
                    <span className="font-normal text-muted">{t("common.optional")}</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea rows={2} maxLength={500} placeholder={t("collections.description_placeholder")} {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            {errors.root?.message && (
              <p role="alert" className="rounded-lg border border-border bg-surface p-3 text-sm text-text">
                {errors.root.message}
              </p>
            )}
          </form>
        </Form>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" form="new-collection-form" disabled={isSubmitting}>
            {isSubmitting && <LoadingSpinner className="h-4 w-4" />}
            {t("collections.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function CollectionListPage() {
  const { t } = useTranslation();
  const [state, setState] = useState<{
    status: "idle" | "loading" | "error";
    data: Collection[] | null;
  }>({ status: "loading", data: null });
  const [reloadTick, setReloadTick] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    collectionsService
      .list()
      .then((data) => setState({ status: "idle", data }))
      .catch(() => setState({ status: "error", data: null }));
  }, [reloadTick]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await collectionsService.delete(deleteTarget.public_id);
      setState((prev) => ({
        ...prev,
        data: prev.data ? prev.data.filter((x) => x.public_id !== deleteTarget.public_id) : null,
      }));
      setDeleteTarget(null);
      toast.success(t("collections.deletedToast"));
    } catch {
      toast.error(t("collections.deleteError"));
    } finally {
      setDeleting(false);
    }
  }

  const collections = state.data ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <PageHeader
        title={t("nav.collections")}
        description={t("collections.subtitle")}
        action={
          <Button onClick={() => setFormOpen(true)}>
            <Plus aria-hidden="true" />
            {t("collections.new")}
          </Button>
        }
      />

      <PageState
        loading={state.status === "loading"}
        error={state.status === "error" ? t("collections.loadError") : ""}
        onRetry={() => {
          setState({ status: "loading", data: null });
          setReloadTick((tick) => tick + 1);
        }}
        empty={collections.length === 0}
        emptyNode={<EmptyState title={t("collections.empty")} description={t("collections.emptyDescription")} />}
      >
        <ul className="grid gap-4 sm:grid-cols-2">
          {collections.map((c) => (
            <li
              key={c.public_id}
              className="relative flex items-center gap-4 card-lift rounded-lg border border-border bg-surface p-4 shadow-soft has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring"
            >
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-secondary text-2xl"
                aria-hidden="true"
              >
                {c.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/collections/${c.public_id}`}
                  className="block truncate text-base font-semibold text-text after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                >
                  {c.name}
                </Link>
                <p className="mt-0.5 truncate text-sm text-muted">
                  {t("collections.placesCount", { count: c.place_count })}
                  {c.description ? ` · ${c.description}` : ""}
                </p>
              </div>
              <div className="relative z-10 flex items-center gap-1">
                <OverflowMenu
                  label={t("collections.actionsFor", { name: c.name })}
                  items={[
                    {
                      label: t("collections.delete"),
                      icon: Trash2,
                      destructive: true,
                      onSelect: () => setDeleteTarget(c),
                    },
                  ]}
                />
                <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
              </div>
            </li>
          ))}
        </ul>
      </PageState>

      <NewCollectionDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onCreated={(created) =>
          setState((prev) => ({ status: "idle", data: prev.data ? [...prev.data, created] : [created] }))
        }
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t("collections.delete")}
        description={t("collections.delete_confirm")}
        confirmLabel={t("collections.delete")}
        destructive
        pending={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
