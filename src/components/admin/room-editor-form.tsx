'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  ImagePlus,
  Link2,
  MapPin,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { formatIDR } from '@/domain/format';
import { getMemberHourlyRateIdr } from '@/domain/pricing';
import {
  COMMON_ROOM_AMENITIES,
  ROOM_PRESET_IMAGES,
  ROOM_TYPE_DEFAULT_VARIANT,
  ROOM_TYPE_LABELS,
} from '@/domain/rooms';
import type { Location, Room, RoomType } from '@/domain/schemas';
import { compressRoomPhotoFile, optimizePhotoForBlobUpload } from '@/lib/compress-image';
import { deleteRoomAction, saveRoomDetailsAction } from '@/server/actions/admin';
import { RoomImage } from '@/components/rooms/room-image';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FieldLabel, Input, SelectNative, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';

type PhotoTab = 'upload' | 'url' | 'preset';

const BADGE_PRESETS = ['Most Booked', 'Executive Suite', 'Pitch Favorite', 'Skyline View', 'New'];

interface RoomDraft {
  roomId?: string;
  locationId: string;
  code: string;
  name: string;
  type: RoomType;
  capacity: number;
  hourlyRateIdr: number;
  description: string;
  amenities: string[];
  rating: number;
  reviewCount: number;
  featuredBadge: string;
  imageVariant: Room['imageVariant'];
  imageUrl: string;
  active: boolean;
}

function buildInitialDraft(room: Room | null, locations: Location[], totalRooms: number): RoomDraft {
  if (room) {
    return {
      roomId: room.id,
      locationId: room.locationId,
      code: room.code,
      name: room.name,
      type: room.type,
      capacity: room.capacity,
      hourlyRateIdr: room.hourlyRateIdr,
      description: room.description,
      amenities: [...room.amenities],
      rating: room.rating ?? 4.8,
      reviewCount: room.reviewCount ?? 24,
      featuredBadge: room.featuredBadge ?? '',
      imageVariant: room.imageVariant,
      imageUrl: room.imageUrl ?? '',
      active: room.active,
    };
  }

  const defaultLoc = locations[0]?.id ?? 'loc-kebon-sirih';
  const nextNum = String(totalRooms + 1).padStart(2, '0');
  return {
    locationId: defaultLoc,
    code: `MTG-LAB-${nextNum}`,
    name: '',
    type: 'boardroom',
    capacity: 8,
    hourlyRateIdr: 275_000,
    description:
      'Acoustic Central Jakarta meeting suite with 4K display, high-speed fiber Wi-Fi, and lobby reception support.',
    amenities: ['1 Gbps Fiber Wi-Fi', '75" 4K Display', 'Glass Whiteboard', 'Lobby Reception'],
    rating: 4.9,
    reviewCount: 12,
    featuredBadge: 'New',
    imageVariant: 'boardroom',
    imageUrl: '',
    active: true,
  };
}

function isBlobHostedUrl(imageUrl: string): boolean {
  return imageUrl.includes('.public.blob.vercel-storage.com/');
}

function inferPhotoTab(imageUrl: string): PhotoTab {
  if (imageUrl.startsWith('data:image/') || isBlobHostedUrl(imageUrl)) return 'upload';
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) return 'url';
  return 'preset';
}

