import React, { useEffect, useRef, useState } from 'react';
import { COPY, Lang } from '../i18n';

const CARD_HILL_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_011352_4b303e86-b02b-4b54-b032-b156a30b93df.png&w=1600&q=88';
const CARD_GRASS_CLOSEUP_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261204_011418_dc4d707b-fbde-44d3-8e67-c8d60191cc44.png&w=1800&q=88';

interface UseCasesSectionProps {
  lang: Lang;
  enabledModules: Record<string, boolean>;
  onToggleModule: (id: string) => void;
}

export const UseCasesSection: React.FC<UseCasesSectionProps> = ({
  lang,
  enabledModules,
  onToggleModule,
}) => {
  const t = COPY[lang];
  const card1Ref = useRef<HTMLDivElement | null>(null);
  const card2Ref = useRef<HTMLDivElement | null>(null);
  const card3Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const cards = [card1Ref.current, card2Ref.current, card3Ref.current].filter(
      Boolean
    ) as HTMLElement[];

    if (!('IntersectionObserver' in window)) {
      cards.forEach((c) => c.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    cards.forEach((c) => observer.observe(c));
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="protection"
      style={{
        backgroundColor: '#FFFFFF',
        color: '#0A0A0D',
        padding: '9.3rem 4.4rem 7rem',
      }}
    >
      {/* Tag */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.9rem',
          backgroundColor: '#F3F4F6',
          borderRadius: '9999px',
          padding: '0.4rem 1.4rem 0.4rem 0.4rem',
          marginBottom: '2.6rem',
        }}
      >
        <span
          style={{
            width: '3rem',
            height: '3rem',
            borderRadius: '50%',
            backgroundColor: '#0A0A0D',
            color: '#FFFFFF',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: '1.25rem',
          }}
        >
          V
        </span>
        <span
          style={{
            fontSize: '1.12rem',
            fontWeight: 600,
            letterSpacing: '0.07em',
            color: '#0A0A0D',
          }}
        >
          {t.sectionTag}
        </span>
      </div>

      {/* Header row */}
      <div className="usecases-header" style={{ marginBottom: '4.6rem' }}>
        <h2
          className="usecases-h2"
          style={{
            fontSize: '5.4rem',
            lineHeight: 1.04,
            color: '#0A0A0D',
          }}
        >
          {t.sectionTitle1}
          <br />
          {t.sectionTitle2}
        </h2>
        <p
          style={{
            maxWidth: '46.8rem',
            fontSize: '2.1rem',
            lineHeight: 1.4,
            color: '#27272A',
            margin: 0,
            fontWeight: 400,
          }}
        >
          {t.sectionDesc}
        </p>
      </div>

      {/* Cards Grid */}
      <div className="usecases-grid">
        <ProtectionPhysicsCard cardRef={card1Ref} lang={lang} />
        <FadedFeaturesCard
          cardRef={card2Ref}
          lang={lang}
          enabledModules={enabledModules}
          onToggleModule={onToggleModule}
        />
        <MemberGrowthCard cardRef={card3Ref} lang={lang} />
      </div>
    </section>
  );
};

/* ---------- Shared Monochrome Card Backdrop ---------- */
interface CardGrassBackdropProps {
  imageUrl: string;
  offsetX: number;
  offsetY: number;
  tall?: boolean;
}

const CardGrassBackdrop: React.FC<CardGrassBackdropProps> = ({
  imageUrl,
  offsetX,
  offsetY,
  tall = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <>
      <div
        className="card-dots"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      <svg
        aria-hidden="true"
        viewBox="0 0 800 450"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 1,
        }}
      >
        <circle
          cx="110"
          cy="70"
          r="190"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1"
        />
        <rect
          x="520"
          y="-40"
          width="320"
          height="240"
          rx="120"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1"
        />
      </svg>

      <div
        aria-hidden="true"
        className="card-grass-mask"
        style={{
          position: 'absolute',
          left: '-2rem',
          right: '-2rem',
          bottom: '-1.8rem',
          height: tall ? '74%' : '52%',
          zIndex: 2,
          pointerEvents: 'none',
          transform: `translate3d(${offsetX.toFixed(3)}rem, ${offsetY.toFixed(3)}rem, 0)`,
          transition: 'transform 0.25s cubic-bezier(0.2, 0.7, 0.2, 1)',
        }}
      >
        {!imgFailed ? (
          <img
            src={imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center bottom',
              display: 'block',
              filter: 'grayscale(0.35) contrast(1.06) brightness(0.88)',
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              background:
                'linear-gradient(to top, #1A5E36 0%, #2E8A52 55%, rgba(10,10,13,0) 100%)',
            }}
          />
        )}
      </div>

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '11rem',
          background: 'linear-gradient(to top, rgba(10, 10, 13, 0.85), transparent)',
          zIndex: 3,
          pointerEvents: 'none',
        }}
      />
    </>
  );
};

