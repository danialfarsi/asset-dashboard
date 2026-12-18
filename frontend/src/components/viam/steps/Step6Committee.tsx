'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';
import { PersonSelector } from '@/components/viam/PersonSelector';
import { personService } from '@/services/viam/persons';
import type { OrganizationalPerson } from '@/types/viam/person';

type VotingRule = 'majority' | 'two_thirds' | 'consensus';

interface Specialty {
  code: string;
  label: string;
  reasons: string[];
}

interface Recommendation {
  committeeName: string;
  governanceModel: string;
  description: string;
  recommendedChair: {
    personId: number | null;
    name: string;
    position: string;
  };
  recommendedMinimumVoters: number;
  votingRule: VotingRule;
  meetingFrequency: string;
  reportingAuthority: string;
  specialties: Specialty[];
  risks: string[];
}

interface Member {
  key: number;
  person: OrganizationalPerson | null;
  role: 'member' | 'advisor';
  specialties: string[];
  hasVotingRight: boolean;
}

interface Props {
  onComplete: (
    data: Record<string, unknown>
  ) => void | Promise<void>;
  initialData?: {
    committeeName?: string;
    chair?: unknown;
    chairPersonId?: number;
    secretaryPersonId?: number;
  };
}

const specialties = [
  ['strategy', 'راهبرد و توسعه کسب‌وکار'],
  ['finance', 'مالی و ارزش‌گذاری'],
  ['legal', 'حقوقی و مالکیت فکری'],
  ['knowledge', 'مدیریت دانش'],
  ['technology', 'فناوری و نوآوری'],
  ['operations', 'عملیات و فرآیندهای سازمانی'],
];

const governanceLabels: Record<string, string> = {
  centralized: 'متمرکز',
  network: 'شبکه‌ای',
  federal: 'فدرال',
  hybrid: 'ترکیبی',
};

const reportingLabels: Record<string, string> = {
  executive: 'مدیریت عالی سازمان',
  sponsor: 'حامی اجرایی',
  committee: 'کمیته راهبری',
  host: 'مرجع میزبان واحد',
};

const panel =
  'rounded-2xl border border-slate-200 bg-white p-5 space-y-4';

const field =
  'w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-emerald-500';

