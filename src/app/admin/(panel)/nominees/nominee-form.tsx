import { NomineeAvatar } from '@/components/nominee-avatar';

import { saveNominee } from '../../actions';

export interface NomineeFormValues {
  id?: string;
  category_id?: number;
  name?: string;
  organisation?: string | null;
  bio_en?: string | null;
  bio_fr?: string | null;
  image_id?: string | null;
}

export function NomineeForm({
  categories,
  values = {},
  disabled,
}: {
  categories: { id: number; label_en: string; group_key: string }[];
  values?: NomineeFormValues;
  disabled?: boolean;
}) {
  return (
    <form action={saveNominee} className="space-y-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <fieldset disabled={disabled} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="category_id">Category *</label>
            <select id="category_id" name="category_id" required defaultValue={values.category_id ?? ''} className="field">
              <option value="" disabled>Choose…</option>
              <optgroup label="Education">
                {categories.filter((c) => c.group_key === 'education').map((c) => <option key={c.id} value={c.id}>{c.label_en}</option>)}
              </optgroup>
              <optgroup label="Social Wellbeing">
                {categories.filter((c) => c.group_key === 'social').map((c) => <option key={c.id} value={c.id}>{c.label_en}</option>)}
              </optgroup>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="name">Name *</label>
            <input id="name" name="name" required minLength={2} maxLength={160} defaultValue={values.name ?? ''} className="field" />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="organisation">School / organisation / town</label>
            <input id="organisation" name="organisation" maxLength={160} defaultValue={values.organisation ?? ''} className="field" />
          </div>
          <div>
            <label className="field-label" htmlFor="bio_en">Profile (English)</label>
            <textarea id="bio_en" name="bio_en" maxLength={3000} defaultValue={values.bio_en ?? ''} className="field min-h-32" />
          </div>
          <div>
            <label className="field-label" htmlFor="bio_fr">Profil (Français)</label>
            <textarea id="bio_fr" name="bio_fr" maxLength={3000} defaultValue={values.bio_fr ?? ''} className="field min-h-32" />
          </div>
        </div>
        <div className="flex items-center gap-4">
          {values.name && <NomineeAvatar name={values.name} imageId={values.image_id ?? null} className="h-16 w-16 text-lg" />}
          <div className="flex-1">
            <label className="field-label" htmlFor="photo">Photo (JPEG, PNG or WebP, max 2 MB, square works best)</label>
            <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="field !py-2 text-sm" />
          </div>
        </div>
        <button className="btn btn-ink">{values.id ? 'Save changes' : 'Add nominee'}</button>
      </fieldset>
    </form>
  );
}
