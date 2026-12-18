'use client';

import { useState, useEffect, useMemo } from 'react';
import { useChat } from '@ai-sdk/react';
import SmartResponse, {
  MarkdownResponse
} from '@/components/chat/SmartResponse';
import { DefaultChatTransport } from 'ai';
import { useAuthStore } from '@/store/auth-store';
import Cookies from 'js-cookie';
import {
  Bot, User, Send, LogOut, LockKeyhole,
  Eye, EyeOff, Building2, ShieldCheck,
  MessageSquarePlus, Loader2
} from 'lucide-react';

export default function ChatPage() {
  const {
    user,
    login,
    logout,
    fetchMe,
    isAuthenticated,
    isLoading: authLoading,
    error: authError,
    clearError,
  } = useAuthStore();

  const [ready, setReady] = useState(false);
  const [input, setInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showLogin, setShowLogin] = useState(false);

  const transport = useMemo(
    () => new DefaultChatTransport({
      api: '/api/chat',
      headers: () => {
        const token = Cookies.get('access_token');
        return token
          ? { Authorization: `Bearer ${token}` }
          : {};
      },
    }),
    []
  );

  const {
    messages,
    sendMessage,
    setMessages,
    status,
    error,
    stop,
  } = useChat({ transport });

  const busy =
    status === 'streaming' || status === 'submitted';

  useEffect(() => {
    fetchMe().finally(() => setReady(true));
  }, [fetchMe]);

  useEffect(() => {
    setMessages([]);
    setInput('');
  }, [user?.id, isAuthenticated, setMessages]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    try {
      await login({ email: email.trim(), password });
      setPassword('');
      await fetchMe();

      if (useAuthStore.getState().isAuthenticated) {
        setShowLogin(false);
      }
    } catch {
      setPassword('');
    }
  };

  const handleLogout = async () => {
    await stop();
    setMessages([]);
    setInput('');
    await logout();
    setShowLogin(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!input.trim() || busy) return;

    if (!isAuthenticated) {
      setShowLogin(true);
      return;
    }

    sendMessage({ text: input.trim() });
    setInput('');
  };

  if (!ready) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-emerald-800" />
      </div>
    );
  }

  return (
    <main
      dir="rtl"
      className="h-[100dvh] flex bg-[#F5F3EC] text-[#04241D]"
      style={{ fontFamily: 'Vazirmatn, Tahoma, sans-serif' }}
    >

      {/* Sidebar */}
      <aside className="hidden md:flex w-72 shrink-0 flex-col bg-[#04241D] text-white p-6">

        <div className="flex items-center gap-3 mb-10">
          <div className="p-3 rounded-xl bg-white/10">
            <Bot size={25} />
          </div>
          <div>
            <h1 className="font-bold">دستیار هوشمند متا</h1>
            <p className="text-xs text-white/50 mt-1">
              مدیریت دارایی‌های نامشهود
            </p>
          </div>
        </div>

        <button
          disabled={busy}
          onClick={() => {
            setMessages([]);
            setInput('');
          }}
          className="flex items-center gap-3 border border-white/20 rounded-xl p-3 text-sm hover:bg-white/10"
        >
          <MessageSquarePlus size={18} />
          گفتگوی جدید
        </button>

        <div className="mt-auto">
          {isAuthenticated && user ? (
            <div className="border-t border-white/15 pt-5">
              <div className="flex items-center gap-3">
                <div className="bg-[#8ECFAF] text-[#04241D] p-3 rounded-full">
                  <User size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">
                    {`${user.first_name} ${user.last_name}`.trim()
                      || user.username}
                  </p>
                  <p className="text-xs text-white/50 truncate">
                    {user.email}
                  </p>
                </div>
              </div>

              {user.organization_name && (
                <div className="flex items-center gap-2 text-xs text-white/60 mt-4">
                  <Building2 size={15} />
                  {user.organization_name}
                </div>
              )}

              <button
                onClick={handleLogout}
                disabled={authLoading}
                className="flex items-center gap-2 text-sm text-white/60 hover:text-white mt-6"
              >
                <LogOut size={16} />
                خروج از حساب
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowLogin(true)}
              className="w-full bg-[#8ECFAF] text-[#04241D] py-3 rounded-xl font-bold text-sm"
            >
              ورود به حساب متا
            </button>
          )}
        </div>
      </aside>

      {/* Chat */}
      <section className="flex-1 min-w-0 flex flex-col">

        <header className="flex items-center justify-between px-5 md:px-8 py-5 border-b border-black/5 bg-white">
          <div>
            <h2 className="font-bold">دستیار دارایی‌های نامشهود</h2>
            <p className="text-xs text-gray-500 mt-1">
              
            </p>
          </div>

          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 text-xs text-emerald-700">
                <ShieldCheck size={17} />
                متصل به حساب
              </span>
              <button
                onClick={handleLogout}
                className="md:hidden"
                aria-label="خروج از حساب"
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowLogin(true)}
              className="text-sm bg-[#04241D] text-white px-4 py-2 rounded-lg"
            >
              ورود
            </button>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-8">
          <div className="max-w-5xl mx-auto space-y-6">

            {messages.length === 0 && (
              <div className="text-center py-12">
                <div className="w-20 h-20 mx-auto bg-[#04241D] text-[#8ECFAF] rounded-3xl flex items-center justify-center mb-6">
                  <Bot size={38} />
                </div>

                <h2 className="text-2xl font-bold mb-3">
                  {isAuthenticated && user
                    ? `سلام ${user.first_name || user.username}`
                    : 'به دستیار هوشمند متا خوش آمدید'}
                </h2>

                <p className="text-sm text-gray-500 leading-8">
                  دستیار تخصصی مدیریت و ارزش‌گذاری
                  دارایی‌های نامشهود
                </p>

                {!isAuthenticated && (
                  <button
                    onClick={() => setShowLogin(true)}
                    className="mt-6 bg-[#04241D] text-white px-6 py-3 rounded-xl text-sm"
                  >
                    ورود به حساب کاربری
                  </button>
                )}

                {isAuthenticated && (
                  <div className="grid sm:grid-cols-2 gap-3 mt-8">
                    {[
                      'لیست دارایی‌های من رو نشون بده',
                      'متا چیست؟',
                      'اطلاعات پروفایل من چیست؟',
                      'ارزش‌گذاری دارایی نامشهود چیست؟',
                    ].map((question) => (
                      <button
                        key={question}
                        disabled={busy}
                        onClick={() => setInput(question)}
                        className="bg-white border border-black/5 rounded-xl p-4 text-sm text-right hover:border-emerald-500"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className="flex gap-3 items-start"
              >
                <div className="shrink-0 w-9 h-9 rounded-xl bg-[#04241D] text-white flex items-center justify-center">
                  {message.role === 'user'
                    ? <User size={17} />
                    : <Bot size={19} />}
                </div>

                <div className="flex-1 min-w-0 bg-white rounded-2xl p-4 md:p-6 border border-black/5">
                  <p className="text-xs font-bold text-gray-400 mb-2">
                    {message.role === 'user' ? 'شما' : 'دستیار متا'}
                  </p>
                  
                  <div className="min-w-0 space-y-3">
                    {message.parts.map((part, i) => {
                      if (part.type === 'text') {
                        return message.role === 'user'
                          ? (
                            <p key={i} className="whitespace-pre-wrap text-sm leading-8">
                              {part.text}
                            </p>
                          )
                          : (
                            <MarkdownResponse
                              key={i}
                              text={part.text}
                            />
                          );
                      }

                      if (part.type === 'data-meta') {
                        const result = part.data as {
                          kind: string;
                          payload: unknown;
                        };

                        return (
                          <SmartResponse
                            key={i}
                            kind={result.kind}
                            data={result.payload}
                            disabled={busy}
                            onAction={(question) => {
                              if (!busy && isAuthenticated) {
                                sendMessage({ text: question });
                              }
                            }}
                          />
                        );
                      }

                      return null;
                    })}
                  </div>

                </div>
              </div>
            ))}

            {busy && (
              <p className="text-xs text-gray-500 animate-pulse">
                در حال پردازش درخواست...
              </p>
            )}

            {error && (
              <p className="text-sm text-red-600">
                خطا در پردازش درخواست
              </p>
            )}
          </div>
        </div>

        <footer className="p-5 border-t border-black/5 bg-white">
          <form
            onSubmit={handleSubmit}
            className="max-w-5xl mx-auto flex gap-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="درخواست خود را بنویسید..."
              className="flex-1 min-w-0 bg-gray-50 border rounded-xl px-4 py-3 text-sm outline-none focus:border-emerald-600"
            />

            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="bg-[#04241D] text-white px-5 rounded-xl disabled:opacity-40"
              aria-label="ارسال پیام"
            >
              <Send size={19} />
            </button>
          </form>

          <p className="text-center text-[10px] text-gray-400 mt-3">
            پاسخ‌های هوش مصنوعی ممکن است نیازمند بررسی باشند.
          </p>
        </footer>
      </section>

      {/* Login Modal */}
      {showLogin && !isAuthenticated && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="bg-[#F5F3EC] rounded-3xl p-8 w-full max-w-md shadow-2xl">

            <div className="flex justify-between items-center mb-7">
              <div className="bg-[#04241D] text-white p-3 rounded-xl">
                <LockKeyhole size={24} />
              </div>
              <button
                onClick={() => {
                  setShowLogin(false);
                  setPassword('');
                  clearError();
                }}
                disabled={authLoading}
                className="text-gray-500 text-xl"
                aria-label="بستن"
              >
                ×
              </button>
            </div>

            <h2 className="text-2xl font-bold mb-2">
              ورود به متا
            </h2>

            <p className="text-sm text-gray-500 mb-6 leading-7">
              برای اتصال دستیار هوشمند به حساب کاربری خود وارد شوید.
            </p>

            <form onSubmit={handleLogin} className="space-y-4">

              <label className="block text-xs font-bold">
                ایمیل
                <input
                  type="email"
                  autoComplete="username"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="block w-full mt-2 border rounded-xl bg-white p-3 text-sm outline-none"
                />
              </label>

              <label className="block text-xs font-bold">
                رمز عبور
                <div className="relative mt-2">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full border rounded-xl bg-white p-3 pr-12 text-sm outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-gray-400"
                    aria-label="نمایش یا پنهان کردن رمز"
                  >
                    {showPassword
                      ? <EyeOff size={19} />
                      : <Eye size={19} />}
                  </button>
                </div>
              </label>

              {authError && (
                <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs">
                  ورود ناموفق بود. اطلاعات خود را بررسی کنید.
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-[#04241D] text-white rounded-xl py-4 font-bold text-sm disabled:opacity-50"
              >
                {authLoading ? 'در حال ورود...' : 'ورود به حساب کاربری'}
              </button>

            </form>

            <div className="flex items-center justify-center gap-2 text-[11px] text-gray-500 mt-6">
              <ShieldCheck size={16} />
              رمز عبور شما به مدل هوش مصنوعی ارسال نمی‌شود.
            </div>

          </div>
        </div>
      )}

    </main>
  );
}