/* ---------- Card 1: Protection & Healthy Community (Physics Toy) ---------- */
const ProtectionPhysicsCard: React.FC<{
  cardRef: React.RefObject<HTMLDivElement | null>;
  lang: Lang;
}> = ({ cardRef, lang }) => {
  const t = COPY[lang];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const discARef = useRef<HTMLDivElement | null>(null);
  const discBRef = useRef<HTMLDivElement | null>(null);
  const rodRef = useRef<SVGLineElement | null>(null);
  const [grassOffset, setGrassOffset] = useState({ x: 0, y: 0 });

  const pointerInStage = useRef({ x: 0, y: 0, active: false });
  const grabState = useRef<{ which: 'A' | 'B' | null; lastX: number; lastY: number }>({
    which: null,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const getRemPx = () =>
      parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;

    const homeA = { x: 14.8, y: 12.2 };
    const homeB = { x: 24.4, y: 19.8 };
    const restDist = 12.2;

    const posA = { x: homeA.x, y: homeA.y, vx: 0, vy: 0 };
    const posB = { x: homeB.x, y: homeB.y, vx: 0, vy: 0 };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    const step = () => {
      const rem = getRemPx();
      const stageW = stage.clientWidth / rem || 45;
      const stageH = stage.clientHeight / rem || 44;

      if (!reduced) {
        const kSpring = 0.036;
        const damping = 0.87;

        if (grabState.current.which !== 'A') {
          posA.vx += (homeA.x - posA.x) * kSpring;
          posA.vy += (homeA.y - posA.y) * kSpring;
        }
        if (grabState.current.which !== 'B') {
          posB.vx += (homeB.x - posB.x) * kSpring;
          posB.vy += (homeB.y - posB.y) * kSpring;
        }

        if (pointerInStage.current.active && !grabState.current.which) {
          const mx = pointerInStage.current.x;
          const my = pointerInStage.current.y;
          [posA, posB].forEach((p) => {
            const dx = mx - p.x;
            const dy = my - p.y;
            const d = Math.hypot(dx, dy);
            if (d > 0.5 && d < 20) {
              const pull = (1 - d / 20) * 0.22;
              p.vx += (dx / d) * pull;
              p.vy += (dy / d) * pull;
            }
          });
        }

        if (grabState.current.which !== 'A') {
          posA.vx *= damping;
          posA.vy *= damping;
          posA.x += posA.vx;
          posA.y += posA.vy;
        }
        if (grabState.current.which !== 'B') {
          posB.vx *= damping;
          posB.vy *= damping;
          posB.x += posB.vx;
          posB.y += posB.vy;
        }

        for (let iter = 0; iter < 4; iter++) {
          const dx = posB.x - posA.x;
          const dy = posB.y - posA.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const diff = (dist - restDist) / dist;

          if (grabState.current.which === 'A') {
            posB.x -= dx * diff;
            posB.y -= dy * diff;
          } else if (grabState.current.which === 'B') {
            posA.x += dx * diff;
            posA.y += dy * diff;
          } else {
            posA.x += dx * diff * 0.45;
            posA.y += dy * diff * 0.45;
            posB.x -= dx * diff * 0.55;
            posB.y -= dy * diff * 0.55;
          }
        }

        const clampDisc = (p: typeof posA, r: number) => {
          p.x = Math.max(r, Math.min(stageW - r, p.x));
          p.y = Math.max(r, Math.min(stageH - r, p.y));
        };
        clampDisc(posA, 5.2);
        clampDisc(posB, 4.1);
      }

      if (discARef.current) {
        discARef.current.style.transform = `translate3d(${(posA.x - 4.8).toFixed(3)}rem, ${(posA.y - 4.8).toFixed(3)}rem, 0)`;
      }
      if (discBRef.current) {
        discBRef.current.style.transform = `translate3d(${(posB.x - 3.7).toFixed(3)}rem, ${(posB.y - 3.7).toFixed(3)}rem, 0)`;
      }
      if (rodRef.current) {
        rodRef.current.setAttribute('x1', `${posA.x * rem}`);
        rodRef.current.setAttribute('y1', `${posA.y * rem}`);
        rodRef.current.setAttribute('x2', `${posB.x * rem}`);
        rodRef.current.setAttribute('y2', `${posB.y * rem}`);
      }

      (stage as unknown as { _posA?: typeof posA; _posB?: typeof posB })._posA = posA;
      (stage as unknown as { _posA?: typeof posA; _posB?: typeof posB })._posB = posB;

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const toStageRem = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    const rem =
      parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left) / rem,
      y: (clientY - rect.top) / rem,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setGrassOffset({ x: -nx * 3.2, y: -ny * 1.6 });

    const pt = toStageRem(e.clientX, e.clientY);
    pointerInStage.current = { x: pt.x, y: pt.y, active: true };

    if (grabState.current.which && stageRef.current) {
      const store = stageRef.current as unknown as {
        _posA?: { x: number; y: number; vx: number; vy: number };
        _posB?: { x: number; y: number; vx: number; vy: number };
      };
      const target = grabState.current.which === 'A' ? store._posA : store._posB;
      if (target) {
        const dx = pt.x - grabState.current.lastX;
        const dy = pt.y - grabState.current.lastY;
        target.x = pt.x;
        target.y = pt.y;
        target.vx = dx * 0.75;
        target.vy = dy * 0.75;
      }
      grabState.current.lastX = pt.x;
      grabState.current.lastY = pt.y;
    }
  };

  const handleGrab = (which: 'A' | 'B', e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toStageRem(e.clientX, e.clientY);
    grabState.current = { which, lastX: pt.x, lastY: pt.y };
  };

  const handleRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    grabState.current.which = null;
  };

  return (
    <div
      ref={cardRef}
      className="usecase-reveal"
      onPointerMove={handleCardPointerMove}
      onPointerLeave={() => {
        setGrassOffset({ x: 0, y: 0 });
        pointerInStage.current.active = false;
        grabState.current.which = null;
      }}
      style={{
        position: 'relative',
        height: '44.6rem',
        backgroundColor: '#0A0A0D',
        borderRadius: 0,
        overflow: 'hidden',
        color: '#FFFFFF',
      }}
    >
      <CardGrassBackdrop
        imageUrl={CARD_HILL_URL}
        offsetX={grassOffset.x}
        offsetY={grassOffset.y}
      />

      <div
        ref={stageRef}
        dir="ltr"
        style={{ position: 'absolute', inset: 0, zIndex: 5 }}
      >
        <svg
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          <line
            ref={rodRef}
            x1="148"
            y1="122"
            x2="244"
            y2="198"
            stroke="#FFFFFF"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </svg>

        {/* Disc A: Protection Shield */}
        <div
          ref={discARef}
          onPointerDown={(e) => handleGrab('A', e)}
          onPointerUp={handleRelease}
          onPointerCancel={handleRelease}
          title={lang === 'ar' ? 'الحماية' : 'Protection'}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '9.6rem',
            height: '9.6rem',
            borderRadius: '50%',
            backgroundColor: '#FFFFFF',
            boxShadow: '0 1.4rem 3rem rgba(0, 0, 0, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'grab',
            touchAction: 'none',
            userSelect: 'none',
          }}
        >
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2.5L4.5 5.8V11.2C4.5 16.1 7.7 20.5 12 21.8C16.3 20.5 19.5 16.1 19.5 11.2V5.8L12 2.5Z"
              fill="#0A0A0D"
            />
            <path
              d="M9.2 12.1L11.1 14L15 10.1"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Disc B: Healthy Community (Heart + Members) */}
        <div
          ref={discBRef}
          onPointerDown={(e) => handleGrab('B', e)}
          onPointerUp={handleRelease}
          onPointerCancel={handleRelease}
          title={lang === 'ar' ? 'مجتمع سليم' : 'Healthy Community'}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '7.4rem',
            height: '7.4rem',
            borderRadius: '50%',
            backgroundColor: '#FFFFFF',
            boxShadow: '0 1.2rem 2.6rem rgba(0, 0, 0, 0.42)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'grab',
            touchAction: 'none',
            userSelect: 'none',
          }}
        >
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 20.3C12 20.3 4.5 15.2 4.5 9.6C4.5 6.9 6.6 5 9.1 5C10.6 5 11.6 5.8 12 6.7C12.4 5.8 13.4 5 14.9 5C17.4 5 19.5 6.9 19.5 9.6C19.5 15.2 12 20.3 12 20.3Z"
              fill="#0A0A0D"
            />
            <circle cx="9.8" cy="10.2" r="1.1" fill="#FFFFFF" />
            <circle cx="14.2" cy="10.2" r="1.1" fill="#FFFFFF" />
          </svg>
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          left: '3.2rem',
          right: '3.2rem',
          bottom: '3rem',
          zIndex: 6,
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '2.45rem', fontWeight: 500, color: '#FFFFFF' }}>
          {t.card1Title}
        </h3>
        <p
          style={{
            margin: '0 auto',
            maxWidth: '34rem',
            fontSize: '1.6rem',
            lineHeight: 1.4,
            color: 'rgba(255,255,255,0.88)',
          }}
        >
          {t.card1Desc}
        </p>
      </div>
    </div>
  );
};

