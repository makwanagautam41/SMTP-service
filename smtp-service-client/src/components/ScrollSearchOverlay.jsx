import React, { useEffect, useState } from "react";
import { IconSearch } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useRouteQuery } from "@/hooks/useRouteQueryParam";

const ScrollSearchOverlay = () => {
  const { setParams } = useRouteQuery();
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowBar(window.scrollY > 180);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!showBar) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 md:hidden">
      <Button
        variant="default"
        size="sm"
        onClick={() => setParams({ search: "open" })}
        className="rounded-full shadow-md gap-2"
      >
        <IconSearch className="size-4" />
        Search docs
      </Button>
    </div>
  );
};

export default ScrollSearchOverlay;
