'use client';

import { useState } from 'react';

import {
  ChartNoAxesCombined,
  AlertTriangle,
  Building2,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Calculator,
  Layers,
  Clock3,
  Info,
} from 'lucide-react';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

type Props = {
  data: any;
};

const METHODS: Record<string, string> = {
  'M-01': 'روش معافیت از حق امتیاز (RfR)',
  'M-02': 'روش سود مازاد چند دوره‌ای (MEEM)',
  'M-03': 'جریان نقدی تنزیل‌شده (DCF)',
  'M-04': 'روش با و بدون (WWM)',
  'M-05': 'روش هزینه جایگزینی (RCM)',
  'M-06': 'روش هزینه بازتولید (RPCM)',
  'M-07': 'هزینه نیروی کار آموزش‌دیده (TWC)',
  'M-08': 'روش معاملات مشابه (CTM)',
  'M-09': 'روش ضریب بازار (MMM)',
};

function num(value: unknown): number | null {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    !['number', 'string'].includes(typeof value)
  ) return null;

  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function fa(value: unknown, digits = 2) {
  const n = num(value);

  return n === null
    ? 'ثبت نشده'
    : new Intl.NumberFormat('fa-IR', {
        maximumFractionDigits: digits,
      }).format(n);
}

function percent(value: unknown) {
  const n = num(value);

  return n === null || n < 0 || n > 1
    ? 'ثبت نشده'
    : `${fa(n * 100)}٪`;
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-[#DDE8E1] bg-[#F2F7F3] p-3">
      <div className="text-[11px] text-gray-500 mb-2">
        {label}
      </div>
      <div className="font-bold text-lg text-[#174C38]">
        {value}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
}: {
  label: string;
  value: unknown;
}) {
  return (
    <div className="border-b border-gray-100 py-3">
      <div className="text-xs text-gray-500 mb-1">
        {label}
      </div>
      <div className="text-sm font-medium break-words">
        {value === null ||
         value === undefined ||
         value === ''
          ? 'ثبت نشده'
          : String(value)}
      </div>
    </div>
  );
}

