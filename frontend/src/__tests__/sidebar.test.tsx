import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sidebar } from "@/components/Sidebar";

describe("Sidebar desktop scroll lock", () => {
  it("renders a viewport-fixed desktop sidebar container with internal scroll", () => {
    render(
      <Sidebar
        activeMixer="wabisabi"
        activeSection="overview"
        onSelectMixer={vi.fn()}
        onSelectSection={vi.fn()}
        onOpenLabelsModal={vi.fn()}
        health={null}
        isSyncingNow={false}
        onTriggerSync={vi.fn()}
        mobileOpen={false}
        onCloseMobile={vi.fn()}
      />,
    );

    const aside = screen.getByLabelText("Desktop navigation sidebar");
    expect(aside.className).toContain("lg:fixed");
    expect(aside.className).toContain("lg:inset-y-0");
    expect(aside.className).toContain("lg:left-0");
  });
});
