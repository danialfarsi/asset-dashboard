'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';

type Assessment = {
  decisionCentralization: number;
  autonomy: number;
  distribution: number;
  expertise: number;
  control: number;
  legalStructure: string;
};

type Ranking = {
  model: string;
  label: string;
  score: number;
  eligible: boolean;
  explanation: string;
  limitations: string[];
};

type Recommendation = {
  engine_version: string;
  recommended_model: string;
  recommended_deployment: string;
  rankings: Ranking[];
  risks: string[];
};

interface Props {
  onComplete: (
    data: Record<string, unknown>
  ) => void | Promise<void>;
  initialData?: {
    assessment?: Assessment;
    model?: string;
    deploymentStrategy?: string;
    reason?: string;
  };
}

const questions = [
  {
    key: 'decisionCentralization',
    title: 'ساختار تصمیم‌گیری سازمان',
    options: ['غیرمتمرکز', 'نیمه‌متمرکز', 'متمرکز'],
  },
  {
    key: 'autonomy',
    title: 'میزان استقلال بخش‌های سازمان',
    options: ['محدود', 'متوسط', 'زیاد'],
  },
  {
    key: 'distribution',
    title: 'پراکندگی جغرافیایی سازمان',
    options: ['تک‌مکانی', 'چندمکانی محدود', 'گسترده'],
  },
  {
    key: 'expertise',
    title: 'ظرفیت کارشناسی مدیریت دارایی‌های نامشهود',
    options: ['محدود', 'متوسط', 'توسعه‌یافته'],
  },
  {
    key: 'control',
    title: 'نیاز به کنترل و نظارت مرکزی',
    options: ['کم', 'متوسط', 'زیاد'],
  },
] as const;

const deployments = [
  {
    value: 'pilot_first',
    label: 'پایلوت محدود و توسعه تدریجی',
  },
  {
    value: 'phased',
    label: 'استقرار مرحله‌ای در سازمان',
  },
  {
    value: 'integration',
    label: 'یکپارچه‌سازی و ارتقای نظام موجود',
  },
];

