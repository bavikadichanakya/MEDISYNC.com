import React, { useState, useEffect } from 'react';
import './IntroVideo.css';

export default function IntroVideo({ onComplete }) {
  const [show, setShow] = useState(true);

  const handleComplete = () => {
    setShow(false);
    onComplete();
  };

  if (!show) return null;

  return (
    <div className="intro-video-container">
      <video
        autoPlay
        muted
        playsInline
        onEnded={handleComplete}
        className="intro-video"
      >
        <source src="/intro.mp4" type="video/mp4" />
      </video>
      <button className="skip-btn" onClick={handleComplete}>
        Skip
      </button>
    </div>
  );
}
