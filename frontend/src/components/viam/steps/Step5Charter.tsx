'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';

type Article = {
  number: number;
  title: string;
  content: string;
};

type Charter = {
  title: string;
  version: string;
  engine_version: string;
  generation_method: string;
  vision: string;
  mission: string;
  meeting_frequency: string;
  articles: Article[];
};

interface Props {
  onComplete: (
    data: Record<string, unknown>
  ) => void | Promise<void>;
  initialData?: Partial<Charter>;
}

export function Step5Charter({
  onComplete,
  initialData,
}: Props) {

  const params = useParams();
  const id = Number(params.id);

  const [charter, setCharter] = useState<Charter | null>(null);
  const [vision, setVision] = useState(initialData?.vision || '');
  const [mission, setMission] = useState(initialData?.mission || '');

  const [frequency, setFrequency] = useState(
    initialData?.meeting_frequency || 'ماهانه'
  );

  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function generate() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get<Charter>(
          `/intangible/viam/establishment-requests/${id}/charter_draft/`
        );

        if (cancelled) return;

        setCharter(response.data);

        setVision(prev => prev || response.data.vision);
        setMission(prev => prev || response.data.mission);

      } catch {
        if (!cancelled) {
          setError(
            'تولید منشور ناموفق بود. اطلاعات مراحل قبلی را بررسی کنید.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    generate();

    return () => {
      cancelled = true;
    };
  }, [id, retry]);

  const valid =
    !!charter &&
    !!vision.trim() &&
    !!mission.trim() &&
    accepted;

  async function submit() {
    if (!valid || submitting) return;

    setSubmitting(true);
    setError('');

    try {
      await onComplete({
        vision: vision.trim(),
        mission: mission.trim(),
        meeting_frequency: frequency,
        accepted: true,
        completed: true,
      });
    } catch {
      setError('ثبت منشور ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-6">

      <header className="rounded-2xl bg-emerald-900 p-6 text-white">
        <p className="text-xs tracking-wider text-emerald-200">
          VIAM ADAPTIVE CHARTER ENGINE
        </p>

        <h3 className="mt-2 text-xl font-black">
          تدوین منشور اختصاصی سازمان
        </h3>

        <p className="mt-3 text-sm leading-7 text-emerald-100">
          منشور براساس اهداف تأسیس، اختیارات حامی اجرایی،
          مدل حکمرانی و جایگاه سازمانی تولید می‌شود.
        </p>
      </header>

      {loading && (
        <div className="rounded-xl border p-6 text-sm">
          در حال تولید منشور اختصاصی سازمان...
        </div>
      )}

      {charter && (
        <fieldset
          disabled={loading || submitting}
          className="space-y-5"
        >

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="font-bold text-emerald-900">
              پیش‌نویس اختصاصی منشور تولید شد
            </p>

            <p className="mt-2 text-xs leading-6 text-emerald-800">
              تولیدشده با موتور قواعد متا و اطلاعات
              ثبت‌شده چهار مرحله قبلی.
            </p>
          </div>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 md:p-8">

            <header className="border-b pb-6 text-center">
              <p className="text-xs tracking-widest text-slate-400">
                VIAM CHARTER
              </p>

              <h2 className="mt-4 text-xl font-black leading-9">
                {charter.title}
              </h2>

              <p className="mt-3 text-xs text-slate-500">
                نسخه {charter.version} | پیش‌نویس استقرار
              </p>
            </header>

            {charter.articles.map(article => (
              <section
                key={article.number}
                className="space-y-3 border-b border-slate-100 py-6"
              >

                <div className="flex items-center justify-between gap-3">
                  <h4 className="font-bold text-slate-800">
                    ماده {article.number.toLocaleString('fa-IR')}
                    {' — '}{article.title}
                  </h4>

                  <span className="text-xs text-slate-400">
                    {[2, 3].includes(article.number)
                      ? 'قابل ویرایش'
                      : 'تولید سیستمی'}
                  </span>
                </div>

                {article.number === 2 ? (
                  <textarea
                    value={vision}
                    maxLength={4000}
                    rows={5}
                    onChange={e => {
                      setVision(e.target.value);
                      setAccepted(false);
                    }}
                    className="w-full rounded-xl border border-slate-200 p-4 text-sm leading-8"
                  />
                ) : article.number === 3 ? (
                  <textarea
                    value={mission}
                    maxLength={4000}
                    rows={5}
                    onChange={e => {
                      setMission(e.target.value);
                      setAccepted(false);
                    }}
                    className="w-full rounded-xl border border-slate-200 p-4 text-sm leading-8"
                  />
                ) : (
                  <p className="text-sm leading-8 text-slate-700">
                    {article.content}
                  </p>
                )}

              </section>
            ))}

            <section className="space-y-3 pt-6">
              <label className="block text-sm font-bold">
                دوره پیشنهادی جلسات کمیته
              </label>

              <select
                value={frequency}
                onChange={e => {
                  setFrequency(e.target.value);
                  setAccepted(false);
                }}
                className="w-full rounded-xl border p-3"
              >
                <option>ماهانه</option>
                <option>فصلی</option>
                <option>شش‌ماهه</option>
              </select>

              <p className="text-xs text-slate-500">
                تشکیل و تعیین اعضای کمیته در مرحله ششم انجام می‌شود.
              </p>
            </section>

          </article>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-5">

            <input
              type="checkbox"
              checked={accepted}
              onChange={e => setAccepted(e.target.checked)}
              className="mt-1 accent-emerald-600"
            />

            <span className="text-sm leading-7">
              پیش‌نویس منشور را مطالعه کرده‌ام و
              محتوای آن را برای ادامه فرآیند استقرار تأیید می‌کنم.
            </span>

          </label>

          <button
            type="button"
            disabled={!valid || submitting}
            onClick={submit}
            className="w-full rounded-xl bg-emerald-700 p-4 font-bold text-white disabled:opacity-40"
          >
            {submitting
              ? 'در حال ثبت منشور...'
              : 'تأیید منشور و ادامه فرآیند استقرار'}
          </button>

          <p className="text-xs text-slate-400">
            Charter Engine v{charter.engine_version}
            {' · '}Rule-Based Generation
          </p>

        </fieldset>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}

          {!charter && (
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

    </div>
  );
}
