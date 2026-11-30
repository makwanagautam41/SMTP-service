import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const MobileScrollSearchBar = () => {
  const { setIsSearchOpen } = useTheme();
  const [showBar, setShowBar] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (!isMobile) return;

    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY > lastScrollY && currentY > 120) {
        setShowBar(true);
      } else if (currentY < lastScrollY) {
        setShowBar(false);
      }
      setLastScrollY(currentY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY, isMobile]);

  if (!isMobile) return null;

  return (
    <AnimatePresence>
      {showBar && (
        <motion.div
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeInOut" }}
          className="fixed top-0 left-0 right-0 z-50 md:hidden bg-card/90 backdrop-blur-md border-b border-border shadow-xs"
        >
          <div className="p-2">
            <div className="relative flex items-center">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                placeholder="Search documentation..."
                onClick={() => setIsSearchOpen(true)}
                readOnly
                className="w-full pl-11 pr-4 py-2 text-sm rounded-md outline-none bg-background text-foreground border border-border cursor-pointer placeholder:text-muted-foreground"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MobileScrollSearchBar;
