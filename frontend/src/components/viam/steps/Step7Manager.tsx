'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';
import { PersonSelector } from '@/components/viam/PersonSelector';
import { personService } from '@/services/viam/persons';
import type { OrganizationalPerson } from '@/types/viam/person';

type AppointmentType =
  | 'full_time'
  | 'part_time'
  | 'concurrent';

interface ManagerProfile {
  organizationName: string;
  roleTitle: string;
  governanceLabel: string;
  reportingAuthority: string;
  reportingCycle: string;
  committeeName: string;
  committeeMeetingFrequency: string;
  mission: string;
  duties: string[];
  authorities: string[];
  restrictions: string[];
  organizationCommitments: string[];
}

interface Appointment {
  managerPersonId: number;
  managerName: string;
  position: string;
  appointmentTypeLabel: string;
  weeklyHours: number;
  startDate: string;
  documentTitle: string;
  committeeRoles: string[];
  profile: ManagerProfile;
  warnings: string[];
}

interface InitialData {
  manager?: unknown;
  managerPersonId?: number;
  appointmentType?: AppointmentType;
  weeklyHours?: number;
  startDate?: string;
}

interface Props {
  onComplete: (
    data: Record<string, unknown>
  ) => void | Promise<void>;
  initialData?: InitialData;
}

const panel =
  'rounded-2xl border border-slate-200 bg-white p-5 space-y-4';

const field =
  'w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-emerald-500';

const roleLabels: Record<string, string> = {
  chair: 'رئیس کمیته',
  secretary: 'دبیر کمیته',
  member: 'عضو کمیته',
  advisor: 'مشاور کمیته',
};

function errorMessage(error: unknown): string {
  const err = error as {
    response?: {
      data?: {
        error?: string;
        detail?: string;
        fields?: Record<string, unknown>;
      };
    };
  };

  const data = err.response?.data;

  if (data?.fields) {
    return Object.values(data.fields)
      .map(value => String(value))
      .join('؛ ');
  }

  return data?.error ||
    data?.detail ||
    'ارتباط با سرور ناموفق بود. دوباره تلاش کنید.';
}