export function Step3Governance({
  onComplete,
  initialData,
}: Props) {

  const params = useParams();
  const id = Number(params.id);

  const [assessment, setAssessment] = useState<Assessment>(
    initialData?.assessment || {
      decisionCentralization: 0,
      autonomy: 0,
      distribution: 0,
      expertise: 0,
      control: 0,
      legalStructure: '',
    }
  );

  const [result, setResult] =
    useState<Recommendation | null>(null);

  const [model, setModel] =
    useState(initialData?.model || '');

  const [deployment, setDeployment] =
    useState(initialData?.deploymentStrategy || '');

  const [reason, setReason] =
    useState(initialData?.reason || '');

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const ready =
    questions.every(q =>
      [1, 2, 3].includes(assessment[q.key])
    ) &&
    ['single', 'group'].includes(
      assessment.legalStructure
    );

  const selected = result?.rankings.find(
    item => item.model === model
  );

  function update<K extends keyof Assessment>(
    key: K,
    value: Assessment[K]
  ) {
    setAssessment(prev => ({ ...prev, [key]: value }));
    setResult(null);
    setModel('');
    setDeployment('');
    setReason('');
    setError('');
  }

  async function analyze() {
    if (!ready || loading || submitting) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await api.post<Recommendation>(
        `/intangible/viam/establishment-requests/${id}/governance_recommendation/`,
        { assessment }
      );

      setResult(response.data);
      setModel(response.data.recommended_model);
      setDeployment(response.data.recommended_deployment);

    } catch {
      setError(
        'تحلیل ساختار سازمان ناموفق بود. دوباره تلاش کنید.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (
      submitting ||
      !result ||
      !selected?.eligible ||
      !deployment ||
      !reason.trim()
    ) return;

    setSubmitting(true);

    try {
      await onComplete({
        assessment,
        model,
        deploymentStrategy: deployment,
        reason: reason.trim(),
        completed: true,
      });
    } catch {
      setError('ثبت تصمیم نهایی ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-6">

      <header className="rounded-2xl bg-emerald-900 p-6 text-white">
        <p className="text-xs tracking-wider text-emerald-200">
          VIAM GOVERNANCE ADVISOR
        </p>
        <h3 className="mt-2 text-xl font-black">
          طراحی نظام حکمرانی واحد مجازی
        </h3>
        <p className="mt-3 text-sm leading-7 text-emerald-100">
          مدل توزیع اختیارات و راهبرد استقرار را
          متناسب با ویژگی‌های سازمان طراحی کنید.
          در این مرحله نیازی به معرفی واحدها نیست.
        </p>
      </header>

      <fieldset
        disabled={loading || submitting}
        className="space-y-5 rounded-2xl border border-slate-200 p-5"
      >
        <h4 className="font-bold">
          ۱. شناخت ساختار سازمان
        </h4>

        {questions.map((q, index) => (
          <section key={q.key} className="space-y-3">
            <p className="text-sm font-medium">
              {(index + 1).toLocaleString('fa-IR')}.
              {' '}{q.title}
            </p>

            <div className="grid gap-2 sm:grid-cols-3">
              {q.options.map((label, i) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={assessment[q.key] === i + 1}
                  onClick={() => update(q.key, i + 1)}
                  className={`rounded-xl border p-3 text-sm transition ${
                    assessment[q.key] === i + 1
                      ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
        ))}

        <section className="space-y-3">
          <p className="text-sm font-medium">
            ۶. ساختار حقوقی سازمان
          </p>

          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ['single', 'سازمان مستقل'],
              ['group', 'دارای شرکت‌های تابعه'],
            ].map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={assessment.legalStructure === value}
                onClick={() => update('legalStructure', value)}
                className={`rounded-xl border p-4 text-sm ${
                  assessment.legalStructure === value
                    ? 'border-emerald-500 bg-emerald-50 font-bold'
                    : 'border-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <button
          type="button"
          disabled={!ready || loading || submitting}
          onClick={analyze}
          className="w-full rounded-xl bg-emerald-700 p-4 font-bold text-white disabled:opacity-40"
        >
          {loading
            ? 'در حال تحلیل ساختار سازمان...'
            : 'تحلیل و پیشنهاد مدل حکمرانی'}
        </button>
      </fieldset>

      {result && (
        <fieldset
          disabled={submitting}
          className="space-y-5"
        >

          <section className="space-y-4 rounded-2xl border border-slate-200 p-5">
            <h4 className="font-bold">
              ۲. نتایج تحلیل و انتخاب مدل
            </h4>

            {result.rankings.map(item => (
              <button
                type="button"
                key={item.model}
                disabled={!item.eligible}
                aria-pressed={model === item.model}
                onClick={() => setModel(item.model)}
                className={`w-full rounded-2xl border p-4 text-right ${
                  model === item.model
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-200 bg-white'
                } disabled:opacity-60`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold">
                    {item.label}
                  </span>

                  {item.model === result.recommended_model && (
                    <span className="text-xs font-bold text-emerald-700">
                      پیشنهاد سیستم
                    </span>
                  )}

                  <span className="text-sm font-bold">
                    {item.score.toLocaleString('fa-IR')} از ۱۰۰
                  </span>
                </div>

                <div className="mt-3 h-2 rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${item.score}%` }}
                  />
                </div>

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {item.explanation}
                </p>

                {!item.eligible && (
                  <p className="mt-2 text-xs font-bold text-amber-800">
                    ناسازگار با قواعد فعلی
                  </p>
                )}

                {item.limitations.map((risk, i) => (
                  <p key={i} className="mt-2 text-xs text-amber-800">
                    {risk}
                  </p>
                ))}
              </button>
            ))}

            <p className="text-xs text-slate-500">
              امتیازها بیانگر سازگاری با قواعد پیشنهادی هستند،
              نه احتمال موفقیت استقرار.
            </p>
          </section>

          {result.risks.length > 0 && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <h4 className="font-bold text-amber-900">
                ملاحظات استقرار
              </h4>
              <ul className="mt-3 list-disc space-y-2 pr-5 text-sm text-amber-800">
                {result.risks.map((risk, i) => (
                  <li key={i}>{risk}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-4 rounded-2xl border border-slate-200 p-5">
            <h4 className="font-bold">
              ۳. تصمیم نهایی سازمان
            </h4>

            <p className="text-sm font-medium">
              راهبرد استقرار
            </p>

            {deployments.map(item => (
              <label
                key={item.value}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm"
              >
                <input
                  type="radio"
                  name="deploymentStrategy"
                  checked={deployment === item.value}
                  onChange={() => setDeployment(item.value)}
                  className="accent-emerald-600"
                />
                {item.label}

                {item.value === result.recommended_deployment && (
                  <span className="text-xs text-emerald-700">
                    پیشنهاد سیستم
                  </span>
                )}
              </label>
            ))}

            {(model !== result.recommended_model ||
              deployment !== result.recommended_deployment) && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-800">
                تصمیم شما با پیشنهاد سیستم متفاوت است.
                دلیل این تفاوت را برای سوابق ممیزی ثبت کنید.
              </p>
            )}

            <label className="block space-y-2 text-sm font-medium">
              <span>دلیل تصمیم نهایی *</span>
              <textarea
                value={reason}
                onChange={e => setReason(e.target.value)}
                maxLength={4000}
                rows={4}
                placeholder="دلایل انتخاب مدل حکمرانی و راهبرد استقرار..."
                className="w-full rounded-xl border border-slate-200 p-4"
              />
            </label>

            <button
              type="button"
              disabled={
                !selected?.eligible ||
                !deployment ||
                !reason.trim() ||
                submitting
              }
              onClick={submit}
              className="w-full rounded-xl bg-emerald-700 p-4 font-bold text-white disabled:opacity-40"
            >
              {submitting
                ? 'در حال ثبت تصمیم...'
                : 'تأیید مدل حکمرانی و ادامه'}
            </button>

            <p className="text-xs text-slate-500">
              نسخه موتور تصمیم‌گیری: {result.engine_version}
            </p>
          </section>
        </fieldset>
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
