import React, { useEffect, useRef, useState } from 'react';
import { Lock, Activity, Globe, MapPin, CheckCircle, ShieldCheck } from 'lucide-react';
import ClickSpark from './ClickSpark';
import LiquidMetalButton from './LiquidMetalButton';
import './ScrollNarrative.css';
import TubesBackground from './TubesBackground';
import Lightfall from './Lightfall';

export default function ScrollNarrative({ onGetStarted }) {
  const containerRef = useRef(null);
  
  // Section refs
  const sec1Ref = useRef(null);
  const sec2Ref = useRef(null);
  const sec3Ref = useRef(null);
  const sec4Ref = useRef(null);

  // Graphic wrappers for tilt effects
  const heroGraphicWrapperRef = useRef(null);
  const s2GraphicWrapperRef = useRef(null);
  const s3GraphicWrapperRef = useRef(null);
  const s4GraphicWrapperRef = useRef(null);

  const [scrollProgress, setScrollProgress] = useState(0);

  // Pure CSS/JS 3D Parallax Tilt Handler (zero dependencies)
  const handleTilt = (e, wrapperEl) => {
    if (!wrapperEl) return;
    const rect = wrapperEl.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    
    // Normalize coordinates (-1 to 1)
    const ax = x / (rect.width / 2);
    const ay = y / (rect.height / 2);
    
    wrapperEl.style.transform = `perspective(1000px) rotateY(${ax * 15}deg) rotateX(${-ay * 15}deg)`;
    wrapperEl.style.transition = 'transform 0.1s ease-out';
  };

  const handleTiltLeave = (wrapperEl) => {
    if (!wrapperEl) return;
    wrapperEl.style.transform = 'perspective(1000px) rotateY(0deg) rotateX(0deg)';
    wrapperEl.style.transition = 'transform 0.5s ease-out';
  };

  useEffect(() => {
    // Scroll progress handler
    const handleScroll = () => {
      if (!containerRef.current) return;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const maxScroll = containerRef.current.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.max(0, Math.min(1, scrollTop / maxScroll)) : 0;
      setScrollProgress(progress);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="narrative-container" ref={containerRef}>
      {/* Background system */}
      <div className="landing-background">
        <div className="blur-blob purple-blob"></div>
        <TubesBackground className="tech-grid" enableClickInteraction={true} />
      </div>


      {/* Progress Track */}
      <div className="timeline-ui">
        <div className="timeline-track">
          <div 
            className="timeline-fill" 
            style={{ height: `${scrollProgress * 100}%` }}
          />
        </div>
      </div>

      <div className="content-layers">
        {/* SECTION 1: HERO */}
        <section className="scroll-section hero-section hero" ref={sec1Ref}>
          <div className="hero-lightfall">
            <Lightfall 
              colors={["#FFFFFF", "#F5D547", "#D4AF37", "#8C6A18"]}
              backgroundColor="#000000"
              speed={0.45}
              streakCount={6}
              streakWidth={0.8}
              streakLength={1.6}
              glow={1.35}
              density={0.5}
              twinkle={0.5}
              zoom={2.8}
              backgroundGlow={0.12}
              opacity={1}
              mouseInteraction={true}
              mouseStrength={0.7}
              mouseRadius={0.5}
            />
          </div>
          <div className="text-content animate-hero-fade">
            <div className="text-kicker">Welcome</div>
            <h1>Your Health. Synchronized.</h1>
            <p className="body-text">
              MediSync transforms scattered, messy medical records into a clean, secure timeline. Own your medical data with AI-powered insights.
            </p>
            <div className="cta-group">
              <ClickSpark sparkColor="#fbbf24" sparkCount={12} sparkRadius={24}>
                <LiquidMetalButton
                  onClick={onGetStarted}
                  size="lg"
                  icon={
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14"></path>
                      <path d="M12 5l7 7-7 7"></path>
                    </svg>
                  }
                  metalConfig={{
                    colorBack: "#151000",
                    colorTint: "#fbbf24",
                    speed: 0.6,
                    repetition: 5,
                    distortion: 0.15,
                    scale: 1.2
                  }}
                >
                  Get Started
                </LiquidMetalButton>
              </ClickSpark>
            </div>
          </div>
          
          <div 
            className="graphic-container hero-graphic-container"
            ref={heroGraphicWrapperRef}
            onPointerMove={(e) => handleTilt(e, heroGraphicWrapperRef.current)}
            onPointerLeave={() => handleTiltLeave(heroGraphicWrapperRef.current)}
          >
            <div className="hero-graphic glass-panel">
              <div className="hero-graphic-glow"></div>
              <div className="card-mockup-header">
                <Activity size={24} className="text-yellow" />
                <span className="mockup-logo-text">MediSync Vault</span>
                <span className="status-dot pulsing"></span>
              </div>
              <div className="card-mockup-line height-long"></div>
              <div className="card-mockup-line height-short"></div>
              <div className="card-mockup-grid">
                <div className="mini-grid-item">
                  <div className="mini-item-val text-blue">98%</div>
                  <div className="mini-item-lbl">Accuracy</div>
                </div>
                <div className="mini-grid-item">
                  <div className="mini-item-val text-yellow">256-bit</div>
                  <div className="mini-item-lbl">Security</div>
                </div>
              </div>
            </div>
          </div>
        </section>
        
        {/* SECTION 2: ORGANIZED */}
        <section className="scroll-section right" ref={sec2Ref}>
          <div className="text-content">
            <div className="text-kicker">Clarity</div>
            <h2>From Overwhelmed to Organized.</h2>
            <p className="body-text">
              Upload any report. Our secure medical intelligence extracts parameters, flags anomalies, and arranges your health status instantly.
            </p>
          </div>

          <div 
            className="graphic-container s2-graphic-container"
            ref={s2GraphicWrapperRef}
            onPointerMove={(e) => handleTilt(e, s2GraphicWrapperRef.current)}
            onPointerLeave={() => handleTiltLeave(s2GraphicWrapperRef.current)}
          >
            {/* Compiled clean structured card */}
            <div className="clean-card glass-panel">
              <div className="clean-card-header">
                <CheckCircle size={20} className="text-green" />
                <span>Analyzed Vault Record</span>
              </div>
              <div className="clean-data-table">
                <div className="clean-row alert-row">
                  <span>Blood Glucose</span>
                  <strong>110 mg/dL</strong>
                  <span className="range-badge">Normal</span>
                </div>
                <div className="clean-row">
                  <span>Hemoglobin</span>
                  <strong>14.5 g/dL</strong>
                  <span className="range-badge">Normal</span>
                </div>
                <div className="clean-row">
                  <span>Cholesterol</span>
                  <strong>185 mg/dL</strong>
                  <span className="range-badge">Normal</span>
                </div>
              </div>
            </div>
          </div>
        </section>
        
        {/* SECTION 3: ACCESSIBILITY */}
        <section className="scroll-section" ref={sec3Ref}>
          <div className="text-content">
            <div className="text-kicker">Accessibility</div>
            <h2>Always Within Reach.</h2>
            <p className="body-text">
              Access your medical profile anywhere. Designed for seamless performance across urban hospitals and remote clinics.
            </p>
          </div>

          <div 
            className="graphic-container s3-graphic-container"
            ref={s3GraphicWrapperRef}
            onPointerMove={(e) => handleTilt(e, s3GraphicWrapperRef.current)}
            onPointerLeave={() => handleTiltLeave(s3GraphicWrapperRef.current)}
          >
            <svg className="connection-svg" viewBox="0 0 200 200">
              <path className="dashed-connection" d="M 100 100 L 40 50" />
              <path className="dashed-connection" d="M 100 100 L 160 150" />
            </svg>
            
            <div className="map-node map-node-center glass-panel">
              <Globe size={24} className="text-blue animate-pulse-slow" />
              <span className="node-label">MediSync Cloud</span>
            </div>

            <div className="map-node map-node-urban glass-panel">
              <MapPin size={18} className="text-yellow" />
              <span className="node-label">Metro Hospital</span>
            </div>

            <div className="map-node map-node-rural glass-panel">
              <MapPin size={18} className="text-green" />
              <span className="node-label">Community Clinic</span>
            </div>
          </div>
        </section>

        {/* SECTION 4: SECURITY */}
        <section className="scroll-section right" ref={sec4Ref}>
          <div className="text-content">
            <div className="text-kicker">Security</div>
            <h2>Absolute Confidentiality.</h2>
            <p className="body-text">
              Your health history is strictly encrypted and protected with industry-standard guards. Your vault, your key.
            </p>
          </div>

          <div 
            className="graphic-container s4-graphic-container"
            ref={s4GraphicWrapperRef}
            onPointerMove={(e) => handleTilt(e, s4GraphicWrapperRef.current)}
            onPointerLeave={() => handleTiltLeave(s4GraphicWrapperRef.current)}
          >
            <div className="shield-ring"></div>
            <div className="vault-shield glass-panel">
              <ShieldCheck size={80} className="text-yellow shield-icon" />
              <div className="vault-status">
                <Lock size={16} className="text-green" />
                <span>256-Bit Encrypted</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Floating Scroll to Top Button */}
      <LiquidMetalButton
        onClick={scrollToTop}
        size="md"
        className={`btn-scroll-top ${scrollProgress > 0.95 ? 'visible' : ''}`}
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5"></path>
            <polyline points="5 12 12 5 19 12"></polyline>
          </svg>
        }
        metalConfig={{
          colorBack: "#050b14",
          colorTint: "#96c8ff",
          speed: 0.5,
          repetition: 4,
          distortion: 0.15,
          scale: 1
        }}
      >
        Back to Top
      </LiquidMetalButton>
    </div>
  );
}
