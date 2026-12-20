import type { SetupLanEndpoint } from "@/client/local-api";
import { CopyIcon } from "@/components/copy-icon";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";

interface SetupLanAccessProps {
	addresses: string[];
	endpoints?: readonly SetupLanEndpoint[] | undefined;
	discoveryEnabled: boolean;
}

interface SetupLanRow {
	key: string;
	url: string;
	label?: string | undefined;
}

function lanRows(addresses: readonly string[], endpoints: readonly SetupLanEndpoint[] | undefined): SetupLanRow[] {
	if (endpoints && endpoints.length > 0) {
		return endpoints.map((endpoint) => ({
			key: `${endpoint.interface}:${endpoint.address}:${endpoint.url}`,
			url: endpoint.url,
			label: endpoint.label || `${endpoint.interface} (${endpoint.family})`,
		}));
	}

	return addresses.map((address) => ({ key: address, url: address }));
}

/** Lists the addresses another device on the network can open the server at, so a TV or phone can connect before any public URL exists. */
export function SetupLanAccess({ addresses, endpoints, discoveryEnabled }: SetupLanAccessProps) {
	const rows = lanRows(addresses, endpoints);

	return (
		<section className="border-border bg-muted/20 flex flex-col gap-3 rounded-lg border p-4">
			<div className="flex flex-col gap-1">
				<h2 className="text-sm font-medium">{m.setup_connect_addresses_title()}</h2>
				<p className="text-muted-foreground text-xs">
					{discoveryEnabled ? m.setup_connect_discovery_on() : m.setup_connect_discovery_off()}
				</p>
			</div>
			<ul className="flex flex-col gap-2">
				{rows.map((row) => (
					<SetupLanAddressRow key={row.key} row={row} />
				))}
			</ul>
		</section>
	);
}

function SetupLanAddressRow({ row }: { row: SetupLanRow }) {
	const { hasCopied, copy } = useCopyToClipboard();

	return (
		<li className="border-border bg-background flex items-center justify-between gap-2 rounded-md border px-3 py-2">
			<div className="flex min-w-0 flex-col gap-0.5">
				{row.label && <span className="text-muted-foreground text-xs">{row.label}</span>}
				<code className="text-foreground min-w-0 truncate font-mono text-sm">{row.url}</code>
			</div>
			<button
				type="button"
				onClick={() => detach(copy(row.url, m.setup_connect_address_word()))}
				className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-9 shrink-0 items-center justify-center rounded-sm transition-colors"
				aria-label={m.setup_connect_copy_address({ address: row.url })}
			>
				<CopyIcon copied={hasCopied} className="size-3.5" />
			</button>
		</li>
	);
}
