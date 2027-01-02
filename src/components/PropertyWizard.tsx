import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ImagePlus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authFetch } from '../lib/firebase';
import type { AmenityItem, LocationItem, PropertyCategory, PropertySummary } from '../types';
import { SafeImage } from './SafeImage';
import { LocalizedContent, useTranslation } from '../context/LocaleContext';

interface PropertyWizardProps {
  initialProperty?: PropertySummary | null;
  isAdmin?: boolean;
  onSuccess: (prop: PropertySummary) => void;
  onCancel?: () => void;
}

const STEPS = [
  'Basic Info',
  'Location',
  'Property Details',
  'Amenities',
  'Images',
  'Contact',
  'Preview & Submit',
];

export function PropertyWizard({ initialProperty, isAdmin = false, onSuccess, onCancel }: PropertyWizardProps) {
  const { user, notify } = useAuth();
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<PropertyCategory[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [amenities, setAmenities] = useState<AmenityItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form state
  const [title, setTitle] = useState(initialProperty?.title || '');
  const [categoryId, setCategoryId] = useState(initialProperty?.categoryId || 0);
  const [listingType, setListingType] = useState<'sale' | 'rent' | 'commercial'>(
    (initialProperty?.listingType as 'sale' | 'rent' | 'commercial') || 'sale',
  );
  const [description, setDescription] = useState(initialProperty?.description || '');

  const [locationId, setLocationId] = useState(initialProperty?.locationId || 0);
  const [address, setAddress] = useState(initialProperty?.address || '');
  const [latitude, setLatitude] = useState(initialProperty?.latitude || '');
  const [longitude, setLongitude] = useState(initialProperty?.longitude || '');

  const [price, setPrice] = useState(initialProperty?.price ? String(Number(initialProperty.price)) : '');
  const [currency, setCurrency] = useState(initialProperty?.currency || 'USD');
  const [area, setArea] = useState(initialProperty?.area ? String(Number(initialProperty.area)) : '');
  const [areaUnit, setAreaUnit] = useState(initialProperty?.areaUnit || 'sq ft');
  const [bedrooms, setBedrooms] = useState(String(initialProperty?.bedrooms ?? 3));
  const [bathrooms, setBathrooms] = useState(String(initialProperty?.bathrooms ?? 2));
  const [kitchens, setKitchens] = useState(String(initialProperty?.kitchens ?? 1));
  const [floors, setFloors] = useState(String(initialProperty?.floors ?? 1));
  const [constructionYear, setConstructionYear] = useState(
    initialProperty?.constructionYear ? String(initialProperty.constructionYear) : '',
  );
  const [furnishingStatus, setFurnishingStatus] = useState<'furnished' | 'semi_furnished' | 'unfurnished'>(
    (initialProperty?.furnishingStatus as 'furnished' | 'semi_furnished' | 'unfurnished') || 'unfurnished',
  );

  const [amenityIds, setAmenityIds] = useState<number[]>(
    initialProperty?.amenities?.map((a) => a.id) || [],
  );

  const [images, setImages] = useState<Array<{ url: string; caption: string; isCover: boolean }>>(
    initialProperty?.images?.map((i) => ({
      url: i.url,
      caption: i.caption || '',
      isCover: i.isCover,
    })) || [],
  );
  const [imageUrlInput, setImageUrlInput] = useState('');

  const [contactName, setContactName] = useState(initialProperty?.contactName || user?.fullName || '');
  const [contactPhone, setContactPhone] = useState(initialProperty?.contactPhone || user?.phone || '');
  const [contactEmail, setContactEmail] = useState(initialProperty?.contactEmail || user?.email || '');
  const [status, setStatus] = useState(initialProperty?.status || (isAdmin ? 'active' : 'pending'));

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/categories').then((r) => r.json()),
      fetch('/api/locations').then((r) => r.json()),
      fetch('/api/amenities').then((r) => r.json()),
    ]).then(([c, l, a]) => {
      if (!active) return;
      const cats = c.categories || [];
      const locs = l.locations || [];
      setCategories(cats);
      setLocations(locs);
      setAmenities(a.amenities || []);
      if (cats[0]) setCategoryId((prev) => prev || cats[0].id);
      if (locs[0]) setLocationId((prev) => prev || locs[0].id);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleAmenity = (id: number) => {
    setAmenityIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 6)) {
        const formData = new FormData();
        formData.append('image', file);
        const res = await authFetch('/api/uploads/image', { method: 'POST', body: formData });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          notify(data.error || `Failed to upload ${file.name}.`, 'error');
          continue;
        }
        setImages((prev) => [
          ...prev,
          { url: data.url, caption: file.name.replace(/\.[^.]+$/, ''), isCover: prev.length === 0 },
        ]);
      }
      notify('Image uploaded successfully.', 'success');
    } catch {
      notify('Unable to upload image.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const addImageByUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, { url: trimmed, caption: '', isCover: prev.length === 0 }]);
    setImageUrlInput('');
  };

  const handleSubmit = async (submitStatus?: string) => {
    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        categoryId: Number(categoryId),
        locationId: Number(locationId),
        listingType,
        status: submitStatus || status,
        price: Number(price),
        currency,
        area: Number(area),
        areaUnit,
        bedrooms: Number(bedrooms) || 0,
        bathrooms: Number(bathrooms) || 0,
        kitchens: Number(kitchens) || 0,
        floors: Number(floors) || 1,
        constructionYear: constructionYear ? Number(constructionYear) : null,
        furnishingStatus,
        address,
        latitude: latitude ? Number(latitude) : null,
        longitude: longitude ? Number(longitude) : null,
        contactName,
        contactPhone,
        contactEmail,
        amenityIds,
        images,
      };
      const url = initialProperty ? `/api/properties/${initialProperty.id}` : '/api/properties';
      const method = initialProperty ? 'PUT' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || 'Please review required fields before submitting.', 'error');
        return;
      }
      notify(
        initialProperty
          ? 'Property listing updated.'
          : isAdmin
            ? 'Property published.'
            : 'Property submitted for admin approval.',
        'success',
      );
      onSuccess(data.property);
    } catch {
      notify('Unable to save property listing.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const canAdvance = () => {
    if (step === 0) return title.trim().length >= 4 && description.trim().length >= 20 && categoryId > 0;
    if (step === 1) return locationId > 0 && address.trim().length >= 5;
    if (step === 2) return Number(price) > 0 && Number(area) > 0;
    return true;
  };

  return (
    <LocalizedContent>
    <div className="rounded-lg border border-[#EAEAEA] bg-[#FFFFFF] p-4 sm:p-6">
      {/* Stepper — horizontal scroll on mobile, wrap on desktop */}
      <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-3 border-b border-[#EAEAEA] sm:flex-wrap sm:overflow-visible">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => idx <= step && setStep(idx)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              idx === step
                ? 'bg-[#111111] text-[#E4C76B]'
                : idx < step
                  ? 'bg-[#219653]/10 text-[#219653]'
                  : 'bg-[#F8F8F6] text-[#777777]'
            }`}
          >
            {idx < step ? <Check className="h-3 w-3" /> : <span>{idx + 1}.</span>}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Step 1: Basic Info */}
      {step === 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#111111]">Step 1: Basic Information</h3>
          <label className="block">
            <span className="text-xs font-semibold text-[#111111]">Property Title *</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sunlit Limestone Courtyard Residence"
              className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Category *</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{t(c.name)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Listing Type *</span>
              <select
                value={listingType}
                onChange={(e) => setListingType(e.target.value as 'sale' | 'rent' | 'commercial')}
                className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm"
              >
                <option value="sale">For Sale</option>
                <option value="rent">For Rent</option>
                <option value="commercial">Commercial</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#111111]">Description * (minimum 20 characters)</span>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Highlight architecture, layout, finishes, surrounding amenities, and lease/sale terms..."
              className="mt-1.5 w-full rounded-md border border-[#EAEAEA] p-3 text-sm"
            />
          </label>
        </div>
      )}

      {/* Step 2: Location */}
      {step === 1 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#111111]">Step 2: Location & Coordinates</h3>
          <label className="block">
            <span className="text-xs font-semibold text-[#111111]">City / Neighborhood *</span>
            <select
              value={locationId}
              onChange={(e) => setLocationId(Number(e.target.value))}
              className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.neighborhood ? `${l.neighborhood}, ${l.city}, ${l.country}` : `${l.city}, ${l.country}`}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#111111]">Full Street Address *</span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="412 Cedar Ridge Terrace, Austin, TX"
              className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Latitude (optional)</span>
              <input type="text" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="30.2969" className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-mono" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Longitude (optional)</span>
              <input type="text" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="-97.8016" className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm font-mono" />
            </label>
          </div>
        </div>
      )}

      {/* Step 3: Property Details */}
      {step === 2 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#111111]">Step 3: Pricing & Specifications</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#111111]">Price *</span>
              <input type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Currency</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm">
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Total Area *</span>
              <input type="number" min={1} value={area} onChange={(e) => setArea(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Area Unit</span>
              <select value={areaUnit} onChange={(e) => setAreaUnit(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm">
                <option value="sq ft">sq ft</option>
                <option value="sq m">sq m</option>
                <option value="marla">marla</option>
                <option value="kanal">kanal</option>
                <option value="acres">acres</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Year Built</span>
              <input type="number" value={constructionYear} onChange={(e) => setConstructionYear(e.target.value)} placeholder="2024" className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Furnishing</span>
              <select value={furnishingStatus} onChange={(e) => setFurnishingStatus(e.target.value as 'furnished' | 'semi_furnished' | 'unfurnished')} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm">
                <option value="unfurnished">Unfurnished</option>
                <option value="semi_furnished">Semi-Furnished</option>
                <option value="furnished">Furnished</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 sm:grid-cols-4">
            <label className="block"><span className="text-xs font-semibold text-[#111111]">Bedrooms</span><input type="number" min={0} value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" /></label>
            <label className="block"><span className="text-xs font-semibold text-[#111111]">Bathrooms</span><input type="number" min={0} value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" /></label>
            <label className="block"><span className="text-xs font-semibold text-[#111111]">Kitchens</span><input type="number" min={0} value={kitchens} onChange={(e) => setKitchens(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" /></label>
            <label className="block"><span className="text-xs font-semibold text-[#111111]">Floors</span><input type="number" min={1} value={floors} onChange={(e) => setFloors(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm tabular-nums" /></label>
          </div>
        </div>
      )}

      {/* Step 4: Amenities */}
      {step === 3 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#111111]">Step 4: Select Amenities</h3>
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-3">
            {amenities.map((am) => {
              const checked = amenityIds.includes(am.id);
              return (
                <label
                  key={am.id}
                  className={`flex items-center gap-2.5 rounded-md border p-3 text-sm cursor-pointer transition-colors ${
                    checked ? 'border-[#111111] bg-[#111111]/5 font-semibold text-[#111111]' : 'border-[#EAEAEA] text-[#111111]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAmenity(am.id)}
                    className="h-4 w-4 accent-[#111111]"
                  />
                  <span>{am.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 5: Images */}
      {step === 4 && (
        <div className="space-y-5">
          <h3 className="text-lg font-bold text-[#111111]">Step 5: Upload Property Images</h3>
          <div className="rounded-lg border-2 border-dashed border-[#EAEAEA] bg-[#F8F8F6] p-6 text-center">
            <Upload className="mx-auto h-7 w-7 text-[#252525]" />
            <p className="mt-2 text-sm font-medium text-[#111111]">
              JPEG, PNG, or WebP up to 5 MB each
            </p>
            <label className="mt-3 inline-flex items-center gap-2 rounded-md bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#252525] cursor-pointer">
              <ImagePlus className="h-4 w-4" />
              {uploading ? 'Uploading...' : 'Select Image Files'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                disabled={uploading}
                onChange={(e) => void handleFileUpload(e.target.files)}
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              placeholder="Or paste an image URL (https://...)"
              className="w-full sm:flex-1 rounded-md border border-[#EAEAEA] px-3 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={addImageByUrl}
              className="w-full sm:w-auto shrink-0 rounded-md border border-[#111111] px-4 py-2.5 text-xs font-semibold text-[#111111] hover:bg-[#F8F8F6] cursor-pointer"
            >
              Add URL
            </button>
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2 sm:grid-cols-3">
              {images.map((img, idx) => (
                <div key={idx} className="overflow-hidden rounded-md border border-[#EAEAEA] bg-white">
                  <div className="relative aspect-[4/3]">
                    <SafeImage src={img.url} alt={`Upload ${idx + 1}`} className="h-full w-full object-cover" />
                    {img.isCover && (
                      <span className="absolute left-2 top-2 rounded-sm bg-[#C9A227] px-2 py-0.5 text-[10px] font-bold text-[#111111] font-bold">
                        Cover
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2">
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.map((x, i) => ({ ...x, isCover: i === idx })))}
                      className="text-xs font-semibold text-[#111111] hover:text-[#8C6D11] cursor-pointer"
                    >
                      {img.isCover ? 'Cover Image' : 'Set Cover'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove image ${idx + 1}`}
                      className="text-[#DC3545] hover:opacity-80 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 6: Contact */}
      {step === 5 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#111111]">Step 6: Contact Details</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Contact / Agent Name</span>
              <input type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Phone / WhatsApp</span>
              <input type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#111111]">Email Address</span>
            <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] px-3 py-2 text-sm" />
          </label>
          {isAdmin && (
            <label className="block">
              <span className="text-xs font-semibold text-[#111111]">Publishing Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#EAEAEA] bg-white px-3 py-2 text-sm">
                <option value="active">Active (Live)</option>
                <option value="pending">Pending Review</option>
                <option value="draft">Draft</option>
                <option value="sold">Sold</option>
                <option value="rented">Rented</option>
              </select>
            </label>
          )}
        </div>
      )}

      {/* Step 7: Preview & Submit */}
      {step === 6 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#111111]">Step 7: Preview & Submit</h3>
          <div className="rounded-lg border border-[#EAEAEA] bg-[#F8F8F6] p-5 space-y-2 text-sm">
            <p className="text-lg font-bold text-[#111111]">{title || 'Untitled Property'}</p>
            <p className="text-[#777777]">{address}</p>
            <p className="font-semibold text-[#111111] tabular-nums">
              {currency} {Number(price || 0).toLocaleString()} · {area} {areaUnit} · {listingType.toUpperCase()}
            </p>
            <p className="text-[#111111] tabular-nums">
              {bedrooms} Bedrooms · {bathrooms} Bathrooms · {kitchens} Kitchens · {floors} Floor(s)
            </p>
            <p className="text-[#777777] text-xs pt-2">
              {images.length} image(s) attached · {amenityIds.length} amenity(ies) selected
            </p>
            {!isAdmin && (
              <p className="pt-2 text-xs text-[#252525]">
                Submitted listings enter the Pending Approval queue for administrator review before appearing publicly.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[#EAEAEA] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1 rounded-md border border-[#EAEAEA] px-4 py-2.5 text-xs font-semibold text-[#111111] hover:bg-[#F8F8F6] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" /> Back
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md px-3 py-2.5 text-xs font-semibold text-[#777777] hover:text-[#111111] cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={!canAdvance()}
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1 rounded-md bg-[#111111] px-5 py-2.5 text-xs font-semibold text-[#E4C76B] hover:bg-[#252525] disabled:opacity-40 cursor-pointer"
            >
              Continue <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit('draft')}
                className="w-full sm:w-auto rounded-md border border-[#111111] px-4 py-2.5 text-xs font-semibold text-[#111111] hover:bg-[#F8F8F6] disabled:opacity-50 cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(isAdmin ? status : 'pending')}
                className="w-full sm:w-auto rounded-md bg-[#C9A227] px-5 py-2.5 text-xs font-bold text-[#111111] hover:bg-[#E4C76B] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Submitting...' : initialProperty ? 'Save Changes' : 'Submit Listing'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
    </LocalizedContent>
  );
}
