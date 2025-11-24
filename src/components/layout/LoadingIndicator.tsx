
"use client";

export function LoadingIndicator() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <div className="w-24 h-24">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid"
          width="96"
          height="96"
          style={{ shapeRendering: 'geometricPrecision', textRendering: 'geometricPrecision', imageRendering: 'optimizeQuality', fillRule: 'evenodd', clipRule: 'evenodd' }}
        >
          <style>
            {`
              .building-path {
                stroke: hsl(var(--primary));
                stroke-width: 2;
                fill: none;
                stroke-dasharray: 400;
                stroke-dashoffset: 400;
                animation: draw 2s ease-in-out forwards, pulse 1.5s ease-in-out infinite 2s;
              }
              @keyframes draw {
                to {
                  stroke-dashoffset: 0;
                }
              }
              @keyframes pulse {
                0% { opacity: 1; }
                50% { opacity: 0.6; }
                100% { opacity: 1; }
              }
            `}
          </style>
          <path
            className="building-path"
            d="M20,80 L20,30 L50,10 L80,30 L80,80 L20,80 M40,80 L40,60 L60,60 L60,80 M50,50 L65,50 L65,35 L50,35z"
          />
        </svg>
      </div>
    </div>
  );
}
