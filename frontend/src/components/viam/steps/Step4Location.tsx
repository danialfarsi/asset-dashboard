'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';

type PlacementData = {
  location: string;
  independence: string;
  reportingAuthority: string;
  customLocation: string;
  notes: string;
};

type Recommendation = {
  engine_version: string;
  governance_model: string;
  governance_label: string;
  location: string;
  independence: string;
  reportingAuthority: string;
  reasons: string[];
  risks: string[];
};

interface Props {
  onComplete: (
    data: Record<string, unknown>
  ) => void | Promise<void>;
  initialData?: Partial<PlacementData>;
}

const locations = [
  {
    value: 'ceo',
    label: 'مدیریت عالی سازمان',
    description: 'راهبری مستقیم و هماهنگی فرابخشی',
  },
  {
    value: 'strategy',
    label: 'راهبرد و توسعه سازمانی',
    description: 'همسویی با برنامه‌های راهبردی',
  },
  {
    value: 'tech',
    label: 'فناوری، نوآوری و کیفیت',
    description: 'توسعه قابلیت‌ها و دارایی‌های فناورانه',
  },
  {
    value: 'research',
    label: 'پژوهش و مدیریت دانش',
    description: 'مدیریت دانش و دستاوردهای پژوهشی',
  },
  {
    value: 'committee',
    label: 'کمیته راهبری',
    description: 'راهبری جمعی و فرابخشی',
  },
  {
    value: 'other',
    label: 'سایر جایگاه‌های سازمانی',
    description: 'تعریف جایگاه متناسب با سازمان',
  },
];

const independenceOptions = [
  {
    value: 'independent',
    label: 'مستقل',
    description: 'اجرای مستقل فرآیندهای مصوب',
  },
  {
    value: 'semi',
    label: 'نیمه‌مستقل',
    description: 'استقلال اجرایی با تأیید تصمیمات کلیدی',
  },
  {
    value: 'dependent',
    label: 'وابسته',
    description: 'اجرا تحت نظارت مرجع بالادستی',
  },
];

const reportingOptions = [
  { value: 'executive', label: 'مدیریت عالی سازمان' },
  { value: 'sponsor', label: 'حامی اجرایی' },
  { value: 'committee', label: 'کمیته راهبری' },
  { value: 'host', label: 'مرجع راهبری منتخب' },
];

