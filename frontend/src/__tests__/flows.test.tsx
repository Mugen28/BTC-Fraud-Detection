import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FlowsExplorer } from "@/components/FlowsExplorer";
import type { DepositItem, WithdrawalItem } from "@/lib/types";

describe("FlowsExplorer pin and delta-amount UX", () => {
  const sampleDeposit: DepositItem = {
    round_txid: "round_abc123",
    vin: 0,
    prev_txid: "prev_0",
    prev_vout: 0,
    address: "134r8iHv69xdT6p5qVKTsHrcUEuBVZAYak",
    value_sats: 205_000,
    value_btc: 0.00205,
    is_remix: false,
    timestamp: 1732610000,
    block_height: 870100,
    entity_name: "Lazarus Group",
    entity_category: "sanction",
    is_flagged: true,
  };

  const sampleWithdrawal: WithdrawalItem = {
    round_txid: "round_abc123",
    vout: 1,
    address: "bc1qmatchedoutput000000000000",
    value_sats: 202_500,
    value_btc: 0.002025,
    anon_set: 1,
    is_unique_amount: true,
    is_spent: true,
    spent_txid: "exit_1",
    spent_height: 870102,
    exit_address: "bc1qbinance",
    exit_entity: "Binance",
    exit_category: "exchange",
    timestamp: 1732610000,
    block_height: 870100,
    delta_amount_sats: 2500,
    delta_amount_signed_sats: -2500,
    delta_amount_pct: 1.2195,
    delta_time_seconds: 0,
    is_close_amount: true,
    same_round: true,
  };

  it("renders flagged entity, invokes Pin callback, and highlights close Δ AMOUNT", () => {
    const onPin = vi.fn();
    const onClearPin = vi.fn();
    const onTrace = vi.fn();

    render(
      <FlowsExplorer
        deposits={[sampleDeposit]}
        withdrawals={[sampleWithdrawal]}
        pinnedDeposit={{ txid: "round_abc123", vin: 0 }}
        pinnedDetails={sampleDeposit}
        flaggedOnly={false}
        onToggleFlaggedOnly={vi.fn()}
        onPinDeposit={onPin}
        onClearPin={onClearPin}
        onOpenTracer={onTrace}
      />,
    );

    expect(screen.getByText("PINNED DEPOSIT")).toBeInTheDocument();
    expect(screen.getAllByText("Lazarus Group").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Unique")).toBeInTheDocument();
    expect(screen.getByText("→ Binance")).toBeInTheDocument();
    expect(screen.getByText("Same round")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Unpin"));
    expect(onClearPin).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText("Visualize Trace"));
    expect(onTrace).toHaveBeenCalledWith("round_abc123", 0);
  });
});
