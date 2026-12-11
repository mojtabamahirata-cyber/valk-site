import React, { useEffect, useRef, useState } from 'react';
import { COPY, Lang } from '../i18n';

interface WorkflowDashboardProps {
  cursorNormX: React.MutableRefObject<number>;
  cursorNormY: React.MutableRefObject<number>;
  lang: Lang;
  tourHighlight?: boolean;
  onOpenFullDashboard: () => void;
}

interface StepPos {
  x: number;
  y: number;
}

type StepKey = 'trigger' | 'guard' | 'welcome';

const INITIAL_STEPS: Record<StepKey, StepPos> = {
  trigger: { x: 4.0, y: 11.8 },
  guard: { x: 28.5, y: 7.8 },
  welcome: { x: 28.5, y: 17.6 },
};

const STEP_SIZE: Record<StepKey, { w: number; h: number }> = {
  trigger: { w: 18.0, h: 7.2 },
  guard: { w: 18.2, h: 3.8 },
  welcome: { w: 18.0, h: 7.0 },
};

export const WorkflowDashboard: React.FC<WorkflowDashboardProps> = ({
  cursorNormX,
  cursorNormY,
  lang,
  tourHighlight = false,
  onOpenFullDashboard,
}) => {
  const t = COPY[lang];
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [steps, setSteps] = useState<Record<StepKey, StepPos>>(INITIAL_STEPS);
  const [draggingKey, setDraggingKey] = useState<StepKey | null>(null);
  const [hasDragged, setHasDragged] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [zoom, setZoom] = useState(80);
  const [applied, setApplied] = useState(false);
  const [activeNav, setActiveNav] = useState<'general' | 'protection' | 'fun' | 'dash'>('protection');
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  const dragMeta = useRef<{
    key: StepKey;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    pxPerRem: number;
    maxX: number;
    maxY: number;
  } | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let raf = 0;
    let curRx = 0;
    let curRy = 0;
    let curLift = 0;

    const tick = () => {
      const el = tiltRef.current;
      if (el) {
        const nx = cursorNormX.current - 0.5;
        const ny = cursorNormY.current - 0.5;
        const targetRy = nx * 9;
        const targetRx = -ny * 8;
        const targetLift = -ny * 1.4;

        curRx += (targetRx - curRx) * 0.08;
        curRy += (targetRy - curRy) * 0.08;
        curLift += (targetLift - curLift) * 0.08;

        el.style.transform = `translate3d(0, ${curLift.toFixed(3)}rem, 0) rotateX(${curRx.toFixed(3)}deg) rotateY(${curRy.toFixed(3)}deg)`;
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [cursorNormX, cursorNormY]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const triggerSaveCycle = () => {
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      setSaveStatus('saved');
    }, 550);
  };

  const handleStepPointerDown = (
    key: StepKey,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const rootFontSize =
      parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    const scale = zoom / 100;
    const pxPerRem = rootFontSize * scale;

    const canvasRect = canvasRef.current?.getBoundingClientRect();
    const canvasWRem = canvasRect ? canvasRect.width / pxPerRem : 54;
    const canvasHRem = canvasRect ? canvasRect.height / pxPerRem : 34;

    dragMeta.current = {
      key,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: steps[key].x,
      origY: steps[key].y,
      pxPerRem,
      maxX: Math.max(4, canvasWRem - STEP_SIZE[key].w - 1),
      maxY: Math.max(4, canvasHRem - STEP_SIZE[key].h - 1),
    };

    setDraggingKey(key);
    setHasDragged(true);
  };

  const handleStepPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMeta.current;
    if (!meta) return;

    const dxRem = (e.clientX - meta.startClientX) / meta.pxPerRem;
    const dyRem = (e.clientY - meta.startClientY) / meta.pxPerRem;

    const nextX = Math.max(1, Math.min(meta.maxX, meta.origX + dxRem));
    const nextY = Math.max(1, Math.min(meta.maxY, meta.origY + dyRem));

    setSteps((prev) => ({
      ...prev,
      [meta.key]: { x: nextX, y: nextY },
    }));
  };

  const handleStepPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragMeta.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragMeta.current = null;
    setDraggingKey(null);
    triggerSaveCycle();
  };

  const handleUndo = () => {
    setSteps(INITIAL_STEPS);
    setZoom(80);
    triggerSaveCycle();
  };

  const buildSCurve = (fromKey: StepKey, toKey: StepKey) => {
    const from = steps[fromKey];
    const to = steps[toKey];
    const x1 = from.x + STEP_SIZE[fromKey].w;
    const y1 = from.y + STEP_SIZE[fromKey].h / 2;
    const x2 = to.x;
    const y2 = to.y + STEP_SIZE[toKey].h / 2;
    const dx = Math.max(4, Math.abs(x2 - x1) * 0.55);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  const scaleFactor = zoom / 100;

  return (
    <div
      style={{
        position: 'absolute',
        top: '49.2rem',
        left: '50%',
        transform: 'translateX(-50%)',
        perspective: '160rem',
        zIndex: 10,
      }}
    >
      <div className="dash-entrance">
        <div
          ref={tiltRef}
          className="dash-panel"
          dir="ltr"
          style={{
            height: '46rem',
            backgroundColor: '#FFFFFF',
            borderRadius: 0,
            border: '1px solid rgba(10,10,13,0.12)',
            boxShadow: tourHighlight
              ? '0 0 0 2px #FFFFFF, 0 3.4rem 8.5rem rgba(0, 0, 0, 0.6)'
              : '0 3.2rem 8rem rgba(0, 0, 0, 0.45)',
            display: 'flex',
            overflow: 'hidden',
            transformStyle: 'preserve-3d',
            transition: 'box-shadow 0.3s ease',
            color: '#0A0A0D',
          }}
        >
          {/* Left Sidebar (hidden on <=560px mobile to avoid crowding) */}
          <aside
            className="dash-sidebar"
            style={{
              width: '17.5rem',
              flexShrink: 0,
              backgroundColor: '#F7F7F9',
              borderRight: '1px solid rgba(10, 10, 13, 0.08)',
              padding: '1.4rem 1.2rem',
              flexDirection: 'column',
              gap: '1.4rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.2rem 0.4rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <span
                  style={{
                    width: '2.2rem',
                    height: '2.2rem',
                    borderRadius: '50%',
                    backgroundColor: '#0A0A0D',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '1.15rem',
                  }}
                >
                  V
                </span>
                <span style={{ fontSize: '1.35rem', fontWeight: 600, letterSpacing: '-0.02em' }}>
                  Valk
                </span>
              </div>
              <span style={{ fontSize: '1.1rem', color: '#71717A' }}>v2.4</span>
            </div>

            <div
              style={{
                borderRadius: '9999px',
                border: '1px solid rgba(10, 10, 13, 0.1)',
                backgroundColor: '#FFFFFF',
                padding: '0.55rem 0.9rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '1.05rem',
                color: '#71717A',
              }}
            >
              <span>{lang === 'ar' ? 'بحث…' : 'Search…'}</span>
              <span style={{ fontSize: '0.95rem', color: '#A1A1AA' }}>⌘ F</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <span
                style={{
                  fontSize: '0.92rem',
                  fontWeight: 600,
                  color: '#8E8E98',
                  letterSpacing: '0.06em',
                  padding: '0.2rem 0.6rem',
                }}
              >
                {lang === 'ar' ? 'الأقسام' : 'MODULES'}
              </span>
              {(
                [
                  { id: 'general', label: t.nav.general },
                  { id: 'protection', label: t.nav.protection },
                  { id: 'fun', label: t.nav.entertainment },
                  { id: 'dash', label: t.nav.dashboard },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      if (item.id === 'dash') onOpenFullDashboard();
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.8rem',
                      border: 'none',
                      backgroundColor: isActive ? '#0A0A0D' : 'transparent',
                      color: isActive ? '#FFFFFF' : '#52525B',
                      fontSize: '1.15rem',
                      fontWeight: isActive ? 500 : 400,
                      textAlign: lang === 'ar' ? 'right' : 'left',
                      cursor: 'pointer',
                      borderRadius: '0.45rem',
                      whiteSpace: 'nowrap',
                      fontFamily: 'inherit',
                    }}
                  >
                    <span>{item.label}</span>
                    {item.id === 'dash' && <span style={{ fontSize: '1rem' }}>↗</span>}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Area */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            {/* Top Bar */}
            <header
              style={{
                height: '4.9rem',
                flexShrink: 0,
                backgroundColor: '#FFFFFF',
                borderBottom: '1px solid rgba(10, 10, 13, 0.08)',
                padding: '0 1.4rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
              }}
            >
              <div
                style={{
                  fontSize: '1.15rem',
                  color: '#71717A',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  minWidth: 0,
                }}
              >
                Valk / {t.nav.protection} /{' '}
                <strong style={{ color: '#0A0A0D', fontWeight: 600 }}>
                  {t.dashPreviewTitle}
                </strong>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={onOpenFullDashboard}
                  style={{
                    height: '2.8rem',
                    padding: '0 1.15rem',
                    borderRadius: '9999px',
                    border: 'none',
                    backgroundColor: '#0A0A0D',
                    color: '#FFFFFF',
                    fontSize: '1.08rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    fontFamily: 'inherit',
                  }}
                >
                  {t.nav.dashboard} ↗
                </button>
                <div
                  className="avatar-crop avatar-pos-0 dash-top-hide-mobile"
                  style={{
                    width: '2.8rem',
                    height: '2.8rem',
                    borderRadius: '50%',
                    border: '1px solid rgba(10, 10, 13, 0.12)',
                    flexShrink: 0,
                  }}
                />
              </div>
            </header>

            {/* Work Area */}
            <div
              className="canvas-dots"
              style={{
                flex: 1,
                position: 'relative',
                overflow: 'hidden',
                padding: '1.1rem 1.2rem',
              }}
            >
              {/* Floating Title Bar (mobile-safe flex layout without overlap) */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 4,
                  minHeight: '3.9rem',
                  backgroundColor: '#FFFFFF',
                  borderRadius: '9999px',
                  border: '1px solid rgba(10, 10, 13, 0.08)',
                  boxShadow: '0 0.4rem 1.4rem rgba(10, 10, 13, 0.05)',
                  padding: '0.4rem 1.1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.8rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: '1.15rem',
                      fontWeight: 600,
                      color: '#0A0A0D',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {lang === 'ar' ? 'نظام الحماية التلقائي' : 'Auto Shield Flow'}
                  </span>
                  <span
                    style={{
                      fontSize: '0.9rem',
                      fontWeight: 600,
                      color: '#0A0A0D',
                      backgroundColor: '#ECECEF',
                      padding: '0.2rem 0.6rem',
                      borderRadius: '9999px',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {t.dashStatusActive}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
                  <span
                    className="dash-top-hide-mobile"
                    style={{
                      fontSize: '1.02rem',
                      color: saveStatus === 'saving' ? '#52525B' : '#0A0A0D',
                      fontWeight: 500,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ⟳ {saveStatus === 'saving' ? t.dashStatusSaving : t.dashStatusSaved}
                  </span>

                  <div className="dash-avatars-hide-mobile" style={{ display: 'flex', alignItems: 'center' }}>
                    {['avatar-pos-1', 'avatar-pos-2'].map((pos, idx) => (
                      <div
                        key={pos}
                        className={`avatar-crop ${pos}`}
                        style={{
                          width: '2.1rem',
                          height: '2.1rem',
                          borderRadius: '50%',
                          border: '1.5px solid #FFFFFF',
                          marginLeft: idx === 0 ? 0 : '-0.55rem',
                        }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setApplied((p) => !p)}
                    style={{
                      height: '2.6rem',
                      padding: '0 1rem',
                      borderRadius: '9999px',
                      border: '1px solid #0A0A0D',
                      backgroundColor: applied ? '#FFFFFF' : '#0A0A0D',
                      color: applied ? '#0A0A0D' : '#FFFFFF',
                      fontSize: '1.02rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      fontFamily: 'inherit',
                    }}
                  >
                    {applied ? t.dashApplied : t.dashApply}
                  </button>
                </div>
              </div>

              {/* Interactive Canvas Container */}
              <div
                ref={canvasRef}
                style={{
                  position: 'absolute',
                  inset: 0,
                  top: '5.5rem',
                  right: rightPanelOpen ? '19.5rem' : '1.4rem',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: `scale(${scaleFactor})`,
                    transformOrigin: 'top left',
                    transition: draggingKey ? 'none' : 'transform 0.18s ease',
                  }}
                >
                  <svg
                    viewBox="0 0 100 60"
                    preserveAspectRatio="none"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100rem',
                      height: '60rem',
                      overflow: 'visible',
                      pointerEvents: 'none',
                    }}
                  >
                    <path
                      d={buildSCurve('trigger', 'guard')}
                      fill="none"
                      stroke="#0A0A0D"
                      strokeWidth="0.18"
                      className="connector-march"
                    />
                    <path
                      d={buildSCurve('trigger', 'welcome')}
                      fill="none"
                      stroke="#0A0A0D"
                      strokeWidth="0.18"
                      className="connector-march"
                    />
                  </svg>

                  {/* Step 1: Trigger */}
                  <div
                    onPointerDown={(e) => handleStepPointerDown('trigger', e)}
                    onPointerMove={handleStepPointerMove}
                    onPointerUp={handleStepPointerUp}
                    onPointerCancel={handleStepPointerUp}
                    style={{
                      position: 'absolute',
                      left: `${steps.trigger.x}rem`,
                      top: `${steps.trigger.y}rem`,
                      width: `${STEP_SIZE.trigger.w}rem`,
                      backgroundColor: '#FFFFFF',
                      borderRadius: '0.9rem',
                      overflow: 'hidden',
                      cursor: draggingKey === 'trigger' ? 'grabbing' : 'grab',
                      userSelect: 'none',
                      touchAction: 'none',
                      boxShadow:
                        draggingKey === 'trigger'
                          ? '0 0 0 2px #0A0A0D, 0 1.4rem 3.2rem rgba(10,10,13,0.18)'
                          : '0 0.6rem 1.8rem rgba(10,10,13,0.08)',
                      border: '1px solid rgba(10,10,13,0.12)',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#0A0A0D',
                        color: '#FFFFFF',
                        padding: '0.5rem 0.9rem',
                        fontSize: '1rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>{lang === 'ar' ? 'المشغّل' : 'Trigger'}</span>
                      <span>⋮</span>
                    </div>
                    <div
                      style={{
                        padding: '0.8rem 0.9rem',
                        fontSize: '1.1rem',
                        fontWeight: 500,
                        color: '#0A0A0D',
                      }}
                    >
                      {lang === 'ar' ? 'رسالة أو انضمام جديد' : 'New message or member'}
                    </div>
                  </div>

                  {/* Step 2: Guard Pill */}
                  <div
                    onPointerDown={(e) => handleStepPointerDown('guard', e)}
                    onPointerMove={handleStepPointerMove}
                    onPointerUp={handleStepPointerUp}
                    onPointerCancel={handleStepPointerUp}
                    style={{
                      position: 'absolute',
                      left: `${steps.guard.x}rem`,
                      top: `${steps.guard.y}rem`,
                      width: `${STEP_SIZE.guard.w}rem`,
                      height: `${STEP_SIZE.guard.h}rem`,
                      backgroundColor: '#FFFFFF',
                      borderRadius: '9999px',
                      padding: '0 1rem 0 0.65rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      cursor: draggingKey === 'guard' ? 'grabbing' : 'grab',
                      userSelect: 'none',
                      touchAction: 'none',
                      boxShadow:
                        draggingKey === 'guard'
                          ? '0 0 0 2px #0A0A0D, 0 1.4rem 3.2rem rgba(10,10,13,0.18)'
                          : '0 0.6rem 1.8rem rgba(10,10,13,0.08)',
                      border: '1px solid rgba(10,10,13,0.12)',
                    }}
                  >
                    <span
                      style={{
                        width: '2.2rem',
                        height: '2.2rem',
                        borderRadius: '50%',
                        backgroundColor: '#0A0A0D',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#FFFFFF',
                        fontSize: '1rem',
                        flexShrink: 0,
                      }}
                    >
                      ✓
                    </span>
                    <span style={{ fontSize: '1.05rem', fontWeight: 500, whiteSpace: 'nowrap' }}>
                      {lang === 'ar' ? 'مانع السب والانقلاب' : 'Anti-Swear & Anti-Raid'}
                    </span>
                  </div>

                  {/* Step 3: Welcome & Roles */}
                  <div
                    onPointerDown={(e) => handleStepPointerDown('welcome', e)}
                    onPointerMove={handleStepPointerMove}
                    onPointerUp={handleStepPointerUp}
                    onPointerCancel={handleStepPointerUp}
                    style={{
                      position: 'absolute',
                      left: `${steps.welcome.x}rem`,
                      top: `${steps.welcome.y}rem`,
                      width: `${STEP_SIZE.welcome.w}rem`,
                      backgroundColor: '#FFFFFF',
                      borderRadius: '0.9rem',
                      overflow: 'hidden',
                      cursor: draggingKey === 'welcome' ? 'grabbing' : 'grab',
                      userSelect: 'none',
                      touchAction: 'none',
                      boxShadow:
                        draggingKey === 'welcome'
                          ? '0 0 0 2px #0A0A0D, 0 1.4rem 3.2rem rgba(10,10,13,0.18)'
                          : '0 0.6rem 1.8rem rgba(10,10,13,0.08)',
                      border: '1px solid rgba(10,10,13,0.12)',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: '#ECECEF',
                        color: '#0A0A0D',
                        padding: '0.5rem 0.9rem',
                        fontSize: '1rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>{lang === 'ar' ? 'الترفيه والترحيب' : 'Welcome & Fun'}</span>
                      <span>⋮</span>
                    </div>
                    <div
                      style={{
                        padding: '0.8rem 0.9rem',
                        fontSize: '1.1rem',
                        fontWeight: 500,
                        color: '#0A0A0D',
                      }}
                    >
                      {lang === 'ar' ? 'ترحيب تلقائي وتوزيع رتب' : 'Greet & assign auto role'}
                    </div>
                  </div>
                </div>

                {/* Hint */}
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '1.6rem',
                    transform: 'translateX(-50%)',
                    backgroundColor: 'rgba(255,255,255,0.94)',
                    border: '1px solid rgba(10,10,13,0.1)',
                    borderRadius: '9999px',
                    padding: '0.35rem 1rem',
                    fontSize: '1rem',
                    color: '#3F3F46',
                    pointerEvents: 'none',
                    opacity: hasDragged ? 0 : 1,
                    transition: 'opacity 0.4s ease',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t.dashDragHint}
                </div>

                {/* Undo */}
                <div
                  style={{
                    position: 'absolute',
                    left: '0.2rem',
                    bottom: '6.8rem',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '9999px',
                    border: '1px solid rgba(10,10,13,0.1)',
                    padding: '0.25rem 0.5rem',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <button
                    type="button"
                    onClick={handleUndo}
                    title="Reset"
                    style={{
                      width: '2.4rem',
                      height: '2.4rem',
                      borderRadius: '50%',
                      border: 'none',
                      backgroundColor: 'transparent',
                      cursor: 'pointer',
                      fontSize: '1.2rem',
                      color: '#0A0A0D',
                    }}
                  >
                    ↶
                  </button>
                </div>

                {/* Zoom Pill */}
                <div
                  style={{
                    position: 'absolute',
                    right: '0.6rem',
                    bottom: '6.8rem',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '9999px',
                    border: '1px solid rgba(10,10,13,0.1)',
                    padding: '0.25rem 0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.7rem',
                    fontSize: '1.05rem',
                    fontWeight: 500,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(60, z - 10))}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '1.3rem' }}
                  >
                    −
                  </button>
                  <span>{zoom}%</span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(110, z + 10))}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '1.3rem' }}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Right Inspector */}
              {rightPanelOpen && (
                <div
                  className="dash-right-panel"
                  style={{
                    position: 'absolute',
                    top: '6.2rem',
                    right: '1.4rem',
                    width: '18rem',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '1.1rem',
                    border: '1px solid rgba(10,10,13,0.1)',
                    boxShadow: '0 0.8rem 2.4rem rgba(10,10,13,0.07)',
                    padding: '1.2rem',
                    flexDirection: 'column',
                    gap: '1rem',
                    zIndex: 5,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <span
                        style={{
                          width: '2.1rem',
                          height: '2.1rem',
                          borderRadius: '50%',
                          backgroundColor: '#0A0A0D',
                          color: '#FFFFFF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.95rem',
                        }}
                      >
                        V
                      </span>
                      <span style={{ fontSize: '1.18rem', fontWeight: 600 }}>
                        {lang === 'ar' ? 'الحماية' : 'Guard'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRightPanelOpen(false)}
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '1.3rem' }}
                    >
                      ×
                    </button>
                  </div>

                  <div
                    style={{
                      border: '1px solid rgba(10,10,13,0.1)',
                      borderRadius: '0.5rem',
                      padding: '0.6rem 0.75rem',
                      fontSize: '1.05rem',
                    }}
                  >
                    {lang === 'ar' ? 'حذف الكلمات تلقائياً ✓' : 'Auto-delete profanity ✓'}
                  </div>

                  <div
                    style={{
                      border: '1px solid rgba(10,10,13,0.1)',
                      borderRadius: '0.5rem',
                      padding: '0.6rem 0.75rem',
                      fontSize: '1.05rem',
                    }}
                  >
                    {lang === 'ar' ? 'قفل السيرفر عند الانقلاب' : 'Auto-lock on raid spike'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
