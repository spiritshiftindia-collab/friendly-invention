
"use client";

import * as React from "react"

const MOBILE_BREAKPOINT = 768

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined);

  React.useEffect(() => {
    const checkDevice = () => {
        setIsMobile(window.innerWidth <= MOBILE_BREAKPOINT);
    };

    // Check on initial load
    checkDevice();

    // Add resize listener
    window.addEventListener('resize', checkDevice);

    // Cleanup listener on component unmount
    return () => {
        window.removeEventListener('resize', checkDevice);
    };
  }, []); // Empty dependency array ensures this effect runs only once on mount

  return isMobile;
}
