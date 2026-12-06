"""Integration tests for MempoolEsploraProvider and BitcoinRpcProvider using mocked HTTP."""

import httpx
import respx

from app.ingestion import BitcoinRpcProvider, MempoolEsploraProvider


@respx.mock
async def test_mempool_provider_paginates_block_and_checks_outspend() -> None:
    base = "https://mempool.space/api"
    respx.get(f"{base}/blocks/tip/height").mock(return_value=httpx.Response(200, text="870001"))
    respx.get(f"{base}/block-height/870001").mock(return_value=httpx.Response(200, text="hash_870001"))
    respx.get(f"{base}/block/hash_870001").mock(
        return_value=httpx.Response(200, json={"tx_count": 2, "timestamp": 1732601234})
    )
    respx.get(f"{base}/block/hash_870001/txs/0").mock(
        return_value=httpx.Response(
            200,
            json=[
                {
                    "txid": "tx_cb",
                    "weight": 400,
                    "fee": 0,
                    "vin": [{"is_coinbase": True}],
                    "vout": [{"value": 312500000, "scriptpubkey_address": "bc1qminer", "scriptpubkey_type": "v0_p2wpkh"}],
                },
                {
                    "txid": "tx_user",
                    "weight": 800,
                    "fee": 1500,
                    "vin": [
                        {
                            "txid": "prev_tx",
                            "vout": 1,
                            "is_coinbase": False,
                            "prevout": {"value": 100000, "scriptpubkey_address": "bc1qin", "scriptpubkey_type": "v0_p2wpkh"},
                        }
                    ],
                    "vout": [{"value": 98500, "scriptpubkey_address": "bc1qout", "scriptpubkey_type": "v0_p2wpkh"}],
                },
            ],
        )
    )
    respx.get(f"{base}/tx/tx_user/outspend/0").mock(
        return_value=httpx.Response(
            200,
            json={"spent": True, "txid": "tx_exit", "vin": 0, "status": {"block_height": 870005}},
        )
    )
    respx.get(f"{base}/tx/tx_exit").mock(
        return_value=httpx.Response(
            200,
            json={"vout": [{"value": 97000, "scriptpubkey_address": "bc1qbinance"}]},
        )
    )
    respx.get(f"{base}/v1/prices").mock(return_value=httpx.Response(200, json={"USD": 96500}))

    provider = MempoolEsploraProvider(base_url=base, request_delay_seconds=0.0)
    try:
        assert await provider.get_tip_height() == 870001
        block = await provider.get_block_at_height(870001)
        assert block.height == 870001
        assert len(block.txs) == 2
        assert block.txs[0].is_coinbase is True
        assert block.txs[1].inputs[0].value_sats == 100000
        assert block.txs[1].outputs[0].address == "bc1qout"

        outspend = await provider.get_outspend("tx_user", 0)
        assert outspend.spent is True
        assert outspend.spent_txid == "tx_exit"
        assert outspend.next_address == "bc1qbinance"
        assert await provider.get_btc_usd_price() == 96500.0
    finally:
        await provider.close()


@respx.mock
async def test_bitcoin_rpc_provider_normalizes_block_and_prevouts() -> None:
    rpc_url = "http://127.0.0.1:8332"

    def rpc_handler(request: httpx.Request) -> httpx.Response:
        import json

        body = json.loads(request.content)
        method = body["method"]
        if method == "getblockcount":
            res = 870010
        elif method == "getblockhash":
            res = "rpc_hash_870010"
        elif method == "getblock":
            res = {
                "time": 1732605000,
                "tx": [
                    {
                        "txid": "rpc_tx_1",
                        "vsize": 210,
                        "vin": [{"txid": "prev_rpc_tx", "vout": 0}],
                        "vout": [{"value": 0.01, "scriptPubKey": {"address": "bc1qmix", "type": "witness_v0_keyhash"}}],
                    }
                ],
            }
        elif method == "getrawtransaction":
            res = {
                "vout": [{"value": 0.0101, "scriptPubKey": {"address": "bc1qsrc", "type": "witness_v0_keyhash"}}]
            }
        elif method == "gettxout":
            res = None  # spent
        else:
            res = None
        return httpx.Response(200, json={"jsonrpc": "2.0", "id": body["id"], "result": res, "error": None})

    respx.post(rpc_url).mock(side_effect=rpc_handler)

    provider = BitcoinRpcProvider(rpc_url=rpc_url)
    try:
        assert await provider.get_tip_height() == 870010
        block = await provider.get_block_at_height(870010)
        assert block.block_hash == "rpc_hash_870010"
        assert len(block.txs) == 1
        tx = block.txs[0]
        assert tx.inputs[0].address == "bc1qsrc"
        assert tx.inputs[0].value_sats == 1_010_000
        assert tx.outputs[0].value_sats == 1_000_000
        assert tx.fee_sats == 10_000
        assert (await provider.get_outspend("rpc_tx_1", 0)).spent is True
    finally:
        await provider.close()
