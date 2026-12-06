import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DiscoveryPanel } from "@/components/DiscoveryPanel";

describe("DiscoveryPanel", () => {
  it("renders recurring coordinator sinks and candidate rounds and triggers promote", () => {
    const onPromote = vi.fn();

    render(
      <DiscoveryPanel
        coordinators={[
          {
            address: "bc1qnewcoord00000000000000000000",
            candidate_kind: "joinmarket_candidate",
            round_count: 4,
            total_volume_sats: 120_000_000,
            total_volume_btc: 1.2,
            last_seen_ts: 1732630000,
            entity_name: null,
            category: null,
          },
        ]}
        candidates={[
          {
            txid: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4",
            candidate_kind: "joinmarket_candidate",
            block_height: 870600,
            timestamp: 1732630000,
            input_count: 6,
            output_count: 11,
            equal_denom_count: 1,
            equal_output_ratio: 0.45,
            top_denom_sats: 500_000,
            top_denom_btc: 0.005,
            total_out_sats: 3_000_000,
            total_out_btc: 0.03,
            fee_sink_address: "bc1qnewcoord00000000000000000000",
            confidence: 0.78,
          },
        ]}
        onPromoteCoordinator={onPromote}
      />,
    );

    expect(screen.getAllByText("JoinMarket").length).toBe(2);
    fireEvent.click(screen.getByText("Register Mixer"));
    expect(onPromote).toHaveBeenCalledWith(
      "bc1qnewcoord00000000000000000000",
      "joinmarket_candidate",
    );
  });
});