function SpecialtySelector({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-slate-500">
        حوزه‌های تخصصی
      </p>
      <div className="flex flex-wrap gap-2">
        {specialties.map(([code, label]) => (
          <button
            key={code}
            type="button"
            disabled={disabled}
            aria-pressed={value.includes(code)}
            onClick={() =>
              onChange(
                value.includes(code)
                  ? value.filter(item => item !== code)
                  : [...value, code]
              )
            }
            className={`rounded-lg border px-3 py-2 text-xs transition ${
              value.includes(code)
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Step6Committee({
  onComplete,
  initialData,
}: Props) {
  const params = useParams();
  const id = Number(params.id);

  const [recommendation, setRecommendation] =
    useState<Recommendation | null>(null);

  const [name, setName] =
    useState(initialData?.committeeName || '');

  const [chair, setChair] =
    useState<OrganizationalPerson | null>(null);

  const [secretary, setSecretary] =
    useState<OrganizationalPerson | null>(null);

  const [chairSpecialties, setChairSpecialties] =
    useState<string[]>([]);

  const [secretarySpecialties, setSecretarySpecialties] =
    useState<string[]>([]);

  const [secretaryVote, setSecretaryVote] = useState(true);

  const [members, setMembers] = useState<Member[]>([]);

  const [rule, setRule] =
    useState<VotingRule>('majority');

  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectingChair, setSelectingChair] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const nextKey = useRef(1);
  const submitLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError('');
    setRecommendation(null);

    api.get<Recommendation>(
      `/intangible/viam/establishment-requests/${id}/committee_recommendation/`,
      { signal: controller.signal }
    )
      .then(({ data }) => {
        if (controller.signal.aborted) return;

        setRecommendation(data);
        setName(prev => prev || data.committeeName);
        setRule(data.votingRule);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('دریافت پیشنهاد ساختار کمیته ناموفق بود.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [id, retry]);

  useEffect(() => {
    setAccepted(false);
  }, [
    name,
    chair,
    secretary,
    chairSpecialties,
    secretarySpecialties,
    secretaryVote,
    members,
    rule,
  ]);

  const selectedIds = [
    chair?.id,
    secretary?.id,
    ...members.map(member => member.person?.id),
  ].filter((value): value is number =>
    typeof value === 'number'
  );

  const voterCount =
    Number(Boolean(chair)) +
    Number(Boolean(secretary) && secretaryVote) +
    members.filter(member =>
      member.person &&
      member.role === 'member' &&
      member.hasVotingRight
    ).length;

  const quorum = voterCount
    ? Math.floor(voterCount / 2) + 1
    : 0;

  const requiredVotes =
    voterCount === 0
      ? 0
      : rule === 'majority'
        ? Math.floor(voterCount / 2) + 1
        : rule === 'two_thirds'
          ? Math.ceil(voterCount * 2 / 3)
          : voterCount;

  const covered = new Set([
    ...(chair ? chairSpecialties : []),
    ...(secretary ? secretarySpecialties : []),
    ...members
      .filter(member => member.person)
      .flatMap(member => member.specialties),
  ]);

  const recommendedSpecialties =
    recommendation?.specialties || [];

  const coveredCount = recommendedSpecialties.filter(
    item => covered.has(item.code)
  ).length;

  const coverage = recommendedSpecialties.length
    ? Math.round(
        coveredCount / recommendedSpecialties.length * 100
      )
    : 0;

  function updateMember(
    key: number,
    changes: Partial<Member>
  ) {
    setMembers(prev =>
      prev.map(member =>
        member.key === key
          ? { ...member, ...changes }
          : member
      )
    );
  }

  function addMember() {
    const key = nextKey.current++;

    setMembers(prev => [
      ...prev,
      {
        key,
        person: null,
        role: 'member',
        specialties: [],
        hasVotingRight: true,
      },
    ]);
  }

  async function selectRecommendedChair() {
    const personId =
      recommendation?.recommendedChair.personId;

    if (!personId || selectingChair) return;

    setSelectingChair(true);
    setError('');

    try {
      const person = await personService.retrieve(personId);

      if (
        !person.is_active ||
        person.affiliation_type !== 'internal' ||
        selectedIds
          .filter(value => value !== chair?.id)
          .includes(person.id)
      ) {
        throw new Error('Invalid chair');
      }

      setChair(person);
      setChairSpecialties([]);
    } catch {
      setError(
        'حامی پیشنهادی قابل انتخاب نیست؛ رئیس دیگری معرفی کنید.'
      );
    } finally {
      setSelectingChair(false);
    }
  }

  const valid =
    Boolean(recommendation) &&
    name.trim().length > 0 &&
    name.trim().length <= 255 &&
    Boolean(chair && secretary) &&
    chair?.affiliation_type === 'internal' &&
    secretary?.affiliation_type === 'internal' &&
    selectedIds.length === new Set(selectedIds).size &&
    members.every(member =>
      member.person?.is_active &&
      (
        member.person.affiliation_type === 'internal' ||
        member.role === 'advisor'
      )
    ) &&
    voterCount >= 3 &&
    accepted;

  async function submit() {
    if (!valid || submitLock.current) return;

    submitLock.current = true;
    setSubmitting(true);
    setError('');

    try {
      await onComplete({
        committeeName: name.trim(),
        chairPersonId: chair?.id,
        secretaryPersonId: secretary?.id,
        chairSpecialties,
        secretarySpecialties,
        secretaryHasVotingRight: secretaryVote,
        members: members.map(member => ({
          personId: member.person?.id,
          role: member.role,
          specialties: member.specialties,
          hasVotingRight:
            member.role === 'member' &&
            member.hasVotingRight,
        })),
        votingRule: rule,
        accepted: true,
      });
    } catch {
      setError('ثبت ساختار کمیته ناموفق بود.');
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const disabled = submitting || selectingChair;

  if (loading) {
    return (
      <div className={panel}>
        در حال تحلیل اطلاعات مراحل قبلی...
      </div>
    );
  }

  if (!recommendation) {
    return (
      <div className={panel}>
        <p className="text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => setRetry(value => value + 1)}
          className="rounded-xl bg-slate-100 px-4 py-2"
        >
          تلاش مجدد
        </button>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-5 text-slate-800">

      <div className="rounded-2xl bg-emerald-950 p-6 text-white">
        <p className="text-xs text-emerald-300">
          VIAM-01 / STEP 06
        </p>

        <h2 className="mt-2 text-xl font-bold">
          طراحی کمیته راهبری
        </h2>

        <p className="mt-3 text-sm leading-7 text-emerald-100">
          ترکیب اشخاص، تخصص‌ها و سازوکار تصمیم‌گیری
          واحد مجازی مدیریت دارایی‌های نامشهود را مشخص کنید.
        </p>
      </div>

      <section className={panel}>
        <h3 className="font-bold text-emerald-800">
          پیشنهاد اختصاصی موتور قواعد
        </h3>

        <p className="text-sm leading-7">
          {recommendation.description}
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [
              'مدل حکمرانی',
              governanceLabels[
                recommendation.governanceModel
              ],
            ],
            [
              'تعداد پیشنهادی اعضای دارای رأی',
              recommendation.recommendedMinimumVoters,
            ],
            [
              'دوره جلسات',
              recommendation.meetingFrequency,
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-xl bg-slate-50 p-4"
            >
              <p className="text-xs text-slate-500">
                {label}
              </p>
              <p className="mt-2 font-bold">{value}</p>
            </div>
          ))}
        </div>

        <p className="text-sm">
          مرجع پاسخ‌گویی واحد:
          {' '}
          {reportingLabels[
            recommendation.reportingAuthority
          ]}
        </p>

        {recommendation.risks.map(risk => (
          <p
            key={risk}
            className="rounded-lg bg-amber-50 p-3 text-xs leading-6 text-amber-800"
          >
            {risk}
          </p>
        ))}
      </section>

      <section className={panel}>
        <h3 className="font-bold">هویت و ساختار کمیته</h3>

        <label className="block space-y-2 text-sm">
          <span>نام کمیته</span>
          <input
            className={field}
            value={name}
            maxLength={255}
            disabled={disabled}
            onChange={event => setName(event.target.value)}
          />
        </label>

        {initialData?.chair != null &&
          !initialData.chairPersonId && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm">
              ساختار قبلی مبتنی بر حساب کاربران بوده است.
              اشخاص را از رجیستری سازمان مجدداً انتخاب کنید.
            </p>
          )}

        <div className="rounded-xl border p-4 space-y-4">
          <h4 className="font-semibold">رئیس کمیته</h4>

          {recommendation.recommendedChair.name && (
            <div className="rounded-lg bg-emerald-50 p-3 text-sm">
              <p>
                پیشنهاد موتور:
                {' '}
                {recommendation.recommendedChair.name}
              </p>

              <button
                type="button"
                disabled={
                  disabled ||
                  !recommendation.recommendedChair.personId
                }
                onClick={selectRecommendedChair}
                className="mt-2 rounded-lg bg-emerald-700 px-3 py-2 text-white disabled:opacity-50"
              >
                انتخاب حامی به‌عنوان رئیس
              </button>
            </div>
          )}

          <PersonSelector
            label="انتخاب رئیس"
            value={chair}
            internalOnly
            disabled={disabled}
            excludedIds={selectedIds.filter(
              value => value !== chair?.id
            )}
            onChange={person => {
              setChair(person);
              setChairSpecialties([]);
            }}
          />

          <SpecialtySelector
            value={chairSpecialties}
            onChange={setChairSpecialties}
            disabled={disabled || !chair}
          />

          <p className="text-xs text-emerald-700">
            رئیس دارای حق رأی است.
          </p>
        </div>

        <div className="rounded-xl border p-4 space-y-4">
          <h4 className="font-semibold">دبیر کمیته</h4>

          <PersonSelector
            label="انتخاب دبیر"
            value={secretary}
            internalOnly
            disabled={disabled}
            excludedIds={selectedIds.filter(
              value => value !== secretary?.id
            )}
            onChange={person => {
              setSecretary(person);
              setSecretarySpecialties([]);
            }}
          />

          <SpecialtySelector
            value={secretarySpecialties}
            onChange={setSecretarySpecialties}
            disabled={disabled || !secretary}
          />

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={secretaryVote}
              disabled={disabled}
              onChange={event =>
                setSecretaryVote(event.target.checked)
              }
            />
            دبیر دارای حق رأی باشد
          </label>
        </div>
      </section>

      <section className={panel}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold">اعضا و مشاوران</h3>

          <button
            type="button"
            disabled={disabled || members.length >= 100}
            onClick={addMember}
            className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800"
          >
            + افزودن شخص
          </button>
        </div>

        {members.length === 0 && (
          <p className="text-sm text-slate-500">
            هنوز عضو یا مشاوری اضافه نشده است.
          </p>
        )}

        {members.map((member, index) => (
          <div
            key={member.key}
            className="rounded-xl border p-4 space-y-4"
          >
            <div className="flex justify-between">
              <h4 className="text-sm font-bold">
                شخص {index + 1}
              </h4>

              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  setMembers(prev =>
                    prev.filter(item =>
                      item.key !== member.key
                    )
                  )
                }
                className="text-xs text-red-600"
              >
                حذف
              </button>
            </div>

            <PersonSelector
              label="انتخاب شخص سازمانی"
              value={member.person}
              disabled={disabled}
              excludedIds={selectedIds.filter(
                value => value !== member.person?.id
              )}
              onChange={person => {
                const external =
                  person?.affiliation_type === 'external';

                updateMember(member.key, {
                  person,
                  specialties: [],
                  role: external
                    ? 'advisor'
                    : member.role,
                  hasVotingRight: external
                    ? false
                    : member.hasVotingRight,
                });
              }}
            />

            <label className="block space-y-2 text-sm">
              <span>نقش در کمیته</span>
              <select
                className={field}
                value={member.role}
                disabled={disabled}
                onChange={event => {
                  const role = event.target.value as
                    'member' | 'advisor';

                  updateMember(member.key, {
                    role,
                    hasVotingRight: role === 'member',
                  });
                }}
              >
                <option
                  value="member"
                  disabled={
                    member.person?.affiliation_type ===
                    'external'
                  }
                >
                  عضو اصلی
                </option>
                <option value="advisor">مشاور</option>
              </select>
            </label>

            <SpecialtySelector
              value={member.specialties}
              disabled={disabled || !member.person}
              onChange={value =>
                updateMember(member.key, {
                  specialties: value,
                })
              }
            />

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={member.hasVotingRight}
                disabled={
                  disabled || member.role === 'advisor'
                }
                onChange={event =>
                  updateMember(member.key, {
                    hasVotingRight: event.target.checked,
                  })
                }
              />
              دارای حق رأی
            </label>
          </div>
        ))}
      </section>

      <section className={panel}>
        <div className="flex justify-between">
          <h3 className="font-bold">پوشش تخصصی کمیته</h3>
          <span className="font-bold text-emerald-700">
            {coverage}٪
          </span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-emerald-600 transition-all"
            style={{ width: `${coverage}%` }}
          />
        </div>

        {recommendedSpecialties.map(item => (
          <div
            key={item.code}
            className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm"
          >
            <span>{item.label}</span>
            <span
              className={
                covered.has(item.code)
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }
            >
              {covered.has(item.code)
                ? 'پوشش داده شده'
                : 'نیازمند توجه'}
            </span>
          </div>
        ))}

        <p className="text-xs leading-6 text-slate-500">
          پوشش تخصصی توصیه موتور است و بر اساس تخصص‌های
          اظهارشده محاسبه می‌شود.
        </p>
      </section>

      <section className={panel}>
        <h3 className="font-bold">نظام تصمیم‌گیری</h3>

        <label className="block space-y-2 text-sm">
          <span>قاعده تصویب مصوبات</span>
          <select
            className={field}
            value={rule}
            disabled={disabled}
            onChange={event =>
              setRule(event.target.value as VotingRule)
            }
          >
            <option value="majority">اکثریت مطلق</option>
            <option value="two_thirds">حداقل دوسوم</option>
            <option value="consensus">اجماع</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['تعداد اشخاص', selectedIds.length],
            ['دارای حق رأی', voterCount],
            ['حد نصاب حضور', quorum],
            ['آرای موافق در حضور کامل', requiredVotes],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-xl bg-slate-50 p-4"
            >
              <p className="text-xs text-slate-500">
                {label}
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-800">
                {value}
              </p>
            </div>
          ))}
        </div>

        {voterCount < 3 ? (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            حداقل سه شخص دارای حق رأی لازم است.
          </p>
        ) : voterCount <
          recommendation.recommendedMinimumVoters ? (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            تعداد اعضای دارای رأی کمتر از پیشنهاد موتور است.
          </p>
        ) : null}
      </section>

      <section className={panel}>
        <h3 className="font-bold">اصول حاکم بر کمیته</h3>

        <div className="space-y-2 text-sm text-slate-600">
          {[
            'اعلام و مدیریت تعارض منافع',
            'رعایت محرمانگی اطلاعات',
            'مستندسازی تصمیمات و مصوبات',
            'ارجاع تصمیمات خارج از حدود اختیار',
          ].map(item => (
            <p key={item}>✓ {item}</p>
          ))}
        </div>

        <div className="rounded-xl bg-slate-50 p-4 text-sm leading-7">
          کمیته پس از تأیید نهایی استقرار آماده
          انتقال به بخش عملیاتی خواهد بود.
          عضویت در کمیته به معنی ایجاد حساب کاربری
          یا اعطای دسترسی به سامانه نیست.
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6">
          <input
            type="checkbox"
            className="mt-1"
            checked={accepted}
            disabled={disabled}
            onChange={event =>
              setAccepted(event.target.checked)
            }
          />
          ساختار کمیته، ترکیب اعضا و قواعد تصمیم‌گیری
          را تأیید می‌کنم.
        </label>

        {error && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={!valid || disabled}
          onClick={submit}
          className="w-full rounded-xl bg-emerald-700 p-4 font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting
            ? 'در حال ثبت ساختار کمیته...'
            : 'تأیید کمیته و ادامه استقرار'}
        </button>
      </section>

    </div>
  );
}
