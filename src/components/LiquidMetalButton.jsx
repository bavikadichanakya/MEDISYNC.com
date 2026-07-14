import React, { memo, forwardRef } from "react";
import { LiquidMetal as LiquidMetalShader } from "@paper-design/shaders-react";
import "./LiquidMetalButton.css";

// Helper for joining class names
const cn = (...classes) => classes.filter(Boolean).join(" ");

// ============================================================================
// LiquidMetal - Base shader wrapper component
// ============================================================================
export const LiquidMetal = memo(function LiquidMetal({
    colorBack = "#0a0a0a",
    colorTint = "#fbbf24",
    speed = 0.5,
    repetition = 4,
    distortion = 0.1,
    scale = 1,
    className,
    style,
}) {
    return (
        <div
            className={cn("liquid-metal-shader-container", className)}
            style={style}
        >
            <LiquidMetalShader
                colorBack={colorBack}
                colorTint={colorTint}
                speed={speed}
                repetition={repetition}
                distortion={distortion}
                softness={0}
                shiftRed={0.3}
                shiftBlue={-0.3}
                angle={45}
                shape="none"
                scale={scale}
                fit="cover"
                style={{ width: "100%", height: "100%" }}
            />
        </div>
    );
});

LiquidMetal.displayName = "LiquidMetal";

// ============================================================================
// LiquidMetalButton - Premium button with liquid metal border effect
// ============================================================================
export const LiquidMetalButton = forwardRef(
    (
        {
            children,
            icon,
            borderWidth = 3,
            metalConfig,
            size = "md",
            className,
            disabled,
            style,
            ...props
        },
        ref
    ) => {
        const sizeClass = `liquid-metal-btn-${size}`;
        const iconSizeClass = `liquid-metal-icon-${size}`;

        return (
            <button
                ref={ref}
                disabled={disabled}
                className={cn("liquid-metal-btn", className)}
                style={style}
                {...props}
            >
                <div
                    className="liquid-metal-border-wrapper"
                    style={{ padding: `${borderWidth}px` }}
                >
                    {/* Liquid Metal Border Layer */}
                    <LiquidMetal
                        colorBack={metalConfig?.colorBack ?? "#0a0a0a"}
                        colorTint={metalConfig?.colorTint ?? "#fbbf24"}
                        speed={metalConfig?.speed ?? 0.5}
                        repetition={metalConfig?.repetition ?? 4}
                        distortion={metalConfig?.distortion ?? 0.12}
                        scale={metalConfig?.scale ?? 1}
                        className="absolute-fill"
                    />

                    {/* Inner Button Body */}
                    <div className={cn("liquid-metal-inner-body", sizeClass)}>
                        {icon && (
                            <div className={cn("liquid-metal-icon-container", iconSizeClass)}>
                                {icon}
                            </div>
                        )}
                        <span className="liquid-metal-label">
                            {children}
                        </span>
                    </div>
                </div>
            </button>
        );
    }
);

LiquidMetalButton.displayName = "LiquidMetalButton";

export default LiquidMetalButton;
