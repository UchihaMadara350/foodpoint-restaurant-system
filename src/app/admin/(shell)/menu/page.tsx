"use client";
import { FormEvent, useState } from "react";
import { get, post, patch, del } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Admin";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Modal, ConfirmDialog } from "@/components/ui/Modal";
import { Field, Input, Select, Textarea } from "@/components/ui/Fields";
import { FoodImage, SearchInput } from "@/components/ui/Controls";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useAdminQuery, mutate } from "@/components/admin/hooks";

interface Category {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  _count?: { items: number };
}
interface AddOn {
  id: string;
  name: string;
  pricePaise: number;
  isAvailable: boolean;
}
interface MenuItem {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  category: { id: string; name: string };
  pricePaise: number;
  imageUrl: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isChefsPick: boolean;
  tags: string[];
  addOns: AddOn[];
}

function CategoryManager({ onChanged }: { onChanged: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useAdminQuery<{ categories: Category[] }>(() =>
    get("/api/admin/categories"),
  );

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const res = await mutate(() => post("/api/admin/categories", { name: name.trim() }));
    setBusy(false);
    if (!res.ok) return toast("error", res.message);
    setName("");
    toast("success", "Category added.");
    reload();
    onChanged();
  }

  async function saveEdit(id: string) {
    if (!editName.trim()) return;
    const res = await mutate(() => patch(`/api/admin/categories/${id}`, { name: editName.trim() }));
    if (!res.ok) return toast("error", res.message);
    setEditingId(null);
    toast("success", "Category renamed.");
    reload();
    onChanged();
  }

  async function remove() {
    if (!deleteTarget) return;
    setBusy(true);
    const res = await mutate(() => del(`/api/admin/categories/${deleteTarget.id}`));
    setBusy(false);
    if (!res.ok) return toast("error", res.message);
    toast("success", "Category deleted.");
    setDeleteTarget(null);
    reload();
    onChanged();
  }

  if (loading) return <LoadingState label="Loading categories…" />;
  if (error || !data) return <ErrorState hint={error ?? undefined} onRetry={reload} />;

  return (
    <>
      <Card>
      <CardHeader>
        <CardTitle>Categories</CardTitle>
      </CardHeader>
      <CardBody>
        <form onSubmit={add} className="mb-4 flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New category name"
            aria-label="New category name"
          />
          <Button type="submit" loading={busy} disabled={!name.trim()}>
            Add
          </Button>
        </form>
        <ul className="divide-y divide-line/60">
          {data.categories.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-2">
              {editingId === c.id ? (
                <>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    aria-label="Category name"
                    autoFocus
                  />
                  <Button size="sm" onClick={() => saveEdit(c.id)}>Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                </>
              ) : (
                <>
                  <span className="flex-1 font-semibold">{c.name}</span>
                  <span className="text-xs text-muted">{c._count?.items ?? 0} items</span>
                  {!c.isActive && <Badge tone="neutral">hidden</Badge>}
                  <Button size="sm" variant="ghost" onClick={() => { setEditingId(c.id); setEditName(c.name); }} aria-label={`Rename ${c.name}`}>✏️</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(c)} aria-label={`Delete ${c.name}`}>🗑</Button>
                </>
              )}
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
    <ConfirmDialog
      open={!!deleteTarget}
      onClose={() => setDeleteTarget(null)}
      onConfirm={remove}
      title={`Delete category “${deleteTarget?.name}”?`}
      message="Only empty categories can be deleted. Move or delete its items first."
      confirmLabel="Delete"
      danger
      loading={busy}
    />
    </>
  );
}

interface AddOnDraft {
  name: string;
  price: string;
}

