'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { PersonSelector } from '@/components/viam/PersonSelector';
import { personService } from '@/services/viam/persons';
import type { OrganizationalPerson } from '@/types/viam/person';

interface SponsorData {
  sponsorPersonId: number | null;
  position: string;
  authorityLevel: string;
  responsibilities: string[];
  resourceCommitment: string;
  reportingCycle: string;
  notes: string;
}

interface Step2SponsorProps {
  onComplete: (data: SponsorData & {
    completed: boolean;
  }) => void | Promise<void>;
  initialData?: Partial<SponsorData> & {
    sponsor?: string | number;
    sponsorName?: string;
  };
}

const responsibilities = [
  ['strategy', 'حمایت راهبردی از استقرار IAM'],
  ['resources', 'تأمین منابع مالی و انسانی'],
  ['coordination', 'رفع موانع بین‌واحدی'],
  ['oversight', 'نظارت بر عملکرد واحد IAM'],
  ['committee', 'حمایت از تصمیمات کمیته IAM'],
];

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

export function Step2Sponsor({
  onComplete,
  initialData,
}: Step2SponsorProps) {
  const { user } = useAuthStore();

  const [form, setForm] = useState<SponsorData>({
    sponsorPersonId: initialData?.sponsorPersonId ?? null,
    position: initialData?.position || '',
    authorityLevel: initialData?.authorityLevel || '',
    responsibilities: initialData?.responsibilities || [],
    resourceCommitment: initialData?.resourceCommitment || '',
    reportingCycle: initialData?.reportingCycle || '',
    notes: initialData?.notes || '',
  });

  const [selected, setSelected] =
    useState<OrganizationalPerson | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [retry, setRetry] = useState(0);

  const organizationId = user?.organization_id;

  useEffect(() => {
    const controller = new AbortController();
    const id = initialData?.sponsorPersonId;

    setSelected(null);
    setForm(prev => ({
      ...prev,
      sponsorPersonId: id ?? null,
    }));
    setLoadError('');

    if (!id) {
      setLoading(false);
      return;
    }

    setLoading(true);

    personService.retrieve(id, controller.signal)
      .then(person => {
        if (controller.signal.aborted) return;

        if (
          person.organization !== organizationId ||
          !person.is_active ||
          person.affiliation_type !== 'internal'
        ) {
          throw new Error('Invalid sponsor');
        }

        setSelected(person);
        setForm(prev => ({
          ...prev,
          sponsorPersonId: person.id,
          position: person.position,
        }));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoadError(
            'حامی قبلی در دسترس نیست؛ شخص معتبر دیگری انتخاب کنید.'
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [organizationId, initialData?.sponsorPersonId, retry]);

  function selectSponsor(person: OrganizationalPerson | null) {
    setSelected(person);
    setLoadError('');
    setFormError('');

    setForm(prev => ({
      ...prev,
      sponsorPersonId: person?.id ?? null,
      position: person?.position ?? '',
    }));
  }

  function update<K extends keyof SponsorData>(
    key: K,
    value: SponsorData[K]
  ) {
    setForm(prev => ({ ...prev, [key]: value }));
    setFormError('');
  }

  function toggle(value: string) {
    setForm(prev => ({
      ...prev,
      responsibilities: prev.responsibilities.includes(value)
        ? prev.responsibilities.filter(item => item !== value)
        : [...prev.responsibilities, value],
    }));
    setFormError('');
  }

  const valid = Boolean(
    selected &&
    selected.is_active &&
    selected.affiliation_type === 'internal' &&
    selected.organization === organizationId &&
    form.sponsorPersonId === selected.id &&
    form.position.trim() &&
    form.authorityLevel &&
    form.responsibilities.length &&
    form.resourceCommitment &&
    form.reportingCycle
  );

  async function handleSubmit() {
    if (submitting) return;

    if (!valid) {
      setFormError('تمام اطلاعات الزامی را تکمیل کنید.');
      return;
    }

    setSubmitting(true);

    try {
      await onComplete({
        ...form,
        position: form.position.trim(),
        notes: form.notes.trim(),
        completed: true,
      });
    } catch {
      setFormError('ذخیره اطلاعات ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-6">

      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
        <h3 className="font-bold text-emerald-900">
          تعیین حامی اجرایی سازمان
        </h3>
        <p className="mt-2 text-sm leading-7 text-emerald-800">
          حامی اجرایی مسئول حمایت مدیریتی، تأمین منابع
          و رفع موانع استقرار نظام مدیریت دارایی‌های نامشهود است.
        </p>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError}
          <button
            type="button"
            onClick={() => setRetry(n => n + 1)}
            className="mr-3 font-bold underline"
          >
            تلاش مجدد
          </button>
        </div>
      )}

      <fieldset disabled={submitting} className="space-y-6">

        <section className="space-y-4 rounded-2xl border border-slate-200 p-5">

          <h4 className="font-bold text-slate-800">
            ۱. هویت و جایگاه سازمانی
          </h4>

          {initialData?.sponsor &&
           !initialData?.sponsorPersonId &&
           !selected && (
            <div className="rounded-xl bg-amber-50 p-4 text-sm leading-7 text-amber-800">
              اطلاعات حامی قبلی با ساختار قدیمی ثبت شده است.
              لطفاً هویت سازمانی او را انتخاب یا معرفی کنید.
              {initialData.sponsorName && (
                <p>حامی قبلی: {initialData.sponsorName}</p>
              )}
            </div>
          )}

          <PersonSelector
            label="حامی اجرایی سازمان *"
            value={selected}
            onChange={selectSponsor}
            internalOnly
            disabled={loading || submitting}
          />

          {selected && (
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">
                سمت ثبت‌شده در رجیستری اشخاص
              </p>
              <p className="mt-2 text-sm font-bold text-slate-800">
                {selected.position}
              </p>
            </div>
          )}

          <label className="block space-y-2 text-sm font-medium">
            <span>سطح اختیارات *</span>
            <select
              value={form.authorityLevel}
              onChange={e => update('authorityLevel', e.target.value)}
              className={fieldClass}
            >
              <option value="">انتخاب کنید</option>
              <option value="executive">مدیریت عالی سازمان</option>
              <option value="deputy">معاونت سازمان</option>
              <option value="delegated">مدیر دارای اختیار تفویض‌شده</option>
            </select>
          </label>

        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 p-5">

          <h4 className="font-bold text-slate-800">
            ۲. مسئولیت‌های حامی اجرایی *
          </h4>

          <div className="grid gap-3 sm:grid-cols-2">
            {responsibilities.map(([value, label]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm ${
                  form.responsibilities.includes(value)
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <input
                  type="checkbox"
                  checked={form.responsibilities.includes(value)}
                  onChange={() => toggle(value)}
                  className="h-4 w-4 accent-emerald-600"
                />
                {label}
              </label>
            ))}
          </div>

        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 p-5">

          <h4 className="font-bold text-slate-800">
            ۳. تعهدات و نظام گزارش‌دهی
          </h4>

          <label className="block space-y-2 text-sm font-medium">
            <span>وضعیت تعهد تأمین منابع *</span>
            <select
              value={form.resourceCommitment}
              onChange={e => update('resourceCommitment', e.target.value)}
              className={fieldClass}
            >
              <option value="">انتخاب کنید</option>
              <option value="approved">تأیید شده</option>
              <option value="conditional">مشروط به تصویب</option>
              <option value="pending">در انتظار بررسی</option>
            </select>
          </label>

          {form.resourceCommitment &&
           form.resourceCommitment !== 'approved' && (
            <div className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-800">
              تعهد تأمین منابع هنوز قطعی نشده است و باید
              در تصمیم‌گیری‌های بعدی مورد توجه قرار گیرد.
            </div>
          )}

          <label className="block space-y-2 text-sm font-medium">
            <span>دوره گزارش‌دهی *</span>
            <select
              value={form.reportingCycle}
              onChange={e => update('reportingCycle', e.target.value)}
              className={fieldClass}
            >
              <option value="">انتخاب کنید</option>
              <option value="monthly">ماهانه</option>
              <option value="quarterly">فصلی</option>
              <option value="semiannual">شش‌ماهه</option>
            </select>
          </label>

          <label className="block space-y-2 text-sm font-medium">
            <span>توضیحات تکمیلی</span>
            <textarea
              value={form.notes}
              maxLength={4000}
              onChange={e => update('notes', e.target.value)}
              rows={4}
              placeholder="حدود اختیارات، تعهدات و ملاحظات سازمانی..."
              className={fieldClass}
            />
          </label>

        </section>

      </fieldset>

      <p className="text-xs leading-6 text-slate-500">
        سمت، اختیارات و تعهدات بر اساس اطلاعات اعلام‌شده
        توسط مدیر سازمان ثبت می‌شوند و به معنای تأیید مستقل
        حکم یا ابلاغ رسمی نیستند.
      </p>

      {formError && (
        <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {formError}
        </div>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!valid || submitting || loading || !!loadError}
        className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting
          ? 'در حال ذخیره اطلاعات...'
          : 'ثبت حامی اجرایی و ادامه'}
      </button>

    </div>
  );
}
