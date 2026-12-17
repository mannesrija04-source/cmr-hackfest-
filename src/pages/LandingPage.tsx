import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BellRing,
  Languages,
  Leaf,
  LogIn,
  ShieldCheck,
  Sliders,
  Sprout,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FloatingLeaves } from '../components/FloatingLeaves';
import { GreenhouseIllustration } from '../components/GreenhouseIllustration';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function LandingPage() {
  const { t } = useLanguage();
  const { user } = useAuth();

  const features = [
    { icon: Activity, title: t.landing.f1Title, desc: t.landing.f1Desc },
    { icon: Sliders, title: t.landing.f2Title, desc: t.landing.f2Desc },
    { icon: WifiOff, title: t.landing.f3Title, desc: t.landing.f3Desc },
    { icon: Languages, title: t.landing.f4Title, desc: t.landing.f4Desc },
    { icon: Sprout, title: t.landing.f5Title, desc: t.landing.f5Desc },
    { icon: BellRing, title: t.landing.f6Title, desc: t.landing.f6Desc },
  ];

  const steps = [
    { num: '1', title: t.landing.step1, desc: t.landing.step1Desc },
    { num: '2', title: t.landing.step2, desc: t.landing.step2Desc },
    { num: '3', title: t.landing.step3, desc: t.landing.step3Desc },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#F4FAF6] via-white to-[#EAF6EE]">
      <FloatingLeaves />

      {/* Top Navigation */}
      <header className="relative z-20 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1B4332] text-white shadow-md">
            <Sprout className="h-7 w-7 text-emerald-300" />
          </div>
          <div>
            <span className="block text-xl font-extrabold text-[#1B4332]">{t.brand.name}</span>
            <span className="block text-xs font-semibold text-emerald-700">{t.brand.tagline}</span>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <LanguageSelector />
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#143326]"
            >
              {t.landing.goToDashboard}
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-emerald-300 bg-white px-4 py-2.5 text-sm font-bold text-emerald-950 shadow-xs transition hover:bg-emerald-50"
              >
                <LogIn className="h-4 w-4" />
                {t.landing.login}
              </Link>
              <Link
                to="/signup"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#1B4332] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#143326]"
              >
                <UserPlus className="h-4 w-4" />
                {t.landing.signUp}
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-2 lg:py-16">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-100/80 px-4 py-1.5 text-xs font-bold text-emerald-900 sm:text-sm">
            <Leaf className="h-4 w-4 text-emerald-700" />
            {t.landing.badge}
          </span>

          <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-[#132A1E] sm:text-5xl">
            {t.landing.heroTitle}
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-emerald-950/75 sm:text-lg">
            {t.landing.heroDesc}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Link
              to={user ? '/dashboard' : '/signup'}
              className="inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl bg-[#1B4332] px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-950/15 transition hover:bg-[#143326] active:scale-[0.99]"
            >
              {user ? t.landing.goToDashboard : t.landing.getStarted}
              <ArrowRight className="h-5 w-5" />
            </Link>

            {!user && (
              <Link
                to="/login"
                className="inline-flex min-h-[54px] items-center gap-2 rounded-2xl border-2 border-emerald-700 bg-white px-6 py-3.5 text-base font-bold text-[#1B4332] transition hover:bg-emerald-50"
              >
                <LogIn className="h-5 w-5" />
                {t.landing.login}
              </Link>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1 }}
        >
          <GreenhouseIllustration />
        </motion.div>
      </section>

      {/* Features Grid */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">
            {t.landing.featuresTitle}
          </h2>
          <p className="mt-3 text-base text-emerald-950/70">{t.landing.featuresSubtitle}</p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                className="rounded-3xl border border-emerald-100 bg-white/95 p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-[#1B4332]">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#132A1E]">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-emerald-950/70">{feat.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 3-Step Guide */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
        <div className="rounded-[2rem] border border-emerald-200 bg-[#1B4332] p-7 text-white shadow-xl sm:p-10">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 text-emerald-300" />
            <h2 className="text-2xl font-extrabold sm:text-3xl">{t.landing.howItWorks}</h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-xs"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 text-lg font-extrabold text-[#132A1E]">
                  {step.num}
                </span>
                <h3 className="mt-3 text-lg font-bold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-emerald-100/85">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