function ItemForm({
  item,
  categories,
  onDone,
}: {
  item?: MenuItem;
  categories: Category[];
  onDone: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? categories[0]?.id ?? "");
  const [price, setPrice] = useState(item ? String(item.pricePaise / 100) : "");
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? "");
  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [isFeatured, setIsFeatured] = useState(item?.isFeatured ?? false);
  const [isChefsPick, setIsChefsPick] = useState(item?.isChefsPick ?? false);
  const [tags, setTags] = useState((item?.tags ?? []).join(", "));
  const [addOns, setAddOns] = useState<AddOnDraft[]>(
    item?.addOns.map((a) => ({ name: a.name, price: String(a.pricePaise / 100) })) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setAddOn(i: number, patchV: Partial<AddOnDraft>) {
    setAddOns((a) => a.map((x, j) => (j === i ? { ...x, ...patchV } : x)));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const paise = Math.round(Number(price) * 100);
    if (!name.trim()) return setError("Name is required.");
    if (!categoryId) return setError("Choose a category.");
    if (!Number.isFinite(paise) || paise < 0) return setError("Enter a valid price.");
    for (const a of addOns) {
      if (!a.name.trim()) return setError("Add-on names cannot be empty.");
      if (!Number.isFinite(Number(a.price)) || Number(a.price) < 0)
        return setError(`Enter a valid price for add-on “${a.name}”.`);
    }
    setSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      description: description.trim(),
      categoryId,
      pricePaise: paise,
      imageUrl: imageUrl.trim(),
      isAvailable,
      isFeatured,
      isChefsPick,
      tags: tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
      addOns: addOns.map((a) => ({ name: a.name.trim(), pricePaise: Math.round(Number(a.price) * 100) })),
    };
    const res = item
      ? await mutate(() => patch(`/api/admin/menu/${item.id}`, payload))
      : await mutate(() => post("/api/admin/menu", payload));
    setSaving(false);
    if (!res.ok) return setError(res.message);
    toast("success", item ? "Item updated." : "Item added.");
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="mi-name" required>
          <Input id="mi-name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Category" htmlFor="mi-cat" required>
          <Select id="mi-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Description" htmlFor="mi-desc">
        <Textarea id="mi-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price (₹)" htmlFor="mi-price" required>
          <Input id="mi-price" type="number" min="0" step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="249" />
        </Field>
        <Field label="Image URL" htmlFor="mi-img" hint="Leave blank for a placeholder.">
          <Input id="mi-img" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
        </Field>
      </div>
      <Field label="Tags (comma separated)" htmlFor="mi-tags" hint="e.g. veg, spicy, jain">
        <Input id="mi-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
      </Field>
      <fieldset className="flex flex-wrap gap-4">
        <legend className="sr-only">Visibility flags</legend>
        {[
          ["Available", isAvailable, setIsAvailable],
          ["Featured", isFeatured, setIsFeatured],
          ["Chef's pick", isChefsPick, setIsChefsPick],
        ].map(([label, val, set]) => (
          <label key={label as string} className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={val as boolean}
              onChange={(e) => (set as (v: boolean) => void)(e.target.checked)}
              className="size-4 accent-[#f59a2f]"
            />
            {label as string}
          </label>
        ))}
      </fieldset>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Add-ons</p>
          <Button type="button" size="sm" variant="secondary" onClick={() => setAddOns((a) => [...a, { name: "", price: "" }])}>
            + Add-on
          </Button>
        </div>
        {addOns.length === 0 ? (
          <p className="text-sm text-muted">No add-ons. Customers won&apos;t see extra options for this item.</p>
        ) : (
          <ul className="space-y-2">
            {addOns.map((a, i) => (
              <li key={i} className="flex items-center gap-2">
                <Input value={a.name} onChange={(e) => setAddOn(i, { name: e.target.value })} placeholder="Add-on name" aria-label={`Add-on ${i + 1} name`} />
                <Input value={a.price} onChange={(e) => setAddOn(i, { price: e.target.value })} placeholder="₹" type="number" min="0" step="0.5" aria-label={`Add-on ${i + 1} price`} className="max-w-28" />
                <Button type="button" size="sm" variant="ghost" onClick={() => setAddOns((x) => x.filter((_, j) => j !== i))} aria-label="Remove add-on">🗑</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <Button type="submit" loading={saving} className="w-full">
        {item ? "Save changes" : "Add item"}
      </Button>
    </form>
  );
}

export default function MenuPage() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [busy, setBusy] = useState(false);

  const cats = useAdminQuery<{ categories: Category[] }>(() => get("/api/admin/categories"));
  const itemsQuery = [
    q.trim() ? `q=${encodeURIComponent(q.trim())}` : "",
    categoryId !== "all" ? `categoryId=${categoryId}` : "",
  ]
    .filter(Boolean)
    .join("&");
  const items = useAdminQuery<{ items: MenuItem[] }>(
    () => get(`/api/admin/menu${itemsQuery ? `?${itemsQuery}` : ""}`),
    [itemsQuery],
  );

  async function toggleAvailable(item: MenuItem) {
    const res = await mutate(() =>
      patch(`/api/admin/menu/${item.id}`, { isAvailable: !item.isAvailable }),
    );
    if (!res.ok) return toast("error", res.message);
    toast("success", item.isAvailable ? "Item hidden from menu." : "Item is live on the menu.");
    items.reload();
  }

  async function deleteItem() {
    if (!deleteTarget) return;
    setBusy(true);
    const res = await mutate(() => del(`/api/admin/menu/${deleteTarget.id}`));
    setBusy(false);
    if (!res.ok) {
      toast("error", res.message);
      return;
    }
    const soft = (res.data as { softDeleted?: boolean }).softDeleted;
    toast("success", soft ? "Item has order history — hidden instead of deleted." : "Item deleted.");
    setDeleteTarget(null);
    items.reload();
  }

  if (cats.loading) return <LoadingState label="Loading menu…" />;
  if (cats.error || !cats.data) return <ErrorState hint={cats.error ?? undefined} onRetry={cats.reload} />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Menu management"
        subtitle="Categories, items, prices and add-ons"
        actions={
          <Button onClick={() => setShowAdd(true)} disabled={cats.data.categories.length === 0}>
            + Add item
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <CategoryManager onChanged={cats.reload} />
        </div>
        <div className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap gap-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search items…" className="min-w-52 flex-1 sm:max-w-xs" />
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Filter by category" className="w-auto">
              <option value="all">All categories</option>
              {cats.data.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </div>
          {items.loading ? (
            <LoadingState label="Loading items…" />
          ) : items.error ? (
            <ErrorState hint={items.error} onRetry={items.reload} />
          ) : (items.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              title="No items found"
              hint="Add your first menu item, or try a different search."
              action={<Button onClick={() => setShowAdd(true)}>Add item</Button>}
            />
          ) : (
            <ul className="space-y-3">
              {items.data!.items.map((it) => (
                <li key={it.id}>
                  <Card>
                    <CardBody className="flex items-center gap-4">
                      <FoodImage src={it.imageUrl} alt={it.name} className="size-16 shrink-0 rounded-[10px]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold">{it.name}</p>
                          {!it.isAvailable && <StatusBadge status="CANCELLED" />}
                          {it.isFeatured && <Badge tone="primary">Featured</Badge>}
                          {it.isChefsPick && <Badge tone="warning">Chef&apos;s pick</Badge>}
                        </div>
                        <p className="truncate text-sm text-muted">
                          {it.category.name} · {formatINR(it.pricePaise)}
                          {it.addOns.length > 0 && ` · ${it.addOns.length} add-on(s)`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="sm"
                          variant={it.isAvailable ? "secondary" : "success"}
                          onClick={() => toggleAvailable(it)}
                        >
                          {it.isAvailable ? "Hide" : "Show"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditing(it)} aria-label={`Edit ${it.name}`}>✏️</Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(it)} aria-label={`Delete ${it.name}`}>🗑</Button>
                      </div>
                    </CardBody>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add menu item" wide>
        <ItemForm categories={cats.data.categories} onDone={() => { setShowAdd(false); items.reload(); }} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit ${editing?.name ?? ""}`} wide>
        {editing && (
          <ItemForm item={editing} categories={cats.data.categories} onDone={() => { setEditing(null); items.reload(); }} />
        )}
      </Modal>
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteItem}
        title={`Delete “${deleteTarget?.name}”?`}
        message="If the item appears in past orders it will be hidden instead, so history stays intact."
        confirmLabel="Delete"
        danger
        loading={busy}
      />
    </div>
  );
}
