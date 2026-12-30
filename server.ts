// The domains on the server: the seeded list people change in Settings, and one domain's answer for the page.
import { allow, constant, defineFacet, deny } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { DomainsKind, HostApp } from "./contract.ts";
import { DomainsStore, serveStore } from "./store.ts";

const PERSON = constant(allow({ granted: [] }));
const NOT_A_PERSON = constant(deny("custom-domains: only a person's page asks what a domain opens"));

export default defineFacet((host) => {
	serveStore(host);
	thingServer(host, DomainsKind, {
		implement: ({ self }) => {
			const store = self.get(DomainsStore, {});
			return {
				pairs: () => store.pairs,
				fallback: () => store.fallback,
				pair: (pair, ctx) => store.pair(pair, ctx),
				unpair: (which, ctx) => store.unpair(which, ctx),
				setFallback: (which, ctx) => store.setFallback(which, ctx),
			};
		},
	});
	host.serve(
		HostApp,
		({ host: asked }, _principal, _admitted, self) => {
			const store = self.get(DomainsStore, {});
			return {
				app: self.derive([store.pairs], ([pairs]) => pairs.find((pair) => pair.host === asked)?.app ?? null),
				fallback: store.fallback,
			};
		},
		// Any signed-in person, a guest with no role in Pi too: they must land somewhere.
		{ admit: (_params, principal) => (principal.kind === "person" ? PERSON : NOT_A_PERSON) },
	);
});
