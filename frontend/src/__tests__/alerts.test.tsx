import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TopNav } from "@/components/TopNav";
import type { AlertItem } from "@/lib/types";

describe("TopNav Bell alerts popover", () => {
  const sampleAlerts: AlertItem[] = [
    {
      id: "flagged:wabisabi:Lazarus Group:sanction",
      kind: "flagged_inflow",
      severity: "critical",
      title: "Lazarus Group entered Wasabi WabiSabi",
      detail: "2.50000 BTC across 1 round(s) (sanction)",
      timestamp: 1732691000,
      action_section: "flagged",
      entity_name: "Lazarus Group",
    },
  ];

  it("opens alerts popover on Bell click, marks alerts read, and triggers alert navigation", () => {
    const onSelectAlert = vi.fn();

    render(
      <TopNav
        activeMixer="wabisabi"
        onSelectMixer={vi.fn()}
        searchQuery=""
        onSearchChange={vi.fn()}
        health={null}
        alerts={sampleAlerts}
        isSyncingNow={false}
        onSelectAlert={onSelectAlert}
        onOpenLabelsModal={vi.fn()}
        onOpenMobileSidebar={vi.fn()}
        onTriggerSync={vi.fn()}
      />,
    );

    const bellBtn = screen.getByRole("button", { name: "Open live alerts" });
    expect(bellBtn).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("1")).toBeInTheDocument();

    fireEvent.click(bellBtn);
    expect(bellBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog", { name: "Live Intelligence Alerts" })).toBeInTheDocument();
    expect(screen.getByText("Lazarus Group entered Wasabi WabiSabi")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Lazarus Group entered Wasabi WabiSabi"));
    expect(onSelectAlert).toHaveBeenCalledWith(sampleAlerts[0]);
  });
});
