'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/store/auth-store';

type SessionStatus = 'checking' | 'ready' | 'error';

export default function VIAMLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const fetchMe = useAuthStore((state) => state.fetchMe);
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated
  );

  const [status, setStatus] =
    useState<SessionStatus>('checking');

  const inFlight = useRef(false);

  const validateSession = useCallback(async () => {
    if (inFlight.current) return;

    inFlight.current = true;
    setStatus('checking');

    try {
      await fetchMe();

      const session = useAuthStore.getState();

      setStatus(
        session.user &&
        session.user.is_active &&
        session.isAuthenticated
          ? 'ready'
          : 'error'
      );
    } catch {
      setStatus('error');
    } finally {
      inFlight.current = false;
    }
  }, [fetchMe]);

  useEffect(() => {
    void validateSession();
  }, [validateSession]);

  if (status === 'checking') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen items-center justify-center"
      >
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
          <p className="mt-4 text-sm text-gray-600">
            در حال بررسی نشست کاربری...
          </p>
        </div>
      </div>
    );
  }

  if (
    status === 'error' ||
    !user ||
    !user.is_active ||
    !isAuthenticated
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-xl border bg-white p-8 text-center shadow-sm"
        >
          <h2 className="text-lg font-bold text-gray-900">
            عدم امکان اعتبارسنجی نشست
          </h2>

          <p className="mt-3 text-sm leading-7 text-gray-500">
            ارتباط با سامانه یا اعتبار نشست کاربری را
            بررسی کرده و دوباره تلاش کنید.
          </p>

          <button
            type="button"
            onClick={() => void validateSession()}
            className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700"
          >
            تلاش مجدد
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