export function Step4Location({
  onComplete,
  initialData,
}: Props) {

  const params = useParams();
  const id = Number(params.id);

  const [form, setForm] = useState<PlacementData>({
    location: initialData?.location || '',
    independence: initialData?.independence || '',
    reportingAuthority: initialData?.reportingAuthority || '',
    customLocation: initialData?.customLocation || '',
    notes: initialData?.notes || '',
  });

  const [recommendation, setRecommendation] =
    useState<Recommendation | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get<Recommendation>(
          `/intangible/viam/establishment-requests/${id}/placement_recommendation/`
        );

        if (cancelled) return;

        setRecommendation(response.data);

        setForm(prev => ({
          ...prev,
          location: prev.location || response.data.location,
          independence:
            prev.independence || response.data.independence,
          reportingAuthority:
            prev.reportingAuthority ||
            response.data.reportingAuthority,
        }));

      } catch {
        if (!cancelled) {
          setError('دریافت پیشنهاد جایگاه سازمانی ناموفق بود.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [id, retry]);

  function update<K extends keyof PlacementData>(
    key: K,
    value: PlacementData[K]
  ) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  const valid =
    !!recommendation &&
    locations.some(i => i.value === form.location) &&
    independenceOptions.some(
      i => i.value === form.independence
    ) &&
    reportingOptions.some(
      i => i.value === form.reportingAuthority
    ) &&
    !!form.notes.trim() &&
    (
      form.location !== 'other' ||
      !!form.customLocation.trim()
    );

  const differs = recommendation && (
    form.location !== recommendation.location ||
    form.independence !== recommendation.independence ||
    form.reportingAuthority !== recommendation.reportingAuthority
  );

  const locationLabel =
    form.location === 'other'
      ? form.customLocation || 'جایگاه اختصاصی'
      : locations.find(
          i => i.value === form.location
        )?.label || 'جایگاه راهبری';

  const independenceLabel =
    independenceOptions.find(
      i => i.value === form.independence
    )?.label || 'تعیین نشده';

  async function submit() {
    if (!valid || submitting) return;

    setSubmitting(true);
    setError('');

    try {
      await onComplete({
        ...form,
        notes: form.notes.trim(),
        customLocation: form.customLocation.trim(),
        completed: true,
      });
    } catch {
      setError('ثبت جایگاه سازمانی ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-6">

      <header className="rounded-2xl bg-emerald-900 p-6 text-white">
        <p className="text-xs tracking-wider text-emerald-200">
          VIAM ORGANIZATIONAL PLACEMENT
        </p>

        <h3 className="mt-2 text-xl font-black">
          جایگاه و استقلال سازمانی
        </h3>

        <p className="mt-3 text-sm leading-7 text-emerald-100">
          جایگاه راهبری، استقلال عملکردی و مرجع
          پاسخ‌گویی واحد مجازی را مشخص کنید.
          معرفی واحدهای واقعی در مرحله هشتم انجام می‌شود.
        </p>
      </header>

      {loading && (
        <div className="rounded-xl border p-5 text-sm">
          در حال تحلیل تصمیمات مراحل قبلی...
        </div>
      )}

      {recommendation && (
        <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">

          <h4 className="font-bold text-emerald-900">
            پیشنهاد تطبیقی سیستم
          </h4>

          <p className="text-sm text-emerald-800">
            مدل حکمرانی ثبت‌شده:
            {' '}{recommendation.governance_label}
          </p>

          {recommendation.reasons.map((reason, i) => (
            <p key={i} className="text-sm leading-7 text-emerald-800">
              • {reason}
            </p>
          ))}

          <button
            type="button"
            disabled={submitting}
            onClick={() => setForm(prev => ({
              ...prev,
              location: recommendation.location,
              independence: recommendation.independence,
              reportingAuthority:
                recommendation.reportingAuthority,
            }))}
            className="rounded-lg border border-emerald-400 px-4 py-2 text-sm text-emerald-800"
          >
            اعمال پیشنهاد سیستم
          </button>

        </section>
      )}

      <fieldset
        disabled={loading || submitting || !recommendation}
        className="space-y-6"
      >

        <section className="space-y-3 rounded-2xl border border-slate-200 p-5">
          <h4 className="font-bold">
            ۱. جایگاه راهبری
          </h4>

          {locations.map(item => (
            <button
              type="button"
              key={item.value}
              aria-pressed={form.location === item.value}
              onClick={() => update('location', item.value)}
              className={`w-full rounded-xl border p-4 text-right ${
                form.location === item.value
                  ? 'border-emerald-500 bg-emerald-50'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{item.label}</span>

                {recommendation?.location === item.value && (
                  <span className="text-xs text-emerald-700">
                    پیشنهاد سیستم
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs text-slate-500">
                {item.description}
              </p>
            </button>
          ))}

          {form.location === 'other' && (
            <input
              value={form.customLocation}
              onChange={e =>
                update('customLocation', e.target.value)
              }
              maxLength={255}
              placeholder="عنوان جایگاه سازمانی"
              className="w-full rounded-xl border p-3"
            />
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 p-5">
          <h4 className="font-bold">
            ۲. استقلال عملکردی
          </h4>

          <div className="grid gap-3 md:grid-cols-3">
            {independenceOptions.map(item => (
              <button
                type="button"
                key={item.value}
                aria-pressed={form.independence === item.value}
                onClick={() =>
                  update('independence', item.value)
                }
                className={`rounded-xl border p-4 text-right ${
                  form.independence === item.value
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-200'
                }`}
              >
                <p className="font-bold">{item.label}</p>
                <p className="mt-2 text-xs leading-6 text-slate-500">
                  {item.description}
                </p>
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500">
            استقلال عملکردی به معنای استقلال حقوقی یا مالی نیست.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 p-5">
          <h4 className="font-bold">
            ۳. مرجع پاسخ‌گویی
          </h4>

          {reportingOptions.map(item => (
            <label
              key={item.value}
              className="flex items-center gap-3 rounded-xl border p-3 text-sm"
            >
              <input
                type="radio"
                name="reportingAuthority"
                checked={form.reportingAuthority === item.value}
                onChange={() =>
                  update('reportingAuthority', item.value)
                }
                className="accent-emerald-600"
              />
              {item.label}
            </label>
          ))}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 p-5">
          <h4 className="font-bold">
            پیش‌نمایش ساختار منطقی
          </h4>

          <div className="mx-auto max-w-sm space-y-3 text-center">

            <div className="rounded-xl bg-slate-700 p-4 text-sm text-white">
              {locationLabel}
            </div>

            <div className="text-slate-400">↓</div>

            <div className="rounded-xl bg-emerald-800 p-5 text-white">
              <p className="font-black">Virtual IAM Unit</p>
              <p className="mt-2 text-sm">
                استقلال عملکردی: {independenceLabel}
              </p>
            </div>

            <div className="text-slate-400">↓</div>

            <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
              شبکه نمایندگان سازمانی
              <p className="mt-1 text-xs">
                تعریف در مرحله هشتم
              </p>
            </div>

          </div>

          <p className="text-center text-xs text-slate-500">
            مرجع پاسخ‌گویی:
            {' '}
            {reportingOptions.find(
              i => i.value === form.reportingAuthority
            )?.label}
          </p>
        </section>

        {recommendation && recommendation.risks.length > 0 && (
          <section className="rounded-xl bg-amber-50 p-4">
            <h4 className="font-bold text-amber-900">
              ملاحظات سازمانی
            </h4>

            {recommendation.risks.map((risk, i) => (
              <p key={i} className="mt-2 text-sm text-amber-800">
                {risk}
              </p>
            ))}
          </section>
        )}

        {differs && (
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            انتخاب شما با پیشنهاد سیستم متفاوت است.
            دلیل این تفاوت را ثبت کنید.
          </p>
        )}

        <label className="block space-y-2 text-sm font-medium">
          <span>دلیل تصمیم نهایی *</span>
          <textarea
            value={form.notes}
            onChange={e => update('notes', e.target.value)}
            maxLength={4000}
            rows={4}
            placeholder="دلایل انتخاب جایگاه، استقلال و مرجع پاسخ‌گویی..."
            className="w-full rounded-xl border p-4"
          />
        </label>

        <button
          type="button"
          disabled={!valid || submitting}
          onClick={submit}
          className="w-full rounded-xl bg-emerald-700 p-4 font-bold text-white disabled:opacity-40"
        >
          {submitting
            ? 'در حال ثبت...'
            : 'تأیید جایگاه سازمانی و ادامه'}
        </button>

      </fieldset>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}

          {!recommendation && (
            <button
              type="button"
              disabled={loading}
              onClick={() => setRetry(i => i + 1)}
              className="mr-3 underline"
            >
              تلاش مجدد
            </button>
          )}
        </div>
      )}

      {recommendation && (
        <p className="text-xs text-slate-400">
          Placement Engine v{recommendation.engine_version}
        </p>
      )}

    </div>
  );
}
