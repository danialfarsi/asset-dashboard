'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { personService } from '@/services/viam/persons';

import type {
  OrganizationalPerson,
  AvailableAccount,
  AffiliationType,
} from '@/types/viam/person';

type Mode = 'registry' | 'accounts' | 'new';

interface Props {
  label?: string;
  value: OrganizationalPerson | null;
  onChange: (person: OrganizationalPerson | null) => void;
  excludedIds?: number[];
  internalOnly?: boolean;
  disabled?: boolean;
}

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-emerald-500';

export function PersonSelector({
  label = 'انتخاب شخص سازمانی',
  value,
  onChange,
  excludedIds = [],
  internalOnly = false,
  disabled = false,
}: Props) {

  const user = useAuthStore(state => state.user);
  const canCreate = user?.role === 'org_admin';

  const [mode, setMode] = useState<Mode>('registry');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);

  const [persons, setPersons] = useState<OrganizationalPerson[]>([]);
  const [accounts, setAccounts] = useState<AvailableAccount[]>([]);

  const [account, setAccount] = useState<AvailableAccount | null>(null);
  const [name, setName] = useState('');
  const [position, setPosition] = useState('');

  const [affiliation, setAffiliation] =
    useState<AffiliationType>('internal');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (mode === 'new') {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError('');
    setPersons([]);
    setAccounts([]);
    setHasNext(false);

    const timer = setTimeout(async () => {
      try {
        if (mode === 'registry') {
          const result = await personService.list(
            search, page, controller.signal
          );

          if (controller.signal.aborted) return;

          setPersons(result.results);
          setHasNext(Boolean(result.next));

        } else {
          const result = await personService.availableAccounts(
            search, page, controller.signal
          );

          if (controller.signal.aborted) return;

          setAccounts(result.results);
          setHasNext(Boolean(result.next));
        }

      } catch {
        if (!controller.signal.aborted) {
          setError('دریافت اطلاعات ناموفق بود.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };

  }, [mode, search, page, retry, user?.organization_id]);

  function switchMode(next: Mode) {
    setMode(next);
    setSearch('');
    setPage(1);
    setAccount(null);
    setName('');
    setPosition('');
    setAffiliation('internal');
    setError('');
  }

  function eligible(person: OrganizationalPerson) {
    return (
      person.is_active &&
      !excludedIds.includes(person.id) &&
      (!internalOnly || person.affiliation_type === 'internal')
    );
  }

  async function createPerson() {
    if (
      disabled ||
      !canCreate ||
      savingRef.current ||
      !name.trim() ||
      !position.trim()
    ) return;

    savingRef.current = true;
    setSaving(true);
    setError('');

    try {
      const person = await personService.create({
        full_name: name.trim(),
        position: position.trim(),
        affiliation_type: account || internalOnly
          ? 'internal'
          : affiliation,
        user_account: account?.id ?? null,
      });

      onChange(person);
      switchMode('registry');
      setRetry(n => n + 1);

    } catch (err) {
      const response = err as {
        response?: { data?: unknown };
      };

      const data = response.response?.data;

      setError(
        data
          ? `ثبت ناموفق: ${JSON.stringify(data)}`
          : 'ثبت شخص ناموفق بود.'
      );

    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <fieldset
      dir="rtl"
      disabled={disabled || saving}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4"
    >

      <legend className="px-2 text-sm font-bold text-slate-800">
        {label}
      </legend>

      {value && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div>
            <p className="font-bold text-emerald-900">
              {value.full_name}
            </p>
            <p className="mt-1 text-xs text-emerald-700">
              {value.position}
              {' · '}
              {value.user_account
                ? 'دارای حساب متا'
                : 'بدون حساب کاربری'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-xs text-slate-600 underline"
          >
            تغییر انتخاب
          </button>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-3">
        {([
          ['registry', 'اشخاص موجود'],
          ['accounts', 'کاربران متا'],
          ['new', 'معرفی شخص جدید'],
        ] as const)
          .filter(([key]) => canCreate || key === 'registry')
          .map(([key, title]) => (
            <button
              key={key}
              type="button"
              onClick={() => switchMode(key)}
              className={`rounded-xl border p-3 text-xs font-medium ${
                mode === key
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              {title}
            </button>
          ))}
      </div>

      {mode !== 'new' && (
        <>
          <input
            aria-label="جست‌وجوی شخص"
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="جست‌وجوی نام یا سمت..."
            className={fieldClass}
          />

          {loading && (
            <p className="py-4 text-center text-sm text-slate-500">
              در حال دریافت اطلاعات...
            </p>
          )}

          {!loading && !error && mode === 'registry' && (
            <div className="max-h-64 space-y-2 overflow-y-auto">

              {persons.filter(eligible).map(person => (
                <button
                  type="button"
                  key={person.id}
                  onClick={() => onChange(person)}
                  className={`block w-full rounded-xl border p-3 text-right ${
                    value?.id === person.id
                      ? 'border-emerald-500 bg-emerald-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-bold">
                    {person.full_name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {person.position}
                    {' · '}
                    {person.affiliation_type === 'internal'
                      ? 'درون‌سازمانی'
                      : 'برون‌سازمانی'}
                  </p>
                </button>
              ))}

              {!persons.filter(eligible).length && (
                <p className="py-4 text-center text-sm text-slate-500">
                  شخص واجد شرایط در این صفحه یافت نشد.
                </p>
              )}
            </div>
          )}

          {!loading && !error && mode === 'accounts' && (
            <div className="max-h-64 space-y-2 overflow-y-auto">

              {accounts.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAccount(item);
                    setName(item.full_name);
                    setPosition('');
                    setAffiliation('internal');
                    setMode('new');
                  }}
                  className="block w-full rounded-xl border p-3 text-right hover:bg-emerald-50"
                >
                  <p className="text-sm font-bold">
                    {item.full_name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {item.department_name || 'کاربر سازمان'}
                  </p>
                </button>
              ))}

              {!accounts.length && (
                <p className="py-4 text-center text-sm text-slate-500">
                  حساب قابل اتصال یافت نشد.
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={page === 1 || loading}
              onClick={() => setPage(n => n - 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-30"
            >
              قبلی
            </button>

            <span>صفحه {page.toLocaleString('fa-IR')}</span>

            <button
              type="button"
              disabled={!hasNext || loading}
              onClick={() => setPage(n => n + 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-30"
            >
              بعدی
            </button>
          </div>
        </>
      )}

      {mode === 'new' && canCreate && (
        <div className="space-y-4">

          {account && (
            <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
              اتصال هویت سازمانی به حساب {account.full_name}
            </p>
          )}

          <label className="block space-y-2 text-sm">
            <span>نام و نام خانوادگی *</span>
            <input
              value={name}
              maxLength={255}
              onChange={e => setName(e.target.value)}
              className={fieldClass}
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span>سمت سازمانی یا تخصص *</span>
            <input
              value={position}
              maxLength={255}
              onChange={e => setPosition(e.target.value)}
              placeholder="مثلاً مدیر مالی یا مشاور حقوقی"
              className={fieldClass}
            />
          </label>

          {!account && !internalOnly && (
            <label className="block space-y-2 text-sm">
              <span>نوع همکاری</span>
              <select
                value={affiliation}
                onChange={e =>
                  setAffiliation(e.target.value as AffiliationType)
                }
                className={fieldClass}
              >
                <option value="internal">درون‌سازمانی</option>
                <option value="external">برون‌سازمانی</option>
              </select>
            </label>
          )}

          <button
            type="button"
            disabled={!name.trim() || !position.trim() || saving}
            onClick={createPerson}
            className="w-full rounded-xl bg-emerald-700 p-3 text-sm font-bold text-white disabled:opacity-40"
          >
            {saving ? 'در حال ثبت...' : 'ثبت و انتخاب شخص'}
          </button>

          <p className="text-xs leading-6 text-slate-500">
            معرفی شخص به معنای ایجاد حساب کاربری یا اعطای
            مجوز دسترسی به سامانه نیست.
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
          {error}
          {mode !== 'new' && (
            <button
              type="button"
              onClick={() => setRetry(n => n + 1)}
              className="mr-3 underline"
            >
              تلاش مجدد
            </button>
          )}
        </div>
      )}

    </fieldset>
  );
}
