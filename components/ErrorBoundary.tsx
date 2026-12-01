"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { dictionaries, type Locale } from "@/lib/i18n/dictionaries";

type Props = {
  children: React.ReactNode;
  onReset?: () => void;
  onRepair?: (errorMessage: string) => void | Promise<void>;
};

type State = { error: Error | null; repairing: boolean; locale: Locale };

function readLocale(): Locale {
  if (typeof window === "undefined") return "zh";
  try {
    const saved = localStorage.getItem("atoms-locale");
    if (saved === "en" || saved === "zh") return saved;
  } catch {
    /* ignore */
  }
  return "zh";
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, repairing: false, locale: "zh" };

  componentDidMount() {
    this.setState({ locale: readLocale() });
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[ErrorBoundary]", error);
  }

  render() {
    const t = dictionaries[this.state.locale];
    if (this.state.error) {
      return (
        <Alert variant="destructive" className="m-4">
          <AlertTitle>{t.renderError}</AlertTitle>
          <AlertDescription className="mt-2 space-y-3">
            <p className="text-sm">{this.state.error.message}</p>
            <div className="flex flex-wrap gap-2">
              {this.props.onRepair ? (
                <Button
                  size="sm"
                  disabled={this.state.repairing}
                  onClick={async () => {
                    const msg = this.state.error?.message || "unknown render error";
                    this.setState({ repairing: true });
                    try {
                      await this.props.onRepair?.(msg);
                      this.setState({ error: null, repairing: false });
                    } catch {
                      this.setState({ repairing: false });
                    }
                  }}
                >
                  {this.state.repairing ? t.autoFixing : t.autoFix}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  this.setState({ error: null });
                  this.props.onReset?.();
                }}
              >
                {t.retry}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      );
    }
    return this.props.children;
  }
}
