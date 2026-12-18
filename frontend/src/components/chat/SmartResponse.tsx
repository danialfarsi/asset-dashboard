'use client';

import EconomicValuation from './EconomicValuation';

import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Layers, Search, ChevronLeft, ChevronRight,
  Building2, ShieldCheck, UserRound,
  ArrowUpLeft, CheckCircle2, Clock3
} from 'lucide-react';

type Row = Record<string, any>;

type Props = {
  kind: string;
  data: any;
  onAction: (question: string) => void;
  disabled?: boolean;
};

const fa = (value: number) =>
  new Intl.NumberFormat('fa-IR').format(value);

function Metric({
  label, value
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-[#DDE8E1] bg-[#F4F8F5] p-4">
      <p className="text-[11px] text-[#668075]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#04241D]">
        {fa(value)}
      </p>
    </div>
  );
}

export function MarkdownResponse({ text }: { text: string }) {
  return (
    <div className="text-sm leading-8 break-words
      [&_p]:mb-3
      [&_h1]:text-xl [&_h1]:font-bold
      [&_h2]:text-lg [&_h2]:font-bold
      [&_h3]:font-bold [&_h3]:mt-4
      [&_ul]:list-disc [&_ul]:pr-5
      [&_ol]:list-decimal [&_ol]:pr-5
      [&_strong]:font-bold
      [&_pre]:overflow-x-auto [&_pre]:bg-gray-100
      [&_pre]:p-3 [&_pre]:rounded-lg
      [&_table]:w-full [&_table]:text-xs
      [&_td]:border [&_td]:p-2
      [&_th]:bg-[#F4F8F5] [&_th]:border [&_th]:p-2">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ children }) => <span>{children}</span>,
          img: () => null,
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

function AssetList({ data, onAction, disabled }: Props) {
  const rows: Row[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : [];

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);

  const pageSize = 5;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows.filter(row => {
      const matches = [
        row.asset_name,
        row.asset_uid,
        row.asset_type_name,
      ].some(value =>
        String(value ?? '').toLowerCase().includes(q)
      );

      const approved = row.is_approved_for_valuation === true;

      return matches && (
        filter === 'all' ||
        (filter === 'approved' && approved) ||
        (filter === 'pending' && !approved)
      );
    });
  }, [rows, search, filter]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);

  const visible = filtered.slice(
    (current - 1) * pageSize,
    current * pageSize
  );

  const approved = rows.filter(
    row => row.is_approved_for_valuation === true
  ).length;

  const confirmed = rows.filter(
    row => row.result === 'confirmed'
  ).length;

  const total = typeof data?.count === 'number'
    ? data.count
    : rows.length;

  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-[#04241D] p-3 text-[#8ECFAF]">
          <Layers size={22} />
        </div>
        <div>
          <h3 className="font-bold text-[#04241D]">
            دارایی‌های نامشهود
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            اطلاعات واقعی سامانه متا
          </p>
        </div>
      </div>

      <p className="text-sm leading-7 text-gray-600">
        تعداد {fa(total)} دارایی در محدوده دسترسی شما
        یافت شد. از فهرست زیر می‌توانید اطلاعات دارایی‌ها
        را بررسی کنید.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <Metric label="کل دارایی‌ها" value={total} />
        <Metric label="قطعی در داده دریافتی" value={confirmed} />
        <Metric label="تأیید ارزش‌گذاری" value={approved} />
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute right-3 top-3 text-gray-400"
          />
          <input
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="جست‌وجوی نام یا کد دارایی..."
            className="w-full rounded-xl border border-gray-200
              py-3 pr-10 pl-3 text-xs outline-none
              focus:border-[#25866A]"
          />
        </div>

        <select
          value={filter}
          onChange={e => {
            setFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-gray-200
            bg-white px-3 py-2 text-xs"
        >
          <option value="all">همه وضعیت‌ها</option>
          <option value="approved">تأیید ارزش‌گذاری</option>
          <option value="pending">فاقد تأیید ارزش‌گذاری</option>
        </select>
      </div>

      <div className="space-y-3">
        {visible.map((asset, index) => (
          <article
            key={asset.id ?? index}
            className="rounded-2xl border border-[#DDE8E1]
              bg-white p-4 transition-colors hover:border-[#8ECFAF]"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-[#EAF4ED] p-2.5
                text-[#25866A] shrink-0">
                <Layers size={18} />
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold leading-7">
                  {asset.asset_name || 'دارایی بدون عنوان'}
                </h4>

                <p dir="ltr"
                  className="text-right font-mono text-[10px]
                    text-gray-400 mt-1 break-all">
                  {asset.asset_uid}
                </p>

                <p className="text-xs text-gray-500 mt-2">
                  {asset.asset_type_name}
                </p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100
              flex flex-wrap items-center gap-2">

              <span className="rounded-md bg-[#EAF4ED]
                text-[#25866A] px-2 py-1 text-[10px]">
                {asset.result_label || 'وضعیت نامشخص'}
              </span>

              <span className="flex items-center gap-1
                text-[10px] text-gray-500">
                {asset.is_approved_for_valuation === true
                  ? <CheckCircle2 size={13} />
                  : <Clock3 size={13} />}
                {asset.is_approved_for_valuation === true
                  ? 'تأیید ارزش‌گذاری'
                  : 'فاقد تأیید ارزش‌گذاری'}
              </span>

              <button
                disabled={disabled || !Number.isSafeInteger(asset.id)}
                onClick={() => onAction(
                  `جزئیات دارایی با شناسه ${asset.id} را نمایش بده`
                )}
                className="mr-auto flex items-center gap-1
                  text-xs font-bold text-[#25866A]
                  hover:text-[#04241D] disabled:opacity-40"
              >
                جزئیات
                <ArrowUpLeft size={14} />
              </button>
            </div>
          </article>
        ))}

        {visible.length === 0 && (
          <div className="py-10 text-center text-sm text-gray-400">
            دارایی مطابق فیلتر شما یافت نشد.
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-gray-500">
          {fa(filtered.length)} نتیجه در داده دریافتی
        </span>

        <div className="flex items-center gap-3">
          <button
            aria-label="صفحه قبل"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
            className="border rounded-lg p-2 disabled:opacity-30"
          >
            <ChevronRight size={15} />
          </button>

          <span>{fa(current)} از {fa(pages)}</span>

          <button
            aria-label="صفحه بعد"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
            className="border rounded-lg p-2 disabled:opacity-30"
          >
            <ChevronLeft size={15} />
          </button>
        </div>
      </div>

      {data?.next && (
        <p className="text-xs text-gray-500">
          صفحات دیگری در سامانه وجود دارد.
          برای دریافت آن‌ها شماره صفحه را از دستیار درخواست کنید.
        </p>
      )}
    </div>
  );
}

function Field({ label, value }: {
  label: string;
  value: any;
}) {
  return (
    <div className="flex flex-col gap-1 py-3 border-b
      border-gray-100 last:border-0">
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-sm font-medium leading-7 break-words">
        {value === null || value === undefined || value === ''
          ? 'ثبت نشده'
          : String(value)}
      </span>
    </div>
  );
}

function Profile({ data }: { data: Row }) {
  const roles: Record<string, string> = {
    org_user: 'کاربر سازمانی',
    org_admin: 'مدیر سازمان',
    admin: 'مدیر سامانه',
  };

  return (
    <div dir="rtl" className="overflow-hidden rounded-2xl
      border border-[#DDE8E1]">
      <div className="bg-[#04241D] text-white p-6">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-[#8ECFAF]
            text-[#04241D] p-4">
            <UserRound size={30} />
          </div>
          <div>
            <h3 className="text-lg font-bold">
              {[data.first_name, data.last_name]
                .filter(Boolean).join(' ') || data.username}
            </h3>
            <p className="text-xs text-white/60 mt-2">
              {roles[data.role] || data.role}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2
          text-xs text-[#8ECFAF]">
          <ShieldCheck size={16} />
          {data.is_active === true
            ? 'حساب کاربری فعال'
            : data.is_active === false
              ? 'حساب کاربری غیرفعال'
              : 'وضعیت حساب نامشخص'}
        </div>
      </div>

      <div className="p-5">
        <div className="flex items-center gap-2 mb-2">
          <Building2 size={18} className="text-[#25866A]" />
          <h4 className="font-bold text-sm">اطلاعات سازمانی</h4>
        </div>

        <Field label="سازمان" value={data.organization_name} />
        <Field label="دپارتمان" value={data.department_name} />
        <Field label="نام کاربری" value={data.username} />
        <Field label="ایمیل" value={data.email} />
        <Field label="کد سازمان" value={data.organization_code} />
      </div>
    </div>
  );
}

function AssetDetail({ data, onAction, disabled }: Props) {
  return (
    <div dir="rtl" className="rounded-2xl border
      border-[#DDE8E1] overflow-hidden">

      <div className="bg-[#04241D] text-white p-5">
        <p className="text-xs text-[#8ECFAF] mb-2">
          شناسنامه دارایی نامشهود
        </p>
        <h3 className="font-bold leading-8">
          {data.asset_name || 'جزئیات دارایی'}
        </h3>
        <p className="font-mono text-xs text-white/50 mt-2">
          {data.asset_uid}
        </p>
      </div>

      <div className="p-5">
        <Field label="نوع دارایی" value={data.asset_type_name} />
        <Field label="وضعیت شناسایی" value={data.result_label} />
        <Field label="سازمان" value={data.organization_name} />
        <Field label="دپارتمان" value={data.department_name} />
        <Field label="توضیحات" value={data.description} />
        <Field label="روش ارزش‌گذاری" value={data.valuation_type_label} />
        <Field label="امتیاز ارزش‌گذاری" value={data.valuation_score} />
        <Field
          label="تأیید ارزش‌گذاری"
          value={data.is_approved_for_valuation === true
            ? 'تأیید شده'
            : data.is_approved_for_valuation === false
              ? 'تأیید نشده'
              : 'نامشخص'}
        />

        <button
          disabled={disabled || !Number.isSafeInteger(data.id)}
          onClick={() => onAction(
            `خلاصه ارزش‌گذاری دارایی با شناسه ${data.id} را نمایش بده`
          )}
          className="mt-5 w-full bg-[#04241D] text-white
            rounded-xl py-3 text-xs font-bold disabled:opacity-40"
        >
          مشاهده خلاصه ارزش‌گذاری
        </button>
      </div>
    </div>
  );
}

export default function SmartResponse(props: Props) {
  const { kind, data } = props;

  if (
    process.env.NODE_ENV === 'development' &&
    kind === 'get_asset_economic_valuation'
  ) {
    console.log(
      '[META ECONOMIC VALUATION]',
      JSON.stringify(data, null, 2)
    );
  }


  if (
    process.env.NODE_ENV === 'development' &&
    kind === 'intangible_valuation_asset_summary_retrieve'
  ) {
    console.log('[META VALUATION]', JSON.stringify(data, null, 2));
  }


  if (!data || typeof data !== 'object') {
    return <p>اطلاعات قابل نمایش نیست.</p>;
  }

  switch (kind) {

    case 'get_asset_economic_valuation':
      return <EconomicValuation data={data} />;

    case 'intangible_screened_assets_list':
      return <AssetList {...props} />;

    case 'auth_me_retrieve':
      return <Profile data={data} />;

    case 'intangible_screened_assets_retrieve':
      return <AssetDetail {...props} />;

    default:
      return (
        <div className="rounded-xl border border-[#DDE8E1] p-4">
          <p className="text-sm font-bold">
            اطلاعات از سامانه دریافت شد.
          </p>
          <p className="text-xs text-gray-500 mt-2 leading-7">
            نمایش اختصاصی این نوع اطلاعات هنوز آماده نشده است.
          </p>
        </div>
      );
  }
}
