"use client";

import { Button } from "@/components/ui/button";
import type { AppSpec, Block } from "@/lib/parse";
import { defaultColSpan } from "@/lib/parse";
import { reorderBlocks } from "@/lib/diff-blocks";

type Props = {
  spec: AppSpec;
  onChange: (spec: AppSpec) => void;
};

export function BlockReorder({ spec, onChange }: Props) {
  const move = (from: number, to: number) => {
    onChange({
      ...spec,
      blocks: reorderBlocks(spec.blocks, from, to),
    });
  };

  const setSpan = (id: string, colSpan: Block["colSpan"]) => {
    onChange({
      ...spec,
      blocks: spec.blocks.map((b) => (b.id === id ? { ...b, colSpan } : b)),
    });
  };

  return (
    <div className="rounded-2xl border border-[var(--hairline)] bg-zinc-50/80 p-3">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
        Layout
      </p>
      <div className="space-y-1.5">
        {spec.blocks.map((b, i) => (
          <div
            key={b.id}
            className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-2.5 py-1.5 text-xs shadow-[0_1px_0_rgba(9,9,11,0.04)]"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("text/plain", String(i));
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = Number(e.dataTransfer.getData("text/plain"));
              if (!Number.isNaN(from)) move(from, i);
            }}
          >
            <span className="cursor-grab text-zinc-300">⋮⋮</span>
            <span className="font-medium text-zinc-700">
              {b.type}
              <span className="ml-1 font-normal text-zinc-400">{b.id}</span>
            </span>
            <select
              className="ml-auto h-7 rounded-lg border border-zinc-200 bg-white px-1.5"
              value={defaultColSpan(b)}
              onChange={(e) =>
                setSpan(b.id, Number(e.target.value) as 3 | 4 | 6 | 8 | 12)
              }
            >
              {[3, 4, 6, 8, 12].map((n) => (
                <option key={n} value={n}>
                  {n} col
                </option>
              ))}
            </select>
            <Button
              size="xs"
              variant="ghost"
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
            >
              ↑
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={i === spec.blocks.length - 1}
              onClick={() => move(i, i + 1)}
            >
              ↓
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
