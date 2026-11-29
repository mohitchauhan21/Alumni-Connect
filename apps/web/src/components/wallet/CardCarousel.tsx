'use client';
import { useMotionValue } from 'framer-motion';
import { gsap } from 'gsap';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { WalletCardFace, type WalletCardData } from './WalletCardFace';

export type CardTransaction = { id: string; merchant: string; detail: string; amount: number; icon?: ReactNode };
export type CardCarouselItem = WalletCardData & { balance: number; balanceLabel: string; transactions: CardTransaction[] };

const RATIO = 53.98 / 85.6; // a real bank card
const MAX_W = 300;

/** One card face. The glare follows the pointer, and the whole card tilts a little (both driven by GSAP). */
function Face({ card, active, width }: { card: CardCarouselItem; active: boolean; width: number }) {
  const lightX = useMotionValue('0%');
  const lightY = useMotionValue('0%');
  const lightOpacity = useMotionValue(0);
  const tilt = useRef<HTMLDivElement>(null);

  const move = (e: React.PointerEvent) => {
    if (!active || !tilt.current) return;
    const r = tilt.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(tilt.current, { rotationY: px * 14, rotationX: -py * 12, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
    lightX.set(`${px * 60}%`);
    lightY.set(`${py * 60}%`);
    lightOpacity.set(1);
  };
  const leave = () => {
    if (!tilt.current) return;
    gsap.to(tilt.current, { rotationY: 0, rotationX: 0, duration: 0.7, ease: 'elastic.out(1, 0.6)', overwrite: 'auto' });
    lightOpacity.set(0);
  };

  return (
    <div onPointerMove={move} onPointerLeave={leave} style={{ width, height: width * RATIO, containerType: 'inline-size' }}>
      <div ref={tilt} className="h-full w-full" style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}>
        <div className="h-full w-full rounded-[3.8cqw] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45)]">
          <WalletCardFace card={card} lightX={lightX} lightY={lightY} lightOpacity={lightOpacity} />
        </div>
      </div>
    </div>
  );
}

/**
 * Saved cards as a 3D carousel animated with GSAP: the cards deal out from one pile when the page opens,
 * the chosen card sits in front, and the others turn away on either side. Click a side card, use the arrows
 * or the arrow keys, or swipe, to bring another to the front.
 */
export function CardCarousel({
  cards,
  label = 'Your cards',
  currency = 'INR',
  locale = 'en-IN',
  onSelectedChange,
}: {
  cards: CardCarouselItem[];
  label?: string;
  currency?: string;
  locale?: string;
  /** Fires with the card at the front, whenever it changes. */
  onSelectedChange?: (card: CardCarouselItem | null) => void;
}) {
  const n = cards.length;
  const [index, setIndex] = useState(0);
  const [stageW, setStageW] = useState(MAX_W + 40);
  const stage = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  const dealt = useRef(false);
  const swipe = useRef<{ x: number; id: number } | null>(null);
  const notify = useRef(onSelectedChange);
  notify.current = onSelectedChange;

  const cardW = Math.min(MAX_W, Math.round(stageW * 0.78));
  const cardH = Math.round(cardW * RATIO);
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStageW(el.clientWidth || MAX_W + 40));
    ro.observe(el);
    setStageW(el.clientWidth || MAX_W + 40);
    return () => ro.disconnect();
  }, []);

  const go = (i: number) => setIndex(Math.max(0, Math.min(n - 1, i)));

  // Lay the cards out. The first time they are dealt from a single pile, after that they glide to their places.
  useEffect(() => {
    const spread = cardW * 0.6;
    const target = (i: number) => {
      const d = i - index;
      const a = Math.abs(d);
      return { x: d * spread, scale: 1 - Math.min(a, 3) * 0.13, rotationY: -Math.sign(d) * Math.min(a, 2) * 26, z: -a * 70, opacity: a > 2 ? 0 : 1 - a * 0.22, zIndex: 20 - a };
    };
    slots.current.slice(0, n).forEach((el, i) => {
      if (!el) return;
      if (!dealt.current && !reduce) {
        gsap.fromTo(el, { x: 0, y: 46, scale: 0.86, rotationY: 0, opacity: 0, z: 0 }, { ...target(i), y: 0, duration: 1, delay: 0.06 * i, ease: 'power3.out' });
      } else {
        gsap.to(el, { ...target(i), y: 0, duration: reduce ? 0 : 0.75, ease: 'power3.out', overwrite: 'auto' });
      }
    });
    dealt.current = true;
  }, [index, n, cardW, reduce]);

  useEffect(() => {
    const els = slots.current;
    return () => {
      gsap.killTweensOf(els);
    };
  }, []);

  // A gentle bob on the front card only.
  useEffect(() => {
    const el = slots.current[index]?.firstElementChild;
    if (!el || reduce) return;
    const t = gsap.to(el, { y: -6, duration: 2.2, ease: 'sine.inOut', repeat: -1, yoyo: true });
    return () => {
      t.kill();
      gsap.to(el, { y: 0, duration: 0.3 });
    };
  }, [index, n, reduce]);

  useEffect(() => {
    if (index > n - 1) setIndex(Math.max(0, n - 1));
    notify.current?.(cards[Math.min(index, n - 1)] ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, n, cards.map((c) => c.id).join()]);

  const current = cards[Math.min(index, n - 1)];
  const money = (v: number) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(v);

  return (
    <div role="group" aria-roledescription="carousel" aria-label={label}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-ink-900">{label}</h3>
        <span className="text-[13px] text-ink-500">
          {Math.min(index + 1, n)} of {n}
        </span>
      </div>

      <div
        ref={stage}
        tabIndex={0}
        className="relative mx-auto w-full select-none overflow-hidden rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-[color:var(--ring)]"
        style={{ height: cardH + 56, perspective: 1100, touchAction: 'pan-y' }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') (e.preventDefault(), go(index + 1));
          if (e.key === 'ArrowLeft') (e.preventDefault(), go(index - 1));
        }}
        onPointerDown={(e) => (swipe.current = { x: e.clientX, id: e.pointerId })}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (s && Math.abs(e.clientX - s.x) > 45) go(index + (e.clientX < s.x ? 1 : -1));
        }}
      >
        {cards.map((c, i) => (
          <div
            key={c.id}
            ref={(el) => {
              slots.current[i] = el;
            }}
            className="absolute left-1/2 top-7"
            style={{ marginLeft: -cardW / 2, width: cardW, opacity: 0, transformStyle: 'preserve-3d' }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${c.issuer} ending ${c.lastFour}`}
            aria-hidden={i !== index}
            onClick={() => i !== index && go(i)}
          >
            <div style={{ cursor: i === index ? 'default' : 'pointer' }}>
              <Face card={c} active={i === index} width={cardW} />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-center gap-3">
        <button className="btn-ghost p-1.5" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous card">
          <ChevronLeft size={18} />
        </button>
        <div className="flex items-center gap-1.5">
          {cards.map((c, i) => (
            <button key={c.id} onClick={() => go(i)} aria-label={`Show ${c.issuer} ending ${c.lastFour}`} aria-current={i === index} className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? 'w-5 bg-brand-600' : 'w-1.5 bg-ink-300 hover:bg-ink-400'}`} />
          ))}
        </div>
        <button className="btn-ghost p-1.5" onClick={() => go(index + 1)} disabled={index >= n - 1} aria-label="Next card">
          <ChevronRight size={18} />
        </button>
      </div>

      {current && (
        <div className="mt-4 rounded-2xl bg-ink-900/[0.035] p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[12.5px] text-ink-500">{current.balanceLabel}</span>
            <span className="text-[18px] font-semibold tabular-nums tracking-[-0.02em] text-ink-900">{money(current.balance)}</span>
          </div>
          {current.transactions.length > 0 && (
            <ul className="mt-3 space-y-2 border-t border-[color:var(--line)] pt-3">
              {current.transactions.slice(0, 3).map((t) => (
                <li key={t.id} className="flex items-center gap-2.5 text-[13px]">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink-900/[0.06] text-ink-600">{t.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink-800">{t.merchant}</span>
                    <span className="block truncate text-[12px] text-ink-500">{t.detail}</span>
                  </span>
                  <span className={`shrink-0 tabular-nums font-medium ${t.amount > 0 ? 'text-ok-700' : 'text-ink-800'}`}>
                    {t.amount > 0 ? '+' : '−'}
                    {money(Math.abs(t.amount))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