export default function EconomicValuation({ data }: Props) {
  const [showInputs, setShowInputs] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const asset = data?.asset ?? {};
  const valuationCase = data?.valuation_case ?? {};
  const result = data?.financial_result ?? {};
  const sensitivity = data?.sensitivity;
  const details = result.calculation_details ?? {};
  const inputs = data?.method_inputs ?? {};

  const currency = result.currency ?? null;
  const isIRR = currency === 'IRR';
  const divisor = isIRR ? 10 : 1;

  const unit = isIRR
    ? 'تومان'
    : currency || 'واحد پول نامشخص';

  function money(value: unknown) {
    const n = num(value);

    return n === null
      ? 'ثبت نشده'
      : `${fa(n / divisor)} ${unit}`;
  }

  const finalValue = num(result.final_value);

  const methodId = result.method_id;

  const methodName =
    METHODS[methodId] ||
    methodId ||
    'روش ثبت نشده';

  const calculated =
    data?.status === 'calculated' &&
    finalValue !== null;

  const stale =
    result.freshness === 'possibly_outdated';

  const min = num(sensitivity?.min_value);
  const max = num(sensitivity?.max_value);

  const validRange =
    min !== null &&
    max !== null &&
    max >= min;

  const position =
    validRange &&
    max! > min! &&
    finalValue !== null
      ? Math.min(
          100,
          Math.max(
            0,
            ((finalValue - min!) / (max! - min!)) * 100
          )
        )
      : null;

  const waterfall = Array.isArray(details.waterfall)
    ? details.waterfall
    : [];

  const labor = Array.isArray(details.labor_details)
    ? details.labor_details
    : [];

  const chartData = waterfall.flatMap((item: any) => {
    const amount = num(item.amount);
    const cumulative = num(item.cumulative);

    if (amount === null || cumulative === null) {
      return [];
    }

    const before = cumulative - amount;

    // This floating-bar chart supports nonnegative
    // cumulative values, as in the RCM calculation.
    if (before < 0 || cumulative < 0) return [];

    return [{
      name: item.title,
      base: Math.min(before, cumulative)
        / divisor / 1000000,
      change: Math.abs(amount)
        / divisor / 1000000,
      amount,
      cumulative,
      decrease: amount < 0,
    }];
  });

  if (calculated && finalValue! >= 0) {
    chartData.push({
      name: 'ارزش نهایی',
      base: 0,
      change: finalValue! / divisor / 1000000,
      amount: finalValue!,
      cumulative: finalValue!,
      decrease: false,
      final: true,
    });
  }

  const statuses: Record<string, string> = {
    no_valuation_case:
      'هنوز پرونده ارزش‌گذاری ایجاد نشده است.',
    no_finalized_case:
      'پرونده تکمیل‌شده‌ای برای این دارایی یافت نشد.',
    multiple_cases:
      'چند پرونده وجود دارد و انتخاب قطعی ممکن نیست.',
    not_calculated:
      'نتیجه محاسبات مالی در دسترس نیست.',
  };

  const inputFields = [
    ['overhead_pct', 'درصد سربار', '٪'],
    ['developer_profit_pct', 'سود توسعه‌دهنده', '٪'],
    ['functional_obs_pct', 'استهلاک کارکردی', '٪'],
    ['economic_obs_pct', 'استهلاک اقتصادی', '٪'],
    ['tax_rate', 'نرخ مالیات', '٪'],
    ['discount_rate', 'نرخ تنزیل', '٪'],
    ['terminal_growth_rate', 'نرخ رشد نهایی', '٪'],
    ['useful_life', 'عمر مفید', 'سال'],
    ['forecast_horizon', 'افق پیش‌بینی', 'سال'],
  ];

  return (
    <div dir="rtl" className="w-full space-y-4 text-[#183C30]">

      {/* Valuation hero */}
      <div className="rounded-2xl bg-[#04241D] text-white p-5 md:p-6">
        <div className="flex items-center justify-between gap-3 mb-5">
          <span dir="ltr" className="text-[10px] tracking-widest text-[#8ECFAF]">
            META / ECONOMIC VALUATION
          </span>
          <ChartNoAxesCombined
            size={23}
            className="text-[#8ECFAF]"
          />
        </div>

        <h3 className="font-bold text-base leading-8">
          {asset.asset_name || 'دارایی نامشهود'}
        </h3>

        <div dir="ltr" className="text-xs text-right text-[#A9C8BC] mt-2">
          {asset.asset_uid || ''}
        </div>

        <div className="border-t border-white/10 mt-5 pt-5">
          <p className="text-xs text-[#A9C8BC] mb-3">
            آخرین ارزش اقتصادی محاسبه‌شده
          </p>

          <div className="text-2xl md:text-3xl font-bold break-words">
            {calculated
              ? money(finalValue)
              : 'در دسترس نیست'}
          </div>

          {calculated && isIRR && (
            <div className="text-sm text-[#8ECFAF] mt-2">
              {fa(finalValue)} ریال
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg bg-white/10 px-3 py-2">
              {methodName}
            </span>

            {valuationCase.id != null && (
              <span className="rounded-lg bg-white/10 px-3 py-2">
                پرونده {fa(valuationCase.id, 0)}
              </span>
            )}
          </div>
        </div>
      </div>

      {!calculated && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
          {statuses[data?.status] ||
            'اطلاعات مالی کامل در دسترس نیست.'}

          {Array.isArray(data?.cases) && (
            <div className="mt-3 space-y-2">
              {data.cases.map((c: any) => (
                <div key={c.id} className="border-t border-amber-200 pt-2">
                  پرونده {fa(c.id, 0)} — {c.status || 'نامشخص'}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Freshness warning */}
      {calculated && stale && (
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle
            size={20}
            className="shrink-0 text-amber-600"
          />

          <div>
            <p className="font-bold text-sm text-amber-900">
              نیازمند بررسی مجدد محاسبات
            </p>

            <p className="text-xs leading-7 text-amber-800 mt-1">
              زمان آخرین تغییر ورودی‌ها جدیدتر از زمان
              محاسبه ارزش اقتصادی است. مبلغ نمایش داده‌شده
              ممکن است منعکس‌کننده آخرین ورودی‌ها نباشد.
            </p>
          </div>
        </div>
      )}

      {calculated && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            <Metric
              label="سطح اطمینان محاسبه"
              value={percent(result.confidence_level)}
            />

            <Metric
              label="امتیاز کنترل کیفیت"
              value={fa(result.qc_score)}
            />

            <Metric
              label="ارزش توکنی"
              value={fa(result.token_value)}
            />
          </div>

          {/* Calculation waterfall */}
          {waterfall.length > 0 && (
            <section className="rounded-2xl border border-[#DDE8E1] bg-white p-4">

              <div className="flex items-center gap-2 mb-2">
                <Calculator size={18} />
                <h4 className="font-bold text-sm">
                  مراحل محاسبه ارزش اقتصادی
                </h4>
              </div>

              <p className="text-xs text-gray-500 mb-5">
                واحد نمودار: میلیون {unit}
              </p>

              {chartData.length === waterfall.length + 1 && (
                <div dir="ltr" className="w-full h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid
                        vertical={false}
                        strokeDasharray="3 3"
                        stroke="#E2EAE4"
                      />

                      <XAxis
                        dataKey="name"
                        tick={false}
                        axisLine={false}
                      />

                      <YAxis
                        tick={{ fontSize: 10 }}
                        tickFormatter={v => fa(v)}
                        width={45}
                        axisLine={false}
                      />

                      <Tooltip
                        cursor={{ fill: '#F2F7F3' }}
                        content={({ active, payload }) => {
                          const row = payload?.[0]?.payload;

                          if (!active || !row) return null;

                          return (
                            <div dir="rtl" className="bg-white border rounded-xl shadow-lg p-3 text-xs">
                              <p className="font-bold mb-2">
                                {row.name}
                              </p>
                              <p>{money(row.amount)}</p>
                              <p className="mt-1 text-gray-500">
                                تجمعی: {money(row.cumulative)}
                              </p>
                            </div>
                          );
                        }}
                      />

                      <Bar
                        dataKey="base"
                        stackId="valuation"
                        fill="transparent"
                        isAnimationActive={false}
                      />

                      <Bar
                        dataKey="change"
                        stackId="valuation"
                        radius={[4, 4, 0, 0]}
                      >
                        {chartData.map((row: any, i: number) => (
                          <Cell
                            key={i}
                            fill={
                              row.final
                                ? '#04241D'
                                : row.decrease
                                  ? '#B96D57'
                                  : '#8ECFAF'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="space-y-1 mt-4">
                {waterfall.map((item: any, index: number) => (
                  <div
                    key={index}
                    className="flex justify-between items-center gap-3 border-b border-gray-100 py-3 text-xs"
                  >
                    <span className="text-gray-600 leading-6">
                      {item.title}
                    </span>

                    <span className={
                      'font-bold shrink-0 ' +
                      ((num(item.amount) ?? 0) < 0
                        ? 'text-red-700'
                        : 'text-[#174C38]')
                    }>
                      {money(item.amount)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center bg-[#EAF4EE] rounded-xl p-4 mt-4 gap-3">
                <span className="text-xs font-bold">
                  ارزش نهایی
                </span>
                <span className="font-bold text-sm">
                  {money(finalValue)}
                </span>
              </div>
            </section>
          )}

          {/* Sensitivity */}
          {validRange && (
            <section className="rounded-2xl border border-[#DDE8E1] p-4 bg-white">

              <h4 className="font-bold text-sm mb-5">
                تحلیل حساسیت ارزش اقتصادی
              </h4>

              <div className="flex justify-between gap-3 text-xs">
                <div>
                  <p className="text-gray-500 mb-2">
                    حداقل ارزش
                  </p>
                  <p className="font-bold">
                    {money(min)}
                  </p>
                </div>

                <div className="text-left">
                  <p className="text-gray-500 mb-2">
                    حداکثر ارزش
                  </p>
                  <p className="font-bold">
                    {money(max)}
                  </p>
                </div>
              </div>

              <div dir="rtl" className="relative bg-[#D5E9DD] h-3 rounded-full mt-6 mb-6">
                {position !== null && (
                  <div
                    className="absolute -top-1 h-5 w-1.5 rounded-full bg-[#04241D]"
                    style={{ right: `${position}%` }}
                  />
                )}
              </div>

              <div className="text-xs text-gray-600 leading-7">
                سطح اطمینان تحلیل حساسیت:
                {' '}
                {percent(sensitivity?.confidence_level)}
              </div>

              {finalValue !== null &&
                (finalValue < min! || finalValue > max!) && (
                <p className="text-xs text-amber-700 mt-2">
                  ارزش محاسبه‌شده خارج از بازه گزارش‌شده است.
                </p>
              )}

              {stale && (
                <p className="text-xs text-amber-700 mt-2 leading-6">
                  سازگاری تحلیل حساسیت با آخرین ورودی‌ها
                  نیازمند بررسی است.
                </p>
              )}
            </section>
          )}

          {/* Labor breakdown */}
          {labor.length > 0 && (
            <section className="rounded-2xl border border-[#DDE8E1] p-4 bg-white">
              <h4 className="font-bold text-sm mb-4">
                جزئیات هزینه نیروی انسانی
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right whitespace-nowrap">
                  <thead className="bg-[#F0F6F2]">
                    <tr>
                      <th className="p-3">نقش</th>
                      <th className="p-3">نفر-ماه</th>
                      <th className="p-3">نرخ ماهانه</th>
                      <th className="p-3">هزینه کل</th>
                    </tr>
                  </thead>

                  <tbody>
                    {labor.map((row: any, i: number) => {
                      const months = num(row.person_months);
                      const rate = num(row.monthly_rate);

                      return (
                        <tr key={i} className="border-b border-gray-100">
                          <td className="p-3">{row.role}</td>
                          <td className="p-3">{fa(months)}</td>
                          <td className="p-3">{money(rate)}</td>
                          <td className="p-3 font-bold">
                            {money(
                              months !== null && rate !== null
                                ? months * rate
                                : null
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between gap-2 mt-4 text-sm font-bold">
                <span>هزینه مستقیم گزارش‌شده</span>
                <span>{money(details.summary?.labor_cost)}</span>
              </div>
            </section>
          )}
        </>
      )}

      {/* Current method inputs */}
      {data?.method_inputs && (
        <section className="rounded-xl border border-[#DDE8E1] bg-white overflow-hidden">

          <button
            type="button"
            onClick={() => setShowInputs(!showInputs)}
            className="w-full p-4 flex items-center justify-between text-sm font-bold hover:bg-[#F2F7F3]"
          >
            <span className="flex items-center gap-2">
              <Layers size={17} />
              پارامترهای فعلی پرونده
            </span>

            {showInputs
              ? <ChevronUp size={18} />
              : <ChevronDown size={18} />}
          </button>

          {showInputs && (
            <div className="p-4 border-t border-[#DDE8E1]">
              <p className="text-xs text-gray-500 leading-6 mb-3">
                این اطلاعات از ورودی‌های فعلی پرونده
                دریافت شده‌اند و الزاماً همان ورودی‌های
                آخرین محاسبه نیستند.
              </p>

              <div className="grid grid-cols-2 gap-x-5">
                {inputFields.map(([key, label, suffix]) => (
                  <Field
                    key={key}
                    label={label}
                    value={
                      num(inputs[key]) !== null
                        ? `${fa(inputs[key])} ${suffix}`
                        : null
                    }
                  />
                ))}

                <Field
                  label="هزینه مواد و زیرساخت"
                  value={money(inputs.material_infra_cost)}
                />

                <Field
                  label="درآمد جاری"
                  value={money(inputs.current_revenue)}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Case metadata */}
      <section className="rounded-xl border border-[#DDE8E1] bg-white overflow-hidden">

        <button
          type="button"
          onClick={() => setShowDetails(!showDetails)}
          className="w-full p-4 flex items-center justify-between text-sm font-bold hover:bg-[#F2F7F3]"
        >
          <span className="flex items-center gap-2">
            <Building2 size={17} />
            مشخصات دارایی و پرونده
          </span>

          {showDetails
            ? <ChevronUp size={18} />
            : <ChevronDown size={18} />}
        </button>

        {showDetails && (
          <div className="p-4 border-t border-[#DDE8E1] grid grid-cols-2 gap-x-5">
            <Field label="سازمان" value={asset.organization_name} />
            <Field label="واحد سازمانی" value={asset.department_name} />
            <Field label="شناسه دارایی" value={asset.id} />
            <Field label="شناسه پرونده" value={valuationCase.id} />
            <Field label="روش ارزش‌گذاری" value={methodName} />
            <Field label="واحد پول منبع" value={currency} />
            <Field
              label="وضعیت پرونده"
              value={
                valuationCase.status === 'completed'
                  ? 'تکمیل‌شده'
                  : valuationCase.status === 'registered'
                    ? 'ثبت‌شده'
                    : valuationCase.status
              }
            />
            <Field label="شماره گواهی" value={valuationCase.certificate_no} />
            <Field label="تاریخ مؤثر" value={valuationCase.effective_date} />
            <Field label="ارزش‌گذاری مجدد" value={valuationCase.next_revaluation_date} />
          </div>
        )}
      </section>

      {Array.isArray(data?.warnings) &&
        data.warnings.length > 0 && (
          <div className="flex gap-2 text-xs text-gray-500 leading-6">
            <Info size={16} className="shrink-0 mt-1" />
            <span>
              {data.warnings.length} هشدار در فرایند
              تجمیع اطلاعات ثبت شده است.
              رکوردهای نامرتبط در نتیجه استفاده نشده‌اند.
            </span>
          </div>
        )}

      <footer className="flex flex-wrap justify-between gap-3 text-[10px] text-gray-500 px-1">

        <span className="flex items-center gap-1">
          <ShieldCheck size={14} />
          داده‌های دریافتی از سامانه متا
        </span>

        {result.updated_at && (
          <span className="flex items-center gap-1">
            <Clock3 size={14} />
            {new Date(result.updated_at).toLocaleDateString('fa-IR')}
          </span>
        )}

      </footer>
    </div>
  );
}
