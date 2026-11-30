import React, { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, ArrowLeft } from "lucide-react";
import gsap from "gsap";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const navigate    = useNavigate();
  const containerRef = useRef(null);
  const numberRef    = useRef(null);
  const textRef      = useRef(null);
  const buttonsRef   = useRef(null);
  const glitchRef    = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set([numberRef.current, textRef.current, buttonsRef.current], { opacity: 0, y: 30 });

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.to(numberRef.current, { opacity: 1, y: 0, duration: 0.8, ease: "back.out(1.7)" })
        .to(glitchRef.current, { x: -5, duration: 0.1, repeat: 3, yoyo: true, ease: "power1.inOut" }, "-=0.3")
        .to(textRef.current, { opacity: 1, y: 0, duration: 0.6 }, "-=0.4")
        .to(buttonsRef.current, { opacity: 1, y: 0, duration: 0.6 }, "-=0.3");

      gsap.to(numberRef.current, { y: -10, duration: 2, repeat: -1, yoyo: true, ease: "sine.inOut" });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16 overflow-hidden relative bg-background"
    >
      {/* Subtle ambient blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-muted blur-3xl opacity-50 pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-muted blur-3xl opacity-50 pointer-events-none" />

      <div className="text-center relative z-10">
        {/* 404 */}
        <div ref={numberRef} className="relative mb-8">
          <h1
            ref={glitchRef}
            className="text-[9rem] md:text-[12rem] font-bold leading-none tracking-tighter text-foreground"
          >
            404
          </h1>
          <h1 className="absolute top-0 left-0 text-[9rem] md:text-[12rem] font-bold leading-none -z-10 blur-sm opacity-10 text-foreground">
            404
          </h1>
        </div>

        {/* Text */}
        <div ref={textRef} className="mb-10 space-y-3">
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-foreground">
            Page not found
          </h2>
          <p className="text-muted-foreground max-w-sm mx-auto leading-relaxed">
            The page you're looking for has wandered off into the digital void.
          </p>
        </div>

        {/* Buttons */}
        <div ref={buttonsRef} className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="outline" onClick={() => navigate(-1)} className="gap-2">
            <ArrowLeft size={15} /> Go back
          </Button>
          <Button asChild className="gap-2">
            <Link to="/"><Home size={15} /> Home page</Link>
          </Button>
        </div>

        {/* Decorative dots */}
        <div className="mt-14 flex justify-center gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce"
              style={{ animationDelay: `${i * 0.2}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default NotFound;
