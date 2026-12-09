import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { IconArrowLeft, IconHome } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center px-4 py-12 bg-background">
      <div className="text-center max-w-md space-y-6">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Error 404
        </p>
        <h1 className="text-6xl sm:text-7xl font-semibold tracking-tighter text-foreground">
          404
        </h1>
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Page not found
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The requested route does not exist or has been moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button variant="outline" onClick={() => navigate(-1)} className="gap-1.5">
            <IconArrowLeft className="size-4" />
            Go back
          </Button>
          <Button asChild className="gap-1.5">
            <Link to="/">
              <IconHome className="size-4" />
              Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