function DocumentSection({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  return (
    <section className="space-y-3">
      <h4 className="font-bold text-emerald-900">
        {title}
      </h4>

      <ol className="list-decimal space-y-2 pr-5 text-sm leading-7 text-slate-700">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ol>
    </section>
  );
}

export function Step7Manager({
  onComplete,
  initialData,
}: Props) {
  const params = useParams();
  const id = Number(params.id);

  const base =
    `/intangible/viam/establishment-requests/${id}`;

  const [person, setPerson] =
    useState<OrganizationalPerson | null>(null);

  const [appointmentType, setAppointmentType] =
    useState<AppointmentType>(
      initialData?.appointmentType || 'concurrent'
    );

  const [hours, setHours] = useState(
    String(initialData?.weeklyHours ?? '')
  );

  const [startDate, setStartDate] =
    useState(initialData?.startDate || '');

  const [preview, setPreview] =
    useState<Appointment | null>(null);

  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(
    Boolean(initialData?.managerPersonId)
  );

  const [error, setError] = useState('');
  const lock = useRef(false);

  const initialPersonId = initialData?.managerPersonId;

  useEffect(() => {
    if (!initialPersonId) return;

    const controller = new AbortController();

    setRestoring(true);

    personService.retrieve(
      initialPersonId,
      controller.signal
    )
      .then(result => {
        if (controller.signal.aborted) return;

        if (
          result.is_active &&
          result.affiliation_type === 'internal'
        ) {
          setPerson(result);
        } else {
          setError(
            'شخص قبلی دیگر واجد شرایط انتخاب نیست.'
          );
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(
            'بازیابی شخص قبلی ناموفق بود؛ مجدداً انتخاب کنید.'
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setRestoring(false);
        }
      });

    return () => controller.abort();
  }, [initialPersonId]);

  function invalidatePreview() {
    setPreview(null);
    setAccepted(false);
    setError('');
  }

  const weeklyHours = Number(hours);

  const valid =
    Boolean(person?.is_active) &&
    person?.affiliation_type === 'internal' &&
    Number.isInteger(weeklyHours) &&
    weeklyHours >= 1 &&
    weeklyHours <= 48 &&
    Boolean(startDate);

  function payload() {
    return {
      managerPersonId: person?.id,
      appointmentType,
      weeklyHours,
      startDate,
    };
  }

  async function generatePreview() {
    if (!valid || lock.current || restoring) return;

    lock.current = true;
    setBusy(true);
    invalidatePreview();

    try {
      const response = await api.post<Appointment>(
        `${base}/manager_appointment_preview/`,
        payload()
      );

      setPreview(response.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function submit() {
    if (
      !valid ||
      !preview ||
      !accepted ||
      lock.current
    ) return;

    lock.current = true;
    setBusy(true);
    setError('');

    try {
      await onComplete({
        ...payload(),
        accepted: true,
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-5 text-slate-800">

      <header className="rounded-2xl bg-emerald-950 p-6 text-white">
        <p className="text-xs text-emerald-300">
          VIAM-01 / STEP 07
        </p>

        <h2 className="mt-2 text-xl font-bold">
          تعیین مدیر واحد مجازی
        </h2>

        <p className="mt-3 text-sm leading-7 text-emerald-100">
          مسئول اجرایی مدیریت دارایی‌های نامشهود
          را معرفی کنید تا سند اختصاصی انتصاب و
          شرح وظایف او تولید شود.
        </p>
      </header>

      <section className={panel}>

        <h3 className="font-bold">
          اطلاعات انتصاب
        </h3>

        {initialData?.manager != null &&
          !initialPersonId && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              اطلاعات قبلی بر اساس حساب کاربری ثبت شده است.
              شخص موردنظر را از رجیستری سازمان انتخاب کنید.
            </p>
          )}

        {restoring && (
          <p className="text-sm text-slate-500">
            در حال بازیابی شخص سازمانی...
          </p>
        )}

        <PersonSelector
          label="مدیر پیشنهادی IAM"
          value={person}
          internalOnly
          disabled={busy || restoring}
          onChange={value => {
            invalidatePreview();
            setPerson(value);
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">

          <label className="block space-y-2 text-sm">
            <span>نوع انتصاب</span>
            <select
              className={field}
              value={appointmentType}
              disabled={busy}
              onChange={event => {
                invalidatePreview();
                setAppointmentType(
                  event.target.value as AppointmentType
                );
              }}
            >
              <option value="concurrent">
                مسئولیت هم‌زمان
              </option>
              <option value="part_time">
                پاره‌وقت
              </option>
              <option value="full_time">
                تمام‌وقت
              </option>
            </select>
          </label>

          <label className="block space-y-2 text-sm">
            <span>ساعات اختصاص‌یافته در هفته</span>
            <input
              type="number"
              min={1}
              max={48}
              step={1}
              value={hours}
              disabled={busy}
              placeholder="مثلاً ۱۲"
              className={field}
              onChange={event => {
                invalidatePreview();
                setHours(event.target.value);
              }}
            />
          </label>

          <label className="block space-y-2 text-sm sm:col-span-2">
            <span>تاریخ پیشنهادی شروع مسئولیت (میلادی)</span>
            <input
              type="date"
              dir="ltr"
              value={startDate}
              disabled={busy}
              className={field}
              onChange={event => {
                invalidatePreview();
                setStartDate(event.target.value);
              }}
            />
          </label>

        </div>

        <p className="text-xs leading-6 text-slate-500">
          معرفی مدیر نیازمند ایجاد حساب کاربری نیست
          و هیچ دسترسی سیستمی به‌صورت خودکار اعطا نمی‌شود.
        </p>

        <button
          type="button"
          disabled={!valid || busy || restoring}
          onClick={generatePreview}
          className="w-full rounded-xl bg-emerald-700 p-3 font-medium text-white hover:bg-emerald-800 disabled:opacity-40"
        >
          {busy && !preview
            ? 'در حال تولید سند...'
            : 'تولید پیش‌نویس سند انتصاب'}
        </button>

      </section>

      {preview && (
        <>
          <article className={panel}>

            <header className="border-b border-slate-200 pb-5 text-center">
              <p className="text-sm font-bold">
                {preview.profile.organizationName}
              </p>

              <h3 className="mt-3 text-lg font-bold text-emerald-900">
                {preview.documentTitle}
              </h3>

              <p className="mt-2 text-xs text-amber-700">
                پیش‌نویس ـ در انتظار تصویب نهایی
              </p>
            </header>

            <p className="text-sm leading-8">
              آقای / خانم {preview.managerName}،
              با سمت سازمانی {preview.position}،
              به‌عنوان {preview.profile.roleTitle}
              با نوع انتصاب {preview.appointmentTypeLabel}
              و ظرفیت {preview.weeklyHours} ساعت در هفته
              از تاریخ پیشنهادی {preview.startDate}
              معرفی می‌شود.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['مدل حکمرانی', preview.profile.governanceLabel],
                ['مرجع پاسخ‌گویی', preview.profile.reportingAuthority],
                ['دوره گزارش‌دهی', preview.profile.reportingCycle],
                ['کمیته راهبری', preview.profile.committeeName],
                ['دوره جلسات کمیته', preview.profile.committeeMeetingFrequency],
                [
                  'نقش هم‌زمان در کمیته',
                  preview.committeeRoles.length
                    ? preview.committeeRoles.map(
                        role => roleLabels[role] || role
                      ).join('، ')
                    : 'بدون عضویت',
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl bg-slate-50 p-3"
                >
                  <p className="text-xs text-slate-500">
                    {label}
                  </p>
                  <p className="mt-2 text-sm font-bold">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <section className="space-y-2">
              <h4 className="font-bold text-emerald-900">
                مأموریت واحد
              </h4>

              <p className="text-sm leading-7">
                {preview.profile.mission}
              </p>
            </section>

            <DocumentSection
              title="شرح وظایف اختصاصی"
              items={preview.profile.duties}
            />

            <DocumentSection
              title="حدود اختیارات"
              items={preview.profile.authorities}
            />

            <DocumentSection
              title="محدودیت‌ها و الزامات"
              items={preview.profile.restrictions}
            />

            <DocumentSection
              title="تعهدات سازمان"
              items={preview.profile.organizationCommitments}
            />

          </article>

          {preview.warnings.length > 0 && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-3">
              <h3 className="font-bold text-amber-900">
                ملاحظات انتصاب
              </h3>

              {preview.warnings.map((warning, index) => (
                <p
                  key={index}
                  className="text-sm leading-7 text-amber-800"
                >
                  {warning}
                </p>
              ))}
            </section>
          )}

          <section className={panel}>

            <label className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-sm leading-7">
              <input
                type="checkbox"
                checked={accepted}
                disabled={busy}
                className="mt-2"
                onChange={event =>
                  setAccepted(event.target.checked)
                }
              />
              اطلاعات انتصاب، شرح وظایف و حدود
              اختیارات پیشنهادی را مطالعه و تأیید کردم.
            </label>

            <button
              type="button"
              disabled={!accepted || !valid || busy}
              onClick={submit}
              className="w-full rounded-xl bg-emerald-700 p-4 font-bold text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              {busy
                ? 'در حال ثبت...'
                : 'تأیید انتصاب و ادامه استقرار'}
            </button>

            <p className="text-xs leading-6 text-slate-500">
              این سند در پرونده استقرار ثبت می‌شود
              و به معنای صدور حکم رسمی یا فعال‌سازی
              مسئولیت نیست.
            </p>

          </section>
        </>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

    </div>
  );
}