export function RoomEditorForm({
  room,
  locations,
  totalRooms,
  useVercelBlob = false,
}: {
  room: Room | null;
  locations: Location[];
  totalRooms: number;
  useVercelBlob?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const isEditing = Boolean(room);

  const [draft, setDraft] = React.useState<RoomDraft>(() =>
    buildInitialDraft(room, locations, totalRooms),
  );
  const [photoTab, setPhotoTab] = React.useState<PhotoTab>(() =>
    inferPhotoTab(room?.imageUrl ?? ''),
  );
  const [compressedMeta, setCompressedMeta] = React.useState<string | null>(null);
  const [compressing, setCompressing] = React.useState(false);
  const [customAmenity, setCustomAmenity] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const activeLocation = locations.find((l) => l.id === draft.locationId) ?? locations[0];
  const memberPreviewRate = getMemberHourlyRateIdr(Math.max(50_000, draft.hourlyRateIdr || 0));

  const handlePhotoFileChange = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      if (useVercelBlob) {
        const uploadFile = await optimizePhotoForBlobUpload(file);
        const body = new FormData();
        body.append('file', uploadFile);
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          body,
        });
        const data = (await res.json()) as {
          ok?: boolean;
          url?: string;
          sizeBytes?: number;
          fallbackRequired?: boolean;
          error?: string;
        };

        if (res.ok && data.ok && data.url) {
          const kb = Math.max(1, Math.round((data.sizeBytes ?? uploadFile.size) / 1024));
          setDraft((prev) => ({ ...prev, imageUrl: data.url ?? '' }));
          setCompressedMeta(`${kb} KB · Uploaded to Vercel Blob CDN`);
          setPhotoTab('upload');
          return;
        }

        if (!data.fallbackRequired) {
          throw new Error(data.error ?? 'Vercel Blob upload failed.');
        }
      }

      // Zero-config fallback (Option A: compressed WebP/JPEG stored in Redis/memory)
      const result = await compressRoomPhotoFile(file);
      setDraft((prev) => ({ ...prev, imageUrl: result.dataUrl }));
      setCompressedMeta(`${result.kbSize} KB · ${result.width}×${result.height}px · Stored in Redis`);
      setPhotoTab('upload');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image file.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleToggleAmenity = (label: string) => {
    setDraft((prev) => {
      const exists = prev.amenities.includes(label);
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a !== label)
          : [...prev.amenities, label],
      };
    });
  };

  const handleAddCustomAmenity = () => {
    const trimmed = customAmenity.trim();
    if (!trimmed) return;
    setDraft((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(trimmed) ? prev.amenities : [...prev.amenities, trimmed],
    }));
    setCustomAmenity('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await saveRoomDetailsAction({
        roomId: draft.roomId,
        locationId: draft.locationId,
        code: draft.code,
        name: draft.name,
        type: draft.type,
        capacity: Number(draft.capacity),
        hourlyRateIdr: Number(draft.hourlyRateIdr),
        description: draft.description,
        amenities: draft.amenities,
        rating: Number(draft.rating),
        reviewCount: Number(draft.reviewCount),
        featuredBadge: draft.featuredBadge,
        imageVariant: draft.imageVariant,
        imageUrl: draft.imageUrl,
        active: draft.active,
      });

      if (!res.ok) {
        setError(res.error ?? 'Could not save room changes.');
        return;
      }

      toast({
        title: isEditing ? 'Room updated' : 'New room created',
        description: res.message,
        variant: 'success',
      });
      router.push('/admin/rooms');
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft.roomId) return;
    setError(null);
    setDeleting(true);
    try {
      const res = await deleteRoomAction(draft.roomId);
      if (!res.ok) {
        setError(res.error ?? 'Could not delete room.');
        setConfirmDelete(false);
        return;
      }
      toast({
        title: 'Room deleted',
        description: res.message,
        variant: 'success',
      });
      router.push('/admin/rooms');
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
      {/* Top Breadcrumb & Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/admin/rooms"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-steel-600 transition-colors hover:text-navy-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Rooms &amp; Pricing
          </Link>
          <p className="mt-3 font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
            {isEditing ? `ROOM CMS · ${draft.code}` : 'ROOM CMS · NEW SUITE'}
          </p>
          <h1 className="mt-1 text-h2 text-navy-900">
            {isEditing ? `Edit ${room?.name}` : 'Add a new meeting room'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Changes save directly to Upstash Redis and publish immediately to{' '}
            <code className="font-lab text-xs text-navy-900">/rooms</code> and{' '}
            <code className="font-lab text-xs text-navy-900">/book</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {room ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/rooms/${room.slug}`} target="_blank">
                View live page
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/rooms">Cancel</Link>
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={saving || deleting || compressing}
            data-testid="room-editor-save"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : isEditing ? 'Save room changes' : 'Create room'}
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-[14px] border border-danger/30 bg-danger/10 px-4 py-3 text-xs font-semibold text-danger"
        >
          {error}
        </div>
      ) : null}

      {/* Main 2-Column Workspace */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Full Structured Form */}
        <div className="space-y-6 lg:col-span-8">
          {/* Section 1: Room Photo Studio */}
          <section className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-navy-900">Room Photo</h2>
                  <Badge
                    variant={useVercelBlob ? 'success' : 'neutral'}
                    className="font-lab text-[10px]"
                  >
                    {useVercelBlob ? 'Vercel Blob CDN' : 'Redis fallback'}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {useVercelBlob
                    ? 'Uploads store the file on Vercel Blob CDN and save only its public URL in Redis.'
                    : 'Upload from disk (auto-compressed for Redis), paste an image URL, or pick a blueprint preset.'}
                </p>
              </div>
              <div className="inline-flex rounded-[10px] border border-neutral-200 bg-cloud-50 p-1">
                {(
                  [
                    { id: 'upload', label: 'Upload', icon: Upload },
                    { id: 'url', label: 'Image URL', icon: Link2 },
                    { id: 'preset', label: 'Presets', icon: Sparkles },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const selected = photoTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPhotoTab(item.id)}
                      data-testid={`room-photo-tab-${item.id}`}
                      className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-navy-900 text-neutral-0'
                          : 'text-slate-500 hover:text-navy-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {photoTab === 'upload' ? (
              <div className="mt-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(e) => void handlePhotoFileChange(e.target.files?.[0] ?? null)}
                  className="hidden"
                  id="room-photo-upload-input"
                />
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.files?.[0] ?? null;
                    void handlePhotoFileChange(dropped);
                  }}
                  className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-neutral-300 bg-cloud-50 px-5 py-7 text-center transition-colors hover:border-signal-500"
                >
                  <ImagePlus className="h-7 w-7 text-steel-600" />
                  <p className="mt-2.5 text-sm font-semibold text-navy-900">
                    {compressing
                      ? useVercelBlob
                        ? 'Uploading photo to Vercel Blob CDN…'
                        : 'Compressing photo for fast Redis loading…'
                      : 'Drag and drop a JPG, PNG, WebP, or AVIF room photo here'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {useVercelBlob
                      ? 'Up to 4 MB direct upload to Vercel Blob CDN (larger photos auto-optimize to 1600px WebP).'
                      : 'Auto-resized to max 960×640 (~45–90 KB WebP) and stored directly in Upstash Redis.'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={compressing}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Choose image file
                    </Button>
                    {draft.imageUrl ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDraft((prev) => ({ ...prev, imageUrl: '' }));
                          setCompressedMeta(null);
                        }}
                      >
                        Revert to preset
                      </Button>
                    ) : null}
                  </div>
                  {compressedMeta ? (
                    <p className="mt-3 font-lab text-xs font-semibold text-success">
                      ✓ {compressedMeta}
                    </p>
                  ) : isBlobHostedUrl(draft.imageUrl) ? (
                    <p className="mt-3 font-lab text-xs font-semibold text-success">
                      ✓ Hosted on Vercel Blob CDN
                    </p>
                  ) : draft.imageUrl.startsWith('data:image/') ? (
                    <p className="mt-3 font-lab text-xs font-semibold text-success">
                      ✓ Custom uploaded photo active (stored in Redis)
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {photoTab === 'url' ? (
              <div className="mt-4 space-y-2">
                <FieldLabel htmlFor="room-image-url">Direct image URL (https://...)</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="room-image-url"
                    type="url"
                    placeholder="https://images.unsplash.com/photo-..."
                    value={draft.imageUrl.startsWith('data:') ? '' : draft.imageUrl}
                    onChange={(e) => {
                      setCompressedMeta(null);
                      setDraft((prev) => ({ ...prev, imageUrl: e.target.value }));
                    }}
                  />
                  {draft.imageUrl ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDraft((prev) => ({ ...prev, imageUrl: '' }))}
                    >
                      Clear
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500">
                  If the external URL ever fails to load, the room automatically falls back to its
                  selected blueprint preset.
                </p>
              </div>
            ) : null}

            {photoTab === 'preset' ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {(
                  Object.entries(ROOM_PRESET_IMAGES) as Array<
                    [Room['imageVariant'], (typeof ROOM_PRESET_IMAGES)['focus']]
                  >
                ).map(([variant, meta]) => {
                  const selected = !draft.imageUrl && draft.imageVariant === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => {
                        setCompressedMeta(null);
                        setDraft((prev) => ({
                          ...prev,
                          imageVariant: variant,
                          imageUrl: '',
                        }));
                      }}
                      className={`overflow-hidden rounded-[12px] border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-signal-500 bg-signal-100/40 ring-2 ring-signal-500/40'
                          : 'border-neutral-200 bg-cloud-50 hover:border-navy-700'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full bg-navy-800">
                        <RoomImage
                          room={{ name: meta.label, imageVariant: variant }}
                          alt={meta.label}
                        />
                        {selected ? (
                          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-signal-500 text-ink">
                            <Check className="h-3 w-3" />
                          </span>
                        ) : null}
                      </div>
                      <div className="p-2">
                        <p className="truncate text-[11px] font-bold text-navy-900">{meta.label}</p>
                        <p className="truncate text-[10px] text-slate-500">{meta.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </section>

          {/* Section 2: Core Identity & Description */}
          <section className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
            <h2 className="text-base font-bold text-navy-900">Room Identity &amp; Hub</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Basic details shown across the catalog, room detail page, and booking wizard.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="room-edit-name">Room name *</FieldLabel>
                <Input
                  id="room-edit-name"
                  required
                  placeholder="e.g. Boardroom C · Nusantara"
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>

              <div>
                <FieldLabel htmlFor="room-edit-code">Room code *</FieldLabel>
                <Input
                  id="room-edit-code"
                  required
                  placeholder="e.g. MTG-KBS-06"
                  className="font-lab uppercase"
                  value={draft.code}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))
                  }
                />
              </div>

              <div>
                <FieldLabel htmlFor="room-edit-hub">Central Jakarta hub *</FieldLabel>
                <SelectNative
                  id="room-edit-hub"
                  value={draft.locationId}
                  onChange={(e) => setDraft((prev) => ({ ...prev, locationId: e.target.value }))}
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} — {loc.buildingName}
                    </option>
                  ))}
                </SelectNative>
              </div>

              <div>
                <FieldLabel htmlFor="room-edit-type">Room category</FieldLabel>
                <SelectNative
                  id="room-edit-type"
                  value={draft.type}
                  onChange={(e) => {
                    const nextType = e.target.value as RoomType;
                    setDraft((prev) => ({
                      ...prev,
                      type: nextType,
                      imageVariant: !isEditing
                        ? ROOM_TYPE_DEFAULT_VARIANT[nextType]
                        : prev.imageVariant,
                    }));
                  }}
                >
                  {(Object.entries(ROOM_TYPE_LABELS) as Array<[RoomType, string]>).map(
                    ([typeKey, label]) => (
                      <option key={typeKey} value={typeKey}>
                        {label}
                      </option>
                    ),
                  )}
                </SelectNative>
              </div>
            </div>

            <div className="mt-4">
              <FieldLabel htmlFor="room-edit-desc">Short description *</FieldLabel>
              <Textarea
                id="room-edit-desc"
                rows={3}
                required
                value={draft.description}
                onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Describe lighting, AV setup, views, and ideal use cases..."
              />
            </div>
          </section>

          {/* Section 3: Pricing, Capacity, Rating & Highlight Badge */}
          <section className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
            <h2 className="text-base font-bold text-navy-900">
              Pricing, Capacity &amp; Marketplace Rating
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              The 20% Virtual Office member discount calculates automatically from the standard
              hourly IDR rate.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <FieldLabel htmlFor="room-edit-rate">Hourly rate (IDR) *</FieldLabel>
                <Input
                  id="room-edit-rate"
                  type="number"
                  min={50000}
                  step={5000}
                  required
                  className="font-lab"
                  value={draft.hourlyRateIdr}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hourlyRateIdr: Number(e.target.value) || 0,
                    }))
                  }
                />
                <p className="mt-1 font-lab text-[11px] text-steel-600">
                  Member: {formatIDR(memberPreviewRate)}/h
                </p>
              </div>

              <div>
                <FieldLabel htmlFor="room-edit-cap">Capacity (pax) *</FieldLabel>
                <Input
                  id="room-edit-cap"
                  type="number"
                  min={1}
                  max={200}
                  required
                  className="font-lab"
                  value={draft.capacity}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, capacity: Number(e.target.value) || 1 }))
                  }
                />
              </div>

              <div>
                <FieldLabel htmlFor="room-edit-rating">Rating (1.0–5.0)</FieldLabel>
                <Input
                  id="room-edit-rating"
                  type="number"
                  min={1}
                  max={5}
                  step={0.1}
                  required
                  className="font-lab"
                  value={draft.rating}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      rating: Math.min(5, Math.max(1, Number(e.target.value) || 1)),
                    }))
                  }
                />
              </div>

              <div>
                <FieldLabel htmlFor="room-edit-reviews">Review count</FieldLabel>
                <Input
                  id="room-edit-reviews"
                  type="number"
                  min={0}
                  max={9999}
                  required
                  className="font-lab"
                  value={draft.reviewCount}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      reviewCount: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>
            </div>

            <div className="mt-5">
              <FieldLabel htmlFor="room-edit-badge">Highlight badge (optional)</FieldLabel>
              <Input
                id="room-edit-badge"
                placeholder="e.g. Most Booked, Executive Suite, Skyline View"
                maxLength={40}
                value={draft.featuredBadge}
                onChange={(e) => setDraft((prev) => ({ ...prev, featuredBadge: e.target.value }))}
              />
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {BADGE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, featuredBadge: preset }))}
                    className="rounded-full border border-neutral-200 bg-cloud-50 px-2.5 py-0.5 text-[11px] font-semibold text-navy-900 hover:border-signal-500 hover:bg-signal-100 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
                {draft.featuredBadge ? (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, featuredBadge: '' }))}
                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:text-navy-900 cursor-pointer"
                  >
                    Clear badge
                  </button>
                ) : null}
              </div>
            </div>
          </section>

          {/* Section 4: Amenities & Equipment */}
          <section className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-navy-900">
                  Amenities &amp; Equipment ({draft.amenities.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Displayed on `/rooms` cards and the room specifications page.
                </p>
              </div>
            </div>

            {draft.amenities.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {draft.amenities.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-navy-800/20 bg-cloud-50 px-3 py-1 text-xs font-semibold text-navy-900"
                  >
                    {item}
                    <button
                      type="button"
                      aria-label={`Remove ${item}`}
                      onClick={() => handleToggleAmenity(item)}
                      className="rounded-full p-0.5 text-neutral-500 hover:bg-mist-100 hover:text-danger cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs font-semibold text-danger">
                Add at least one amenity before saving.
              </p>
            )}

            <div className="mt-4 flex gap-2">
              <Input
                placeholder="Add custom amenity (e.g. Espresso Bar, Dual Whiteboard)..."
                value={customAmenity}
                onChange={(e) => setCustomAmenity(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomAmenity();
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddCustomAmenity}>
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {COMMON_ROOM_AMENITIES.filter((a) => !draft.amenities.includes(a)).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleToggleAmenity(item)}
                  className="rounded-full border border-neutral-200 bg-cloud-50 px-2.5 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:border-signal-500 hover:text-navy-900 cursor-pointer"
                >
                  + {item}
                </button>
              ))}
            </div>
          </section>

          {/* Section 5: Danger Zone (Edit mode only) */}
          {isEditing ? (
            <section className="rounded-[22px] border border-danger/30 bg-neutral-0 p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-danger">Remove room from inventory</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Permanently deletes this room from Redis (and cleans up its Vercel Blob photo).
                    To hide it temporarily instead, toggle <strong>Bookable live</strong> off.
                  </p>
                </div>

                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={deleting}
                      onClick={() => void handleDelete()}
                      data-testid="room-editor-confirm-delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deleting ? 'Removing…' : 'Confirm delete'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Keep room
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="border-danger/40 text-danger hover:bg-danger/10 hover:text-danger"
                    onClick={() => setConfirmDelete(true)}
                    data-testid="room-editor-delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete room
                  </Button>
                )}
              </div>
            </section>
          ) : null}
        </div>

        {/* Right Column: Sticky Live Public Card Preview & Publishing */}
        <aside className="space-y-5 lg:sticky lg:top-22 lg:col-span-4">
          {/* Publishing Controls */}
          <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-5">
            <p className="font-lab text-[11px] font-bold uppercase tracking-wider text-steel-600">
              PUBLISHING STATUS
            </p>
            <div className="mt-3 flex items-center justify-between rounded-[14px] border border-neutral-200 bg-cloud-50 px-4 py-3">
              <div>
                <p className="text-sm font-bold text-navy-900">Bookable live</p>
                <p className="text-xs text-slate-500">
                  {draft.active ? 'Visible on /rooms & /book' : 'Hidden from public catalog'}
                </p>
              </div>
              <Switch
                checked={draft.active}
                onCheckedChange={(checked) => setDraft((prev) => ({ ...prev, active: checked }))}
                aria-label="Room bookable live status"
              />
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full"
                disabled={saving || deleting || compressing}
              >
                <Save className="h-4 w-4" />
                {saving
                  ? 'Saving to Redis…'
                  : isEditing
                    ? 'Save room changes'
                    : 'Create & publish room'}
              </Button>
              <Button variant="outline" size="sm" className="w-full" asChild>
                <Link href="/admin/rooms">Cancel &amp; return</Link>
              </Button>
            </div>
          </div>

          {/* Exact Live /rooms Card Preview */}
          <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="font-lab text-[11px] font-bold uppercase tracking-wider text-steel-600">
                LIVE /ROOMS CARD PREVIEW
              </span>
              <span className="font-lab text-[10px] text-slate-500">Real-time</span>
            </div>

            <div className="overflow-hidden rounded-[18px] border border-neutral-200 bg-neutral-0">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-navy-800">
                <RoomImage
                  room={{
                    name: draft.name || 'New Room',
                    imageVariant: draft.imageVariant,
                    imageUrl: draft.imageUrl || undefined,
                  }}
                  alt={draft.name || 'Room preview'}
                />
                <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-line-400/60 bg-navy-950/90 px-2.5 py-0.5 font-lab text-[10px] font-bold text-signal-500">
                    {draft.code || 'MTG-NEW'}
                  </span>
                  {draft.featuredBadge.trim() ? (
                    <span className="rounded-full bg-signal-500 px-2.5 py-0.5 text-[10px] font-bold text-ink">
                      {draft.featuredBadge.trim()}
                    </span>
                  ) : null}
                </div>
                <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-line-400/50 bg-navy-950/90 px-2.5 py-0.5 font-lab text-[10px] font-bold text-neutral-0">
                  <Star className="h-3 w-3 fill-signal-500 text-signal-500" />
                  {Number(draft.rating || 4.8).toFixed(1)}
                  <span className="text-neutral-300">({draft.reviewCount || 0})</span>
                </div>
              </div>

              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-steel-600">
                      <MapPin className="h-3 w-3" />
                      {activeLocation?.name ?? 'Central Jakarta'}
                    </p>
                    <p className="mt-0.5 truncate text-base font-bold text-navy-900">
                      {draft.name || 'Untitled Meeting Room'}
                    </p>
                  </div>
                  <Badge variant="neutral" className="shrink-0 text-[11px]">
                    <Users className="h-3 w-3" />
                    {draft.capacity || 0} pax
                  </Badge>
                </div>

                <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                  {draft.description || 'Add a short description for guests.'}
                </p>

                <div className="mt-3 flex flex-wrap gap-1">
                  {draft.amenities.slice(0, 3).map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-neutral-200 bg-cloud-50 px-2 py-0.5 text-[10px] font-medium text-navy-900"
                    >
                      {item}
                    </span>
                  ))}
                </div>

                <div className="mt-4 border-t border-neutral-200 pt-3">
                  <span className="font-lab text-base font-extrabold text-navy-900">
                    {formatIDR(Math.max(0, draft.hourlyRateIdr || 0))}
                  </span>
                  <span className="font-lab text-xs text-slate-500">/hour</span>
                  <p className="font-lab text-[11px] text-steel-600">
                    Member rate: {formatIDR(memberPreviewRate)}/h (-20%)
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </form>
  );
}

