
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { viamApi } from '@/services/viam/api';
import { RoleGuard } from '@/components/RoleGuard';
import { useAuthStore } from '@/store/auth-store';
import {
  ArrowRight,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronLeft,
  FilePlus2,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserRoundCog,
  XCircle,
} from 'lucide-react';

import { toast } from 'sonner';

function NewEstablishmentRequestForm() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [businessCase, setBusinessCase] = useState({
    drivers: [] as string[],
    goals: [] as string[],
    maturity: '',
    scope: '',
  });

  const toggleOption = (
    field: 'drivers' | 'goals',
    value: string
  ) => {
    setBusinessCase(prev => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter(item => item !== value)
        : [...prev[field], value],
    }));
  };

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    justification: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loading || success) return;

    if (
      !businessCase.drivers.length ||
      !businessCase.goals.length ||
      !businessCase.maturity ||
      !businessCase.scope
    ) {
      toast.error('اطلاعات توجیه استقرار را تکمیل کنید');
      return;
    }

    // 🆕 اعتبارسنجی خودکار فارسی
    const formEl = e.currentTarget as HTMLFormElement;
    const requiredInputs = formEl.querySelectorAll('[required]');
    const invalidFields: { label: string; element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement }[] = [];
    
    requiredInputs.forEach((input: any) => {
      if (!input.value || input.value.trim() === '') {
        const label = input.getAttribute('data-label') || input.getAttribute('placeholder') || input.getAttribute('name') || 'این فیلد';
        invalidFields.push({ label: label.replace('*', '').trim(), element: input });
        input.classList.add('border-red-500', 'ring-2', 'ring-red-200');
      } else {
        input.classList.remove('border-red-500', 'ring-2', 'ring-red-200');
      }
    });
    
    if (invalidFields.length > 0) {
      const labels = invalidFields.map(f => f.label).join('، ');
      toast.error('لطفاً فیلدهای الزامی را پر کنید', {
        description: `این فیلدها خالی هستند: ${labels}`,
      });
      invalidFields[0].element.focus();
      invalidFields[0].element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await viamApi.createEstablishmentRequest({
        ...formData,
        business_case: businessCase,
      });

      setSuccess(true);

      setTimeout(() => {
        router.push(`/viam/establishment/${response.data.id}`);
      }, 2000);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
        err.response?.data?.message ||
        (err.response?.data
          ? JSON.stringify(err.response.data)
          : 'خطا در ثبت درخواست.')
      );
    } finally {
      setLoading(false);
    }
  };

  const getRoleConfig = () => {
    switch (user?.role) {
      case 'super_admin':
        return {
          label: 'ادمین کل',
          dot: 'bg-rose-500',
          badge:
            'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/80',
        };

      case 'org_admin':
        return {
          label: 'مدیر سازمان',
          dot: 'bg-emerald-500',
          badge:
            'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80',
        };

      default:
        return {
          label: 'مدیر واحد',
          dot: 'bg-teal-500',
          badge:
            'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/80',
        };
    }
  };

  const roleConfig = getRoleConfig();

  return (
    <main
      dir="rtl"
      className="relative min-h-screen overflow-hidden bg-[#f7f9f8] font-vazir text-slate-900"
    >
      {/* =====================================================
          BACKGROUND DECORATIONS
      ===================================================== */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-48 -top-48 h-[520px] w-[520px] rounded-full bg-emerald-100/40 blur-3xl" />

        <div className="absolute -left-56 top-[28%] h-[480px] w-[480px] rounded-full bg-teal-100/25 blur-3xl" />

        <div className="absolute bottom-[-250px] right-[35%] h-[500px] w-[500px] rounded-full bg-emerald-50/70 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">

        {/* =====================================================
            TOP NAVIGATION
        ===================================================== */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/viam/establishment/list"
            className="
              group inline-flex h-11 items-center gap-2.5
              rounded-xl border border-slate-200 bg-white px-4
              text-[13px] font-bold text-slate-600
              shadow-[0_4px_15px_rgba(15,23,42,0.04)]
              transition-all duration-200
              hover:-translate-y-0.5
              hover:border-emerald-200
              hover:bg-emerald-50
              hover:text-emerald-700
              hover:shadow-[0_8px_20px_rgba(5,150,105,0.08)]
            "
          >
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            بازگشت به درخواست‌ها
          </Link>

          <div
            className={`
              inline-flex items-center gap-2 rounded-full
              px-3.5 py-2 text-[12px] font-bold
              ${roleConfig.badge}
            `}
          >
            <span className={`h-2 w-2 rounded-full ${roleConfig.dot}`} />
            {roleConfig.label}
          </div>
        </div>

        {/* =====================================================
            HERO
        ===================================================== */}
        <section
          className="
            relative mb-6 overflow-hidden rounded-[30px]
            border border-emerald-800/10
            bg-gradient-to-l
            from-[#064e3b] via-[#047857] to-[#059669]
            shadow-[0_20px_60px_rgba(6,78,59,0.15)]
          "
        >
          {/* Hero decoration */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-20 -top-24 h-72 w-72 rounded-full border-[45px] border-white/[0.04]" />

            <div className="absolute -bottom-36 right-[28%] h-80 w-80 rounded-full border-[60px] border-white/[0.035]" />

            <div
              className="absolute inset-0 opacity-[0.045]"
              style={{
                backgroundImage:
                  'radial-gradient(circle, white 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              }}
            />

            <div className="absolute left-[10%] top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-white/[0.035] blur-2xl" />
          </div>

          <div className="relative px-6 py-7 sm:px-8 sm:py-9 lg:px-10 lg:py-10">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">

              {/* Hero text */}
              <div className="max-w-2xl">
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[12px] font-medium text-emerald-50 backdrop-blur-md">
                  <Sparkles className="h-3.5 w-3.5" />
                  فرآیند ایجاد واحد جدید
                </div>

                <div className="flex items-start gap-4 sm:gap-5">
                  <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-inner backdrop-blur-md sm:flex">
                    <Building2 className="h-7 w-7 text-white" />
                  </div>

                  <div>
                    <h1 className="text-[26px] font-black leading-tight tracking-tight text-white sm:text-[32px] lg:text-[34px]">
                      ثبت درخواست تأسیس واحد IAM
                    </h1>

                    <p className="mt-3 max-w-xl text-[14px] leading-7 text-emerald-50/75 sm:text-[15px]">
                      اطلاعات اولیه درخواست را ثبت کنید. پس از ثبت،
                      درخواست وارد فرآیند بررسی و تکمیل مراحل تأسیس
                      خواهد شد.
                    </p>
                  </div>
                </div>
              </div>

              {/* Current step */}
              <div className="flex min-w-[215px] items-center gap-4 rounded-2xl border border-white/15 bg-white/[0.09] px-4 py-4 shadow-inner backdrop-blur-md">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-white text-[17px] font-black text-emerald-700 shadow-lg shadow-emerald-950/10">
                  ۱
                </div>

                <div>
                  <p className="text-[11px] font-medium text-emerald-100/70">
                    مرحله فعلی
                  </p>

                  <p className="mt-1 text-[14px] font-extrabold text-white">
                    ثبت درخواست
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================
            PROGRESS
        ===================================================== */}
        <section className="mb-6 rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.035)] sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-emerald-50 text-emerald-600">
                <FilePlus2 className="h-5 w-5" />
              </div>

              <div>
                <p className="text-[14px] font-extrabold text-slate-800">
                  روند تأسیس واحد
                </p>

                <p className="mt-1 text-[11px] text-slate-400">
                  شما در مرحله ۱ از ۱۲ قرار دارید
                </p>
              </div>
            </div>

            <span className="w-fit rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-700">
              ۰٪ تکمیل
            </span>
          </div>

          {/* progress bar */}
          <div className="mb-6 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-0 rounded-full bg-gradient-to-l from-emerald-600 to-teal-400 shadow-[0_0_12px_rgba(16,185,129,0.35)]" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ProgressItem
              step="۱"
              title="ثبت درخواست"
              description="اطلاعات اولیه"
              active
            />

            <ProgressItem
              step="۲"
              title="تعیین حامی"
              description="مرحله بعدی"
            />

            <ProgressItem
              step="۱۲"
              title="پایلوت"
              description="مرحله نهایی"
            />
          </div>
        </section>

        {/* =====================================================
            FORM
        ===================================================== */}
        <form
          onSubmit={handleSubmit}
          className="
            overflow-hidden rounded-[28px]
            border border-slate-200/80 bg-white
            shadow-[0_12px_40px_rgba(15,23,42,0.045)]
          "
         noValidate>
          {/* FORM HEADING */}
          <div className="border-b border-slate-100 px-6 py-6 sm:px-8">
            <div className="flex items-start gap-4">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] bg-emerald-50 text-emerald-600">
                <FileText className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-[18px] font-black text-slate-900">
                  اطلاعات درخواست
                </h2>

                <p className="mt-1.5 text-[12px] leading-6 text-slate-400">
                  اطلاعات زیر مبنای بررسی اولیه درخواست تأسیس خواهد بود.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-7 p-6 sm:p-8">

            {/* =================================================
                ERROR
            ================================================= */}
            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-4 text-sm text-rose-800">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <XCircle className="h-5 w-5" />
                </div>

                <div>
                  <p className="font-extrabold">
                    ثبت درخواست انجام نشد
                  </p>

                  <p className="mt-1 text-[12px] leading-6 text-rose-700">
                    {error}
                  </p>
                </div>
              </div>
            )}

            {/* =================================================
                SUCCESS
            ================================================= */}
            {success && (
              <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-4 text-sm text-emerald-800">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>

                <div>
                  <p className="font-extrabold">
                    درخواست با موفقیت ثبت شد
                  </p>

                  <p className="mt-1 text-[12px] leading-6 text-emerald-700">
                    در حال انتقال به صفحه درخواست...
                  </p>
                </div>
              </div>
            )}

            {/* =================================================
                TITLE
            ================================================= */}
            <FormField
              label="عنوان درخواست"
              required
              hint="یک عنوان کوتاه، دقیق و قابل تشخیص وارد کنید."
            >
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
                placeholder="مثال: تأسیس واحد IAM در سازمان فولاد"
                className="
                  w-full rounded-2xl border border-slate-200
                  bg-slate-50/60 px-4 py-3.5
                  text-[14px] font-medium text-slate-900
                  outline-none transition-all duration-200
                  placeholder:font-normal placeholder:text-slate-400
                  hover:border-slate-300 hover:bg-slate-50
                  focus:border-emerald-500 focus:bg-white
                  focus:ring-4 focus:ring-emerald-500/10
                "
              />
            </FormField>


            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5">
              <p className="text-xs font-bold text-emerald-700">
                سازمان متقاضی
              </p>
              <p className="mt-2 text-base font-black text-slate-800">
                {user?.organization_name || 'سازمان جاری'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                سازمان درخواست از حساب کاربری تعیین می‌شود.
              </p>
            </div>

            <FormField
              label="ضرورت استقرار نظام IAM"
              required
              hint="مهم‌ترین نیازهای سازمان را انتخاب کنید."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['discovery', 'عدم شناسایی نظام‌مند دارایی‌ها'],
                  ['valuation', 'عدم آگاهی از ارزش اقتصادی دارایی‌ها'],
                  ['knowledge', 'ریسک از دست رفتن دانش سازمانی'],
                  ['protection', 'ضعف حفاظت حقوقی و مالکیت فکری'],
                  ['commercialization', 'ضعف بهره‌برداری اقتصادی'],
                  ['strategy', 'الزامات راهبردی و مدیریتی'],
                ].map(([value, label]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm transition ${
                      businessCase.drivers.includes(value)
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-emerald-600"
                      checked={businessCase.drivers.includes(value)}
                      onChange={() => toggleOption('drivers', value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </FormField>

            <FormField
              label="اهداف مورد انتظار"
              required
              hint="خروجی‌های مورد انتظار از استقرار را مشخص کنید."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['registry', 'شناسایی و ثبت دارایی‌ها'],
                  ['valuation', 'ارزش‌گذاری اقتصادی'],
                  ['protection', 'حفاظت و مدیریت ریسک'],
                  ['development', 'توسعه و تجاری‌سازی'],
                  ['enterprise_value', 'ارتقای ارزش سازمان'],
                ].map(([value, label]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm ${
                      businessCase.goals.includes(value)
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-emerald-600"
                      checked={businessCase.goals.includes(value)}
                      onChange={() => toggleOption('goals', value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </FormField>

            <div className="grid gap-6 sm:grid-cols-2">
              <FormField label="وضعیت فعلی مدیریت دارایی‌ها" required>
                <select
                  aria-label="وضعیت فعلی مدیریت دارایی‌ها"
                  value={businessCase.maturity}
                  onChange={e => setBusinessCase(prev => ({
                    ...prev, maturity: e.target.value
                  }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm"
                >
                  <option value="">انتخاب کنید</option>
                  <option value="none">فاقد نظام مدیریت مشخص</option>
                  <option value="informal">فعالیت‌های پراکنده</option>
                  <option value="partial">نظام نیمه‌ساختاریافته</option>
                  <option value="formal">نظام موجود، نیازمند ارتقا</option>
                </select>
              </FormField>

              <FormField label="دامنه اولیه استقرار" required>
                <select
                  aria-label="دامنه اولیه استقرار"
                  value={businessCase.scope}
                  onChange={e => setBusinessCase(prev => ({
                    ...prev, scope: e.target.value
                  }))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm"
                >
                  <option value="">انتخاب کنید</option>
                  <option value="enterprise">کل سازمان</option>
                  <option value="departments">واحدهای منتخب</option>
                  <option value="pilot">استقرار آزمایشی محدود</option>
                </select>
              </FormField>
            </div>

            {/* =================================================
                DESCRIPTION
            ================================================= */}
            <FormField
              label="توضیحات"
              required
              hint="دامنه کلی درخواست و هدف از ایجاد واحد را توضیح دهید."
            >
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                required
                rows={5}
                placeholder="شرح کامل درخواست..."
                className="
                  min-h-[140px] w-full resize-y
                  rounded-2xl border border-slate-200
                  bg-slate-50/60 px-4 py-3.5
                  text-[14px] font-medium leading-7 text-slate-900
                  outline-none transition-all duration-200
                  placeholder:font-normal placeholder:text-slate-400
                  hover:border-slate-300 hover:bg-slate-50
                  focus:border-emerald-500 focus:bg-white
                  focus:ring-4 focus:ring-emerald-500/10
                "
              />
            </FormField>

            {/* =================================================
                JUSTIFICATION
            ================================================= */}
            <FormField
              label="دلایل توجیهی"
              required
              hint="ضرورت، ارزش سازمانی و دلایل ایجاد واحد IAM را بیان کنید."
            >
              <textarea
                name="justification"
                value={formData.justification}
                onChange={handleChange}
                required
                rows={5}
                placeholder="دلایل و ضرورت ایجاد واحد IAM..."
                className="
                  min-h-[140px] w-full resize-y
                  rounded-2xl border border-slate-200
                  bg-slate-50/60 px-4 py-3.5
                  text-[14px] font-medium leading-7 text-slate-900
                  outline-none transition-all duration-200
                  placeholder:font-normal placeholder:text-slate-400
                  hover:border-slate-300 hover:bg-slate-50
                  focus:border-emerald-500 focus:bg-white
                  focus:ring-4 focus:ring-emerald-500/10
                "
              />
            </FormField>
          </div>

          {/* =====================================================
              FORM ACTIONS
          ===================================================== */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-[#fafcfb] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">

            <Link
              href="/viam/establishment/list"
              className="
                inline-flex h-12 items-center justify-center
                gap-2 rounded-xl border border-slate-200
                bg-white px-6 text-[13px] font-bold text-slate-600
                transition-all duration-200
                hover:border-slate-300 hover:bg-slate-50
                hover:text-slate-900
              "
            >
              انصراف
            </Link>

            <button
              type="submit"
              disabled={loading || success}
              className="
                group inline-flex h-12 min-w-[200px]
                items-center justify-center gap-2.5
                rounded-xl
                bg-gradient-to-l from-emerald-700 to-emerald-600
                px-7 text-[13px] font-extrabold text-white
                shadow-[0_8px_22px_rgba(5,150,105,0.22)]
                transition-all duration-200
                hover:-translate-y-0.5
                hover:from-emerald-800 hover:to-emerald-700
                hover:shadow-[0_12px_28px_rgba(5,150,105,0.28)]
                active:translate-y-0
                disabled:pointer-events-none
                disabled:translate-y-0
                disabled:opacity-60
              "
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  در حال ثبت...
                </>
              ) : (
                <>
                  ثبت و ادامه

                  <ChevronLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* =====================================================
            FOOTER NOTE
        ===================================================== */}
        <div className="mt-5 flex items-center justify-center gap-2 text-center text-[11px] leading-6 text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />

          اطلاعات ثبت‌شده در ادامه فرآیند تأسیس قابل بررسی و پیگیری
          خواهند بود.
        </div>

        <div className="h-6" />
      </div>
    </main>
  );
}

/* ============================================================
   PROGRESS ITEM
============================================================ */

function ProgressItem({
  step,
  title,
  description,
  active = false,
}: {
  step: string;
  title: string;
  description: string;
  active?: boolean;
}) {
  return (
    <div
      className={`
        relative overflow-hidden rounded-2xl border p-3.5
        transition-all duration-200 sm:p-4
        ${
          active
            ? 'border-emerald-200 bg-emerald-50/70 shadow-[0_5px_15px_rgba(5,150,105,0.05)]'
            : 'border-slate-100 bg-slate-50/60'
        }
      `}
    >
      {active && (
        <div className="absolute right-0 top-0 h-full w-1 bg-emerald-500" />
      )}

      <div className="flex items-start gap-3">
        <div
          className={`
            flex h-9 w-9 shrink-0 items-center
            justify-center rounded-xl text-[12px] font-black
            ${
              active
                ? 'bg-emerald-600 text-white shadow-[0_5px_12px_rgba(5,150,105,0.22)]'
                : 'bg-white text-slate-400 ring-1 ring-slate-200'
            }
          `}
        >
          {step}
        </div>

        <div className="min-w-0">
          <p
            className={`
              truncate text-[12px] font-extrabold sm:text-[13px]
              ${
                active
                  ? 'text-emerald-800'
                  : 'text-slate-600'
              }
            `}
          >
            {title}
          </p>

          <p
            className={`
              mt-1 text-[10px] sm:text-[11px]
              ${
                active
                  ? 'text-emerald-600/70'
                  : 'text-slate-400'
              }
            `}
          >
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   FORM FIELD
============================================================ */

function FormField({
  label,
  hint,
  required = false,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2.5">
        <label className="flex items-center gap-1.5 text-[13px] font-extrabold text-slate-800">
          {label}

          {required && (
            <span className="text-rose-500">*</span>
          )}
        </label>

        {hint && (
          <p className="mt-1 text-[11px] leading-5 text-slate-400">
            {hint}
          </p>
        )}
      </div>

      {children}
    </div>
  );
}

/* ============================================================
   PAGE
============================================================ */

export default function NewEstablishmentRequest() {
  return (
    <RoleGuard
      allowedRoles={['org_admin']}
      redirectTo="/viam/dashboard"
    >
      <NewEstablishmentRequestForm />
    </RoleGuard>
  );
}