/* ---------- Card 2: Bot Features Matrix with Faded Squares ---------- */
const FadedFeaturesCard: React.FC<{
  cardRef: React.RefObject<HTMLDivElement | null>;
  lang: Lang;
  enabledModules: Record<string, boolean>;
  onToggleModule: (id: string) => void;
}> = ({ cardRef, lang, enabledModules, onToggleModule }) => {
  const t = COPY[lang];
  const [grassOffset, setGrassOffset] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const pointerTarget = useRef({ x: 26, y: 15, inside: false });
  const cursorBubbleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let cx = 26;
    let cy = 15;

    const tick = () => {
      const tx = pointerTarget.current.inside ? pointerTarget.current.x : 26;
      const ty = pointerTarget.current.inside ? pointerTarget.current.y : 15;
      const ease = reduced ? 1 : 0.14;
      cx += (tx - cx) * ease;
      cy += (ty - cy) * ease;

      if (cursorBubbleRef.current) {
        cursorBubbleRef.current.style.transform = `translate3d(${cx.toFixed(3)}rem, ${cy.toFixed(3)}rem, 0)`;
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setGrassOffset({ x: -nx * 3.2, y: -ny * 1.6 });

    const rem =
      parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    const maxX = rect.width / rem - 13;
    const maxY = rect.height / rem - 5;
    pointerTarget.current = {
      x: Math.max(1, Math.min(maxX, (e.clientX - rect.left) / rem + 0.6)),
      y: Math.max(1, Math.min(maxY, (e.clientY - rect.top) / rem + 0.6)),
      inside: true,
    };
  };

  const hoveredActive = hoveredId ? !!enabledModules[hoveredId] : true;
  const pillLabel =
    hoveredId === null
      ? lang === 'ar'
        ? 'اضغط للتفعيل'
        : 'Click to toggle'
      : hoveredActive
      ? lang === 'ar'
        ? 'ميزة مفعّلة ✓'
        : 'Enabled ✓'
      : lang === 'ar'
      ? 'ميزة باهتة — فعّلها'
      : 'Off — click to enable';

  return (
    <div
      ref={cardRef}
      className="usecase-reveal faded-card-mobile"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        setGrassOffset({ x: 0, y: 0 });
        setHoveredId(null);
        pointerTarget.current.inside = false;
      }}
      style={{
        position: 'relative',
        height: '44.6rem',
        backgroundColor: '#0E0E12',
        borderRadius: 0,
        overflow: 'hidden',
        color: '#FFFFFF',
      }}
    >
      <CardGrassBackdrop
        imageUrl={CARD_HILL_URL}
        offsetX={grassOffset.x}
        offsetY={grassOffset.y}
      />

      {/* Interactive Grid of Bot Feature Squares (faded if not enabled!) */}
      <div
        className="faded-matrix-grid"
        style={{
          position: 'relative',
          zIndex: 5,
          padding: '2.8rem 2.8rem 0',
        }}
      >
        {t.modules.map((mod) => {
          const isEnabled = !!enabledModules[mod.id];
          const isHovered = hoveredId === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onToggleModule(mod.id)}
              onPointerEnter={() => setHoveredId(mod.id)}
              onPointerLeave={() => setHoveredId(null)}
              style={{
                textAlign: lang === 'ar' ? 'right' : 'left',
                padding: '1.25rem 1.2rem',
                backgroundColor: isEnabled
                  ? 'rgba(255, 255, 255, 0.16)'
                  : 'rgba(255, 255, 255, 0.04)',
                border: isEnabled
                  ? '1px solid rgba(255, 255, 255, 0.62)'
                  : '1px dashed rgba(255, 255, 255, 0.25)',
                color: '#FFFFFF',
                opacity: isEnabled ? 1 : isHovered ? 0.72 : 0.36,
                transform: isHovered ? 'translateY(-0.35rem)' : 'translateY(0)',
                transition: 'opacity 0.2s ease, transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease',
                cursor: 'pointer',
                borderRadius: 0,
                fontFamily: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.6rem',
                minHeight: '10.6rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  fontSize: '1rem',
                  opacity: 0.85,
                }}
              >
                <span>{mod.cat}</span>
                <span>{isEnabled ? '●' : '○'}</span>
              </div>
              <div>
                <div style={{ fontSize: '1.35rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                  {mod.title}
                </div>
                <div style={{ fontSize: '1.05rem', opacity: 0.8, lineHeight: 1.35 }}>
                  {mod.desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Pointer Follower Pill (kept cleanly inside card bounds) */}
      <div
        ref={cursorBubbleRef}
        aria-hidden="true"
        dir="ltr"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          zIndex: 8,
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.35rem',
        }}
      >
        <svg width="15" height="17" viewBox="0 0 16 18" fill="none">
          <path
            d="M1.5 1.5L14 7.5L8 9.8L5.5 16L1.5 1.5Z"
            fill="#FFFFFF"
            stroke="#0A0A0D"
            strokeWidth="1.2"
          />
        </svg>
        <div
          style={{
            marginTop: '1rem',
            backgroundColor: '#FFFFFF',
            color: '#0A0A0D',
            borderRadius: '9999px',
            padding: '0.3rem 0.9rem 0.3rem 0.35rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '1.05rem',
            fontWeight: 600,
            boxShadow: '0 0.8rem 2rem rgba(0,0,0,0.4)',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            className="avatar-crop avatar-pos-4"
            style={{ width: '1.8rem', height: '1.8rem', borderRadius: '50%', flexShrink: 0 }}
          />
          <span>{pillLabel}</span>
        </div>
      </div>

      {/* Bottom Copy */}
      <div
        style={{
          position: 'absolute',
          left: '3.2rem',
          right: '3.2rem',
          bottom: '3rem',
          zIndex: 6,
          pointerEvents: 'none',
        }}
      >
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '2.45rem', fontWeight: 500, color: '#FFFFFF' }}>
          {t.card2Title}
        </h3>
        <p
          style={{
            margin: 0,
            maxWidth: '58rem',
            fontSize: '1.6rem',
            lineHeight: 1.4,
            color: 'rgba(255,255,255,0.88)',
          }}
        >
          {t.card2Desc}
        </p>
      </div>
    </div>
  );
};

/* ---------- Card 3: Guaranteed Member Growth (Interactive User-Controlled Count) ---------- */
const MemberGrowthCard: React.FC<{
  cardRef: React.RefObject<HTMLDivElement | null>;
  lang: Lang;
}> = ({ cardRef, lang }) => {
  const t = COPY[lang];
  const [grassOffset, setGrassOffset] = useState({ x: 0, y: 0 });
  const [curveT, setCurveT] = useState(0.42);
  const chartRef = useRef<HTMLDivElement | null>(null);

  const evalCurve = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    const u = 1 - clamped;
    const x =
      u * u * u * 10 +
      3 * u * u * clamped * 210 +
      3 * u * clamped * clamped * 380 +
      clamped * clamped * clamped * 590;
    const y =
      u * u * u * 205 +
      3 * u * u * clamped * 195 +
      3 * u * clamped * clamped * 110 +
      clamped * clamped * clamped * 32;
    return { x, y };
  };

  const pt = evalCurve(curveT);
  // Virtual member count from 500 up to 50,000 members controlled freely by user
  const targetMembers = Math.round(500 + Math.pow(curveT, 1.4) * 49500);
  const formattedMembers = targetMembers.toLocaleString('en-US');

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setGrassOffset({ x: -nx * 3.2, y: -ny * 1.6 });

    if (chartRef.current) {
      const cRect = chartRef.current.getBoundingClientRect();
      const relX = (e.clientX - cRect.left) / cRect.width;
      if (relX >= 0 && relX <= 1) {
        setCurveT(Math.max(0, Math.min(1, relX)));
      }
    }
  };

  return (
    <div
      ref={cardRef}
      className="usecase-reveal usecase-card-full"
      onPointerMove={handleCardPointerMove}
      onPointerLeave={() => {
        setGrassOffset({ x: 0, y: 0 });
      }}
      style={{
        position: 'relative',
        height: '44.6rem',
        backgroundColor: '#0A0A0D',
        borderRadius: 0,
        overflow: 'hidden',
        color: '#FFFFFF',
      }}
    >
      <CardGrassBackdrop
        imageUrl={CARD_GRASS_CLOSEUP_URL}
        offsetX={grassOffset.x}
        offsetY={grassOffset.y}
        tall
      />

      {/* Title & Text */}
      <div
        style={{
          position: 'absolute',
          left: lang === 'ar' ? 'auto' : '4.2rem',
          right: lang === 'ar' ? '4.2rem' : 'auto',
          bottom: '3.4rem',
          maxWidth: '35rem',
          zIndex: 6,
          pointerEvents: 'none',
        }}
      >
        <h3 style={{ margin: '0 0 0.8rem', fontSize: '2.5rem', fontWeight: 500, color: '#FFFFFF' }}>
          {t.card3Title}
        </h3>
        <p style={{ margin: 0, fontSize: '1.6rem', lineHeight: 1.4, color: 'rgba(255,255,255,0.88)' }}>
          {t.card3Desc}
        </p>
      </div>

      {/* Interactive Chart + User-Controllable Slider */}
      <div
        ref={chartRef}
        dir="ltr"
        className="crm-chart-box"
        style={{
          position: 'absolute',
          left: lang === 'ar' ? '4.2rem' : 'auto',
          right: lang === 'ar' ? 'auto' : '4.2rem',
          top: '3.6rem',
          bottom: '3.2rem',
          width: '56%',
          zIndex: 6,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <span style={{ fontSize: '1.45rem', fontWeight: 500, color: 'rgba(255,255,255,0.88)' }}>
            {t.card3MetricLabel}
          </span>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '0.65rem',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span style={{ fontSize: '2.7rem', fontWeight: 600, color: '#FFFFFF' }}>
              {formattedMembers}
            </span>
            <span style={{ fontSize: '1.35rem', color: 'rgba(255,255,255,0.78)' }}>
              {t.card3Unit}
            </span>
          </div>
        </div>

        <div style={{ position: 'relative', flex: 1, marginTop: '1rem' }}>
          <svg
            viewBox="0 0 600 240"
            preserveAspectRatio="none"
            style={{ width: '100%', height: '100%', overflow: 'visible', display: 'block' }}
          >
            <defs>
              <linearGradient id="valkGrowthFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            <path
              d="M 10 205 C 210 195, 380 110, 590 32 L 590 240 L 10 240 Z"
              fill="url(#valkGrowthFill)"
            />
            <path
              d="M 10 205 C 210 195, 380 110, 590 32"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.4"
            />
            <line
              x1={pt.x}
              y1={pt.y}
              x2={pt.x}
              y2="240"
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
            <circle cx={pt.x} cy={pt.y} r="13" fill="rgba(255, 255, 255, 0.25)" />
            <circle cx={pt.x} cy={pt.y} r="5.5" fill="#FFFFFF" stroke="#0A0A0D" strokeWidth="1.5" />
          </svg>

          <div
            style={{
              position: 'absolute',
              left: `${(pt.x / 600) * 100}%`,
              top: `${(pt.y / 240) * 100}%`,
              transform:
                curveT > 0.72
                  ? 'translate(-115%, -50%)'
                  : 'translate(1.4rem, -50%)',
              backgroundColor: '#FFFFFF',
              color: '#0A0A0D',
              borderRadius: '9999px',
              padding: '0.42rem 1rem',
              fontSize: '1.15rem',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              boxShadow: '0 0.8rem 2rem rgba(0, 0, 0, 0.45)',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            {formattedMembers} {t.card3Unit}
          </div>
        </div>

        {/* Direct slider so mobile & desktop users can smoothly dial any member count */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', marginTop: '0.8rem' }}>
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(curveT * 100)}
            aria-label={t.card3MetricLabel}
            onChange={(e) => setCurveT(Number(e.target.value) / 100)}
            style={{
              flex: 1,
              accentColor: '#FFFFFF',
              cursor: 'pointer',
            }}
          />
          <span style={{ fontSize: '1.1rem', color: 'rgba(255,255,255,0.8)', whiteSpace: 'nowrap' }}>
            {t.card3ActiveNote}
          </span>
        </div>
      </div>
    </div>
  );
};
