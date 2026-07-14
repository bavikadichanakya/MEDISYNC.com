import React, { useRef, useEffect } from 'react';

export default function Lightfall({
  colors = ['#F5D547', '#E8B923', '#C9961A', '#8B5CF6'],
  backgroundColor = '#050505',
  speed = 0.45,
  streakCount = 6,
  streakWidth = 0.8,
  streakLength = 1.6,
  glow = 1.3,
  density = 0.5,
  twinkle = 0.6,
  zoom = 2.8,
  backgroundGlow = 0.2,
  opacity = 1,
  mouseInteraction = true,
  mouseStrength = 0.7,
  mouseRadius = 0.5,
  className = ''
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let animationFrameId;
    let width = window.innerWidth;
    let height = window.innerHeight;
    
    // Mouse state
    let mouseX = -1000;
    let mouseY = -1000;

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };
    
    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };
    
    const handleMouseLeave = () => {
      mouseX = -1000;
      mouseY = -1000;
    };

    window.addEventListener('resize', handleResize);
    if (mouseInteraction) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseleave', handleMouseLeave);
    }
    
    handleResize();

    // Initialize streaks
    // Base amount modified by density
    const numStreaks = Math.floor((width * height) / 50000 * density * streakCount * 2);
    const streaks = [];

    for (let i = 0; i < numStreaks; i++) {
      streaks.push({
        x: Math.random() * width,
        y: Math.random() * height - height,
        length: (Math.random() * 100 + 50) * streakLength * zoom,
        width: (Math.random() * 2 + 1) * streakWidth * zoom,
        speed: (Math.random() * 3 + 1) * speed * zoom,
        color: colors[Math.floor(Math.random() * colors.length)],
        opacity: Math.random(),
        twinkleSpeed: (Math.random() * 0.05 + 0.01) * twinkle,
        twinklePhase: Math.random() * Math.PI * 2
      });
    }

    const draw = () => {
      // Clear with background color and opacity
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, width, height);

      // Render streaks
      for (let i = 0; i < streaks.length; i++) {
        const streak = streaks[i];
        
        // Update position
        streak.y += streak.speed;
        
        // Update twinkle
        streak.twinklePhase += streak.twinkleSpeed;
        const currentOpacity = (Math.sin(streak.twinklePhase) * 0.5 + 0.5) * opacity;

        // Mouse interaction
        let drawX = streak.x;
        let drawY = streak.y;
        
        if (mouseInteraction && mouseX > -1000) {
          const dx = drawX - mouseX;
          const dy = drawY - mouseY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const influenceRadius = height * mouseRadius;
          
          if (dist < influenceRadius) {
            const force = (1 - dist / influenceRadius) * mouseStrength * 100;
            drawX += (dx / dist) * force;
            drawY += (dy / dist) * force;
          }
        }

        // Reset if off screen
        if (streak.y > height + streak.length) {
          streak.y = -streak.length;
          streak.x = Math.random() * width;
        }

        // Draw streak with glow
        ctx.save();
        ctx.beginPath();
        const gradient = ctx.createLinearGradient(drawX, drawY, drawX, drawY - streak.length);
        gradient.addColorStop(0, `rgba(${hexToRgb(streak.color)}, ${currentOpacity})`);
        gradient.addColorStop(1, `rgba(${hexToRgb(streak.color)}, 0)`);
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = streak.width;
        ctx.lineCap = 'round';
        
        // Glow effect
        if (glow > 0) {
          ctx.shadowBlur = glow * 10;
          ctx.shadowColor = streak.color;
        }
        
        ctx.moveTo(drawX, drawY);
        ctx.lineTo(drawX, drawY - streak.length);
        ctx.stroke();
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (mouseInteraction) {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseleave', handleMouseLeave);
      }
      cancelAnimationFrame(animationFrameId);
    };
  }, [
    colors, backgroundColor, speed, streakCount, streakWidth, 
    streakLength, glow, density, twinkle, zoom, opacity, 
    mouseInteraction, mouseStrength, mouseRadius
  ]);

  // Helper function to convert hex to rgb string "r, g, b"
  function hexToRgb(hex) {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? 
      `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` 
      : '255, 255, 255';
  }

  return (
    <canvas 
      ref={canvasRef} 
      className={className}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        pointerEvents: mouseInteraction ? 'auto' : 'none'
      }} 
    />
  );
}
