// The plugin's store: the domains and the fallback app, one document. It checks no caller: the things layer admits who
// may change it.
import {
	type FacetHost,
	hostNameOf,
	invalid,
	method,
	obj,
	type PiRoamPrincipal,
	ViewId,
} from "@earendil-works/pi-roam/v1";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import { Host } from "@earendil-works/pi-roam/v1/public-address";
import { PAIRS_MAX, Pair, Pairs } from "./contract.ts";
import { messages } from "./messages.ts";
import { DoorApp, domainsPlugin } from "./plugin.ts";

const Stored = domainsPlugin.document("domains", {
	schema: obj({ pairs: Pairs, fallback: ViewId }),
	version: 1,
	persist: true,
	checkpointWhen: () => true,
	initial: () => ({ pairs: [], fallback: HomeApp }),
});

export const DomainsStore = domainsPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		pairs: Pairs,
		fallback: ViewId,
		pair: method(Pair),
		unpair: method(obj({ host: Host })),
		setFallback: method(obj({ app: ViewId })),
	},
});

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(DomainsStore, (_params, self) => {
		const stored = self.document(Stored);
		return {
			pairs: self.derive([stored], ([{ pairs }]) => pairs),
			fallback: self.derive([stored], ([{ fallback }]) => fallback),
			pair: async ({ host, app }, ctx) => {
				// The schema lets a name through that no browser sends (`:443`, a port past 65535).
				if (hostNameOf(host) !== host)
					throw invalid("args", `custom-domains: ${JSON.stringify(host)} is no host name as a browser sends it`, {
						message: messages.message("notHost"),
					});
				refuseDoor(app);
				await stored.change((draft) => {
					const there = draft.pairs.find((pair) => pair.host === host);
					if (there !== undefined) {
						there.app = app;
						return;
					}
					if (draft.pairs.length >= PAIRS_MAX)
						throw invalid("args", `custom-domains: at most ${PAIRS_MAX} domains`, {
							message: messages.message("tooMany"),
						});
					draft.pairs.push({ host, app });
				}, ctx);
				return null;
			},
			unpair: async ({ host }, ctx) => {
				await stored.change((draft) => {
					draft.pairs = draft.pairs.filter((pair) => pair.host !== host);
				}, ctx);
				return null;
			},
			setFallback: async ({ app }, ctx) => {
				refuseDoor(app);
				await stored.change((draft) => {
					draft.fallback = app;
				}, ctx);
				return null;
			},
		};
	});
}

/** The door only sends people on: a domain that opens it would go nowhere. */
function refuseDoor(app: ViewId): void {
	if (app === DoorApp)
		throw invalid("args", "custom-domains: a domain can't open the routing app itself", {
			message: messages.message("notDoor"),
		});
}
