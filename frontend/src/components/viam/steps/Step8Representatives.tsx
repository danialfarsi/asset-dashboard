'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';

import {
  Building2,
  Users,
  UserRound,
  UserCheck,
  Plus,
  RefreshCw,
  Link2,
  Copy,
  Check,
  AlertTriangle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';

import api from '@/lib/api';

import { PersonSelector } from '@/components/viam/PersonSelector';
import type { OrganizationalPerson } from '@/types/viam/person';

interface Props {
  onComplete: (
    data: Record<string, unknown>
  ) => void | Promise<void>;
  initialData?: unknown;
}

interface Manager {
  personId: number;
  fullName: string;
  position: string;
  hasAccount: boolean;
}

interface Unit {
  id: number;
  name: string;
  code: string;
  status: string;
  manager: Manager | null;
  assignmentId: number | null;
  membershipStatus: string;
}

interface Issue {
  code: string;
  message?: string;
  departmentId?: number;
  details?: Record<string, unknown>;
}

interface Structure {
  engineVersion: string;
  governanceModel: string;
  canComplete: boolean;
  errors: Issue[];
  warnings: Issue[];
  departments: Unit[];
  summary: {
    departmentCount: number;
    appointedCount: number;
    registeredCount: number;
    invitedCount: number;
    unregisteredManagers: number;
    appointmentCoverage: number;
    membershipCoverage: number;
  };
}

interface InvitationLink {
  assignmentId: number;
  url: string;
  expiresAt: string;
}

const panel =
  'rounded-2xl border border-slate-200 bg-white p-5 space-y-4';

const field =
  'w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-emerald-500';

const primary =
  'rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-40';

const secondary =
  'rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40';

const membershipLabels: Record<string, string> = {
  not_appointed: 'نیازمند انتصاب',
  registered: 'عضو سامانه',
  invited: 'دعوت‌شده',
  not_invited: 'بدون دعوت‌نامه',
  expired: 'دعوت منقضی شده',
  revoked: 'دعوت ابطال شده',
  inconsistent: 'نیازمند بررسی عضویت',
};

const governanceLabels: Record<string, string> = {
  centralized: 'متمرکز',
  network: 'شبکه‌ای',
  federal: 'فدرال',
  hybrid: 'ترکیبی',
};

function errorMessage(error: unknown): string {
  const err = error as {
    response?: {
      data?: {
        error?: string;
        detail?: string;
        fields?: Record<string, unknown>;
        [key: string]: unknown;
      };
    };
  };

  const data = err.response?.data;

  if (data?.fields) {
    return Object.values(data.fields)
      .map(value => String(value))
      .join('؛ ');
  }

  if (typeof data?.error === 'string') {
    return data.error;
  }

  if (typeof data?.detail === 'string') {
    return data.detail;
  }

  if (data && typeof data === 'object') {
    return Object.values(data)
      .map(value => String(value))
      .join('؛ ');
  }

  return 'ارتباط با سرور ناموفق بود. دوباره تلاش کنید.';
}

function issueMessage(issue: Issue): string {
  return issue.message ||
    Object.values(issue.details || {})
      .map(value => String(value))
      .join('؛ ') ||
    'ساختار سازمانی نیازمند بررسی است.';
}

function Metric({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">
        {value.toLocaleString('fa-IR')}
      </p>
    </div>
  );
}

function Progress({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span>{title}</span>
        <span className="font-bold">
          {value.toLocaleString('fa-IR')}٪
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={title}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className="h-full rounded-full bg-emerald-600 transition-all"
          style={{
            width: `${Math.min(100, Math.max(0, value))}%`,
          }}
        />
      </div>
    </div>
  );
}

export function Step8Representatives({
  onComplete,
}: Props) {

  const params = useParams();
  const id = Number(params.id);

  const base =
    `/intangible/viam/establishment-requests/${id}`;

  const [structure, setStructure] =
    useState<Structure | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const lock = useRef(false);
  const mounted = useRef(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [departmentName, setDepartmentName] = useState('');
  const [departmentCode, setDepartmentCode] = useState('');

  const [selectedDepartment, setSelectedDepartment] =
    useState<number | null>(null);

  const [selectedPerson, setSelectedPerson] =
    useState<OrganizationalPerson | null>(null);

  const [cancelTarget, setCancelTarget] =
    useState<Unit | null>(null);

  const [cancelReason, setCancelReason] = useState('');

  const [links, setLinks] =
    useState<Record<number, InvitationLink>>({});

  const [copied, setCopied] =
    useState<number | null>(null);

  const loadStructure = useCallback(async (
    signal?: AbortSignal,
  ) => {
    const response = await api.get<Structure>(
      `${base}/organizational_structure/`,
      { signal },
    );

    if (!signal?.aborted && mounted.current) {
      setStructure(response.data);
    }

    return response.data;
  }, [base]);

  useEffect(() => {
    mounted.current = true;

    const controller = new AbortController();

    setLoading(true);
    setError('');
    setStructure(null);
    setLinks({});

    loadStructure(controller.signal)
      .catch(error => {
        if (!controller.signal.aborted) {
          setError(errorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      mounted.current = false;
      controller.abort();
    };
  }, [loadStructure]);

  async function run(
    operation: () => Promise<void>,
    refresh = true,
  ) {
    if (lock.current) return;

    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');

    try {
      await operation();

      if (refresh) {
        try {
          await loadStructure();
        } catch {
          setStructure(null);
          setError(
            'عملیات ثبت شد، اما دریافت وضعیت جدید ناموفق بود. اطلاعات را به‌روزرسانی کنید.'
          );
        }
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      lock.current = false;

      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  function refresh() {
    void run(async () => {
      await loadStructure();
    }, false);
  }

  function addDepartment() {
    if (
      !departmentName.trim() ||
      !departmentCode.trim()
    ) return;

    void run(async () => {
      await api.post('/auth/departments/', {
        name: departmentName.trim(),
        code: departmentCode.trim(),
      });

      setDepartmentName('');
      setDepartmentCode('');
      setShowAdd(false);
      setNotice('واحد سازمانی ثبت شد.');
    });
  }

  function appointManager() {
    if (!selectedDepartment || !selectedPerson) return;

    void run(async () => {
      await api.post(
        `${base}/appoint_department_manager/`,
        {
          departmentId: selectedDepartment,
          personId: selectedPerson.id,
        },
      );

      setSelectedDepartment(null);
      setSelectedPerson(null);
      setNotice('انتصاب اولیه مدیر واحد ثبت شد.');
    });
  }

  function issueInvite(unit: Unit) {
    const assignmentId = unit.assignmentId;

    if (!assignmentId) return;

    if (
      unit.membershipStatus === 'invited' &&
      !window.confirm(
        'با صدور لینک جدید، لینک دعوت قبلی نامعتبر می‌شود. ادامه می‌دهید؟'
      )
    ) return;

    void run(async () => {
      const response = await api.post<{
        invitePath: string;
        expiresAt: string;
      }>(
        `${base}/issue_department_invite/`,
        { assignmentId },
      );

      const path = response.data.invitePath;

      if (!/^\/invite\/[A-Za-z0-9_-]+$/.test(path)) {
        throw new Error('Invalid invitation path');
      }

      const url = new URL(
        path,
        window.location.origin,
      ).toString();

      setLinks(previous => ({
        ...previous,
        [assignmentId]: {
          assignmentId,
          url,
          expiresAt: response.data.expiresAt,
        },
      }));

      setCopied(null);
      setNotice('لینک دعوت جدید صادر شد.');
    });
  }

  function removeLocalLink(assignmentId: number) {
    setLinks(previous => {
      const next = { ...previous };
      delete next[assignmentId];
      return next;
    });

    setCopied(null);
  }

  function revokeInvite(unit: Unit) {
    const assignmentId = unit.assignmentId;

    if (
      !assignmentId ||
      !window.confirm('لینک دعوت فعلی ابطال شود؟')
    ) return;

    void run(async () => {
      await api.post(
        `${base}/revoke_department_invite/`,
        { assignmentId },
      );

      removeLocalLink(assignmentId);
      setNotice('دعوت‌نامه ابطال شد.');
    });
  }

  async function copyInvite(link: InvitationLink) {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(link.assignmentId);
    } catch {
      setError(
        'کپی خودکار ممکن نیست. لینک را به‌صورت دستی کپی کنید.'
      );
    }
  }

  function cancelAppointment() {
    const assignmentId = cancelTarget?.assignmentId;

    if (!assignmentId || !cancelReason.trim()) return;

    void run(async () => {
      await api.post(
        `${base}/cancel_department_manager/`,
        {
          assignmentId,
          reason: cancelReason.trim(),
        },
      );

      removeLocalLink(assignmentId);
      setCancelTarget(null);
      setCancelReason('');
      setNotice(
        'انتصاب خاتمه یافت. اکنون مدیر جایگزین را انتخاب کنید.'
      );
    });
  }

  function complete() {
    if (
      !structure?.canComplete ||
      showAdd ||
      selectedDepartment !== null ||
      cancelTarget !== null
    ) return;

    void run(async () => {
      const latest = await loadStructure();

      if (!latest.canComplete) {
        setError('ساختار سازمانی نیازمند اصلاح است.');
        return;
      }

      await onComplete({
        departments: latest.departments.map(unit => ({
          id: unit.id,
          name: unit.name,
          code: unit.code,
        })),
      });
    }, false);
  }

  const excludedIds = (structure?.departments || [])
    .flatMap(unit =>
      unit.manager ? [unit.manager.personId] : []
    );

  const editing =
    showAdd ||
    selectedDepartment !== null ||
    cancelTarget !== null;

  return (
    <div dir="rtl" className="space-y-5">

      <section className={panel}>
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Building2 size={26} />
          </div>

          <div className="flex-1">
            <h3 className="text-lg font-bold text-slate-900">
              ساختار سازمانی و مدیران واحدها
            </h3>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              واحدهای سازمان و مدیر مسئول هر واحد را معرفی کنید.
              عضویت مدیران در سامانه برای تکمیل این مرحله الزامی نیست.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={busy || loading}
            className={secondary}
          >
            <RefreshCw size={15} className="ml-2 inline" />
            به‌روزرسانی وضعیت
          </button>

          <button
            type="button"
            disabled={busy || loading || !structure || editing}
            onClick={() => setShowAdd(true)}
            className={primary}
          >
            <Plus size={16} className="ml-1 inline" />
            افزودن واحد
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-7 text-red-800"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <Check size={16} className="ml-2 inline" />
          {notice}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
          <Loader2 className="animate-spin" size={20} />
          در حال دریافت ساختار سازمانی...
        </div>
      )}

      {structure && !loading && (
        <>
          <section className={panel}>
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-bold text-slate-900">
                آمادگی ساختار سازمانی
              </h4>

              <span className="text-xs text-slate-500">
                حکمرانی {governanceLabels[structure.governanceModel] ||
                  'نیازمند بررسی'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Metric
                title="واحدهای سازمانی"
                value={structure.summary.departmentCount}
              />
              <Metric
                title="مدیران منصوب"
                value={structure.summary.appointedCount}
              />
              <Metric
                title="عضو سامانه"
                value={structure.summary.registeredCount}
              />
              <Metric
                title="در انتظار عضویت"
                value={structure.summary.unregisteredManagers}
              />
            </div>

            <Progress
              title="پوشش انتصاب مدیران"
              value={structure.summary.appointmentCoverage}
            />

            <Progress
              title="پوشش عضویت مدیران"
              value={structure.summary.membershipCoverage}
            />

            <p className="text-xs leading-6 text-slate-500">
              پوشش عضویت صرفاً یک شاخص اطلاع‌رسانی است.
            </p>
          </section>

          {showAdd && (
            <section className={panel}>
              <h4 className="font-bold">
                تعریف واحد سازمانی جدید
              </h4>

              <label className="block space-y-2 text-sm">
                نام واحد
                <input
                  className={field}
                  value={departmentName}
                  onChange={event =>
                    setDepartmentName(event.target.value)
                  }
                  disabled={busy}
                  placeholder="مثلاً مالی و حسابداری"
                />
              </label>

              <label className="block space-y-2 text-sm">
                کد واحد
                <input
                  dir="ltr"
                  className={field}
                  value={departmentCode}
                  onChange={event =>
                    setDepartmentCode(event.target.value)
                  }
                  disabled={busy}
                  placeholder="FIN"
                />
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  className={primary}
                  disabled={
                    busy ||
                    !departmentName.trim() ||
                    !departmentCode.trim()
                  }
                  onClick={addDepartment}
                >
                  ثبت واحد
                </button>

                <button
                  type="button"
                  className={secondary}
                  disabled={busy}
                  onClick={() => setShowAdd(false)}
                >
                  انصراف
                </button>
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h4 className="flex items-center gap-2 font-bold text-slate-900">
              <Users size={20} />
              واحدها و مسئولان سازمانی
            </h4>

            {structure.departments.length === 0 && (
              <div className={panel}>
                <p className="text-center text-sm text-slate-500">
                  هنوز واحد سازمانی معرفی نشده است.
                </p>
              </div>
            )}

            {structure.departments.map(unit => {

              const link = unit.assignmentId
                ? links[unit.assignmentId]
                : undefined;

              const isRegistered =
                unit.membershipStatus === 'registered';

              const isInvited =
                unit.membershipStatus === 'invited';

              return (
                <article key={unit.id} className={panel}>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-xl bg-slate-100 p-3">
                      <Building2 size={21} />
                    </div>

                    <div className="flex-1">
                      <h5 className="font-bold text-slate-900">
                        {unit.name}
                      </h5>
                      <p dir="ltr" className="text-right text-xs text-slate-500">
                        {unit.code}
                      </p>
                    </div>

                    <span className={
                      isRegistered
                        ? 'rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-800'
                        : 'rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700'
                    }>
                      {membershipLabels[unit.membershipStatus] ||
                        'نیازمند بررسی'}
                    </span>
                  </div>

                  {unit.manager ? (
                    <>
                      <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
                        <UserRound
                          size={22}
                          className="text-slate-500"
                        />

                        <div className="flex-1">
                          <p className="text-sm font-bold">
                            {unit.manager.fullName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {unit.manager.position}
                          </p>
                        </div>

                        {isRegistered && (
                          <UserCheck
                            size={21}
                            className="text-emerald-600"
                          />
                        )}
                      </div>

                      {!unit.manager.hasAccount &&
                        unit.membershipStatus !== 'inconsistent' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy || editing}
                            className={secondary}
                            onClick={() => issueInvite(unit)}
                          >
                            <Link2 size={15} className="ml-1 inline" />
                            {isInvited
                              ? 'صدور مجدد لینک'
                              : 'صدور لینک دعوت'}
                          </button>

                          {isInvited && (
                            <button
                              type="button"
                              disabled={busy || editing}
                              className={secondary}
                              onClick={() => revokeInvite(unit)}
                            >
                              ابطال دعوت
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={busy || editing}
                            onClick={() => {
                              setCancelTarget(unit);
                              setCancelReason('');
                            }}
                            className="rounded-xl px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-40"
                          >
                            اصلاح انتصاب
                          </button>
                        </div>
                      )}

                      {unit.manager.hasAccount && (
                        <p className="text-xs leading-6 text-slate-500">
                          تغییر مدیر دارای حساب کاربری نیازمند
                          فرایند انتقال مسئولیت است.
                        </p>
                      )}

                      {link && isInvited &&
                        Date.parse(link.expiresAt) > Date.now() && (
                        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                          <p className="text-sm font-medium text-emerald-900">
                            لینک اختصاصی ثبت‌نام مدیر
                          </p>

                          <div className="flex gap-2">
                            <input
                              dir="ltr"
                              aria-label="لینک دعوت"
                              readOnly
                              value={link.url}
                              className={field}
                              onFocus={event =>
                                event.target.select()
                              }
                            />

                            <button
                              type="button"
                              className={secondary}
                              disabled={busy}
                              onClick={() => copyInvite(link)}
                              aria-label="کپی لینک دعوت"
                            >
                              {copied === link.assignmentId
                                ? <Check size={18} />
                                : <Copy size={18} />}
                            </button>
                          </div>

                          <p className="text-xs text-emerald-800">
                            اعتبار تا{' '}
                            {new Date(link.expiresAt)
                              .toLocaleString('fa-IR')}
                          </p>

                          <p className="text-xs leading-6 text-slate-600">
                            لینک را فقط برای مدیر منصوب‌شده ارسال کنید.
                            پس از خروج از صفحه، برای دریافت لینک
                            جدید باید دعوت‌نامه مجدداً صادر شود.
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {selectedDepartment === unit.id ? (
                        <div className="space-y-4 border-t border-slate-100 pt-4">
                          <PersonSelector
                            label="انتخاب مدیر واحد"
                            value={selectedPerson}
                            onChange={setSelectedPerson}
                            excludedIds={excludedIds}
                            internalOnly
                            disabled={busy}
                          />

                          <div className="flex gap-2">
                            <button
                              type="button"
                              className={primary}
                              disabled={busy || !selectedPerson}
                              onClick={appointManager}
                            >
                              ثبت انتصاب مدیر
                            </button>

                            <button
                              type="button"
                              className={secondary}
                              disabled={busy}
                              onClick={() => {
                                setSelectedDepartment(null);
                                setSelectedPerson(null);
                              }}
                            >
                              انصراف
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={primary}
                          disabled={busy || editing}
                          onClick={() => {
                            setSelectedDepartment(unit.id);
                            setSelectedPerson(null);
                          }}
                        >
                          <Plus size={16} className="ml-1 inline" />
                          تعیین مدیر واحد
                        </button>
                      )}
                    </>
                  )}

                  {cancelTarget?.id === unit.id && (
                    <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
                      <p className="font-bold text-red-900">
                        خاتمه انتصاب اولیه
                      </p>

                      <p className="text-sm leading-7 text-red-800">
                        دعوت‌نامه فعلی ابطال می‌شود؛
                        هویت شخص و سوابق انتصاب محفوظ می‌مانند.
                      </p>

                      <textarea
                        value={cancelReason}
                        maxLength={1000}
                        disabled={busy}
                        rows={3}
                        className={field}
                        placeholder="دلیل اصلاح انتصاب..."
                        onChange={event =>
                          setCancelReason(event.target.value)
                        }
                      />

                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy || !cancelReason.trim()}
                          onClick={cancelAppointment}
                          className="rounded-xl bg-red-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
                        >
                          تأیید خاتمه انتصاب
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          className={secondary}
                          onClick={() => {
                            setCancelTarget(null);
                            setCancelReason('');
                          }}
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          <section className={panel}>
            <h4 className="flex items-center gap-2 font-bold">
              <ShieldCheck size={21} />
              تحلیل ساختار سازمانی
            </h4>

            {structure.errors.map((issue, index) => (
              <div
                key={`error-${index}`}
                className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm leading-7 text-red-800"
              >
                <AlertTriangle size={18} className="mt-1 shrink-0" />
                <span>{issueMessage(issue)}</span>
              </div>
            ))}

            {structure.warnings.map((issue, index) => (
              <div
                key={`warning-${index}`}
                className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm leading-7 text-amber-900"
              >
                <AlertTriangle size={18} className="mt-1 shrink-0" />
                <span>{issueMessage(issue)}</span>
              </div>
            ))}

            {structure.canComplete && (
              <div className="rounded-xl bg-emerald-50 p-4 text-sm leading-7 text-emerald-800">
                ساختار سازمانی معتبر است و امکان ورود
                به مرحله تدوین ماتریس RACI وجود دارد.
              </div>
            )}

            <button
              type="button"
              disabled={busy || editing || !structure.canComplete}
              onClick={complete}
              className={`${primary} w-full`}
            >
              {busy
                ? 'در حال پردازش...'
                : 'تکمیل مرحله و ورود به RACI'}
            </button>

            <p className="text-xs leading-6 text-slate-500">
              اعتبارسنجی نهایی توسط سرور انجام می‌شود.
              انتصاب‌ها تا زمان تصویب استقرار، اولیه باقی می‌مانند.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
