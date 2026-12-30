// The plugin's objects. `DomainsKind`: the one list of domains and the app each opens, in Pi's Settings; a Viewer of Pi
// reads it, an Admin changes it, agents get no tool. `HostApp`: one domain's answer, for every signed-in person, so a
// page never needs the list. Data only: every facet imports it.
import {
	arr,
	type IdOf,
	method,
	nul,
	obj,
	Server,
	type Static,
	union,
	ViewId,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { HOSTS_MAX, Host } from "@earendil-works/pi-roam/v1/public-address";
import { messages } from "./messages.ts";
import { domainsPlugin } from "./plugin.ts";

/** At most this many domains: as many as Public address allows. */
export const PAIRS_MAX = HOSTS_MAX;

/** A domain, as a browser sends it in `Host`, and the app it opens. */
export const Pair = obj({ host: Host, app: ViewId });
export type Pair = Static<typeof Pair>;

export const Pairs = arr(Pair, { max: PAIRS_MAX });

/** The domains: one list in Pi, made with the plugin. */
export const DomainsKind = domainsPlugin.thing("domains", {
	version: 1,
	seed: { name: "Custom Domains", input: {} },
	input: obj({}),
	state: { pairs: Pairs, fallback: ViewId },
	methods: {
		/** Makes `host` open `app`: a new domain at the end, or another app for one already there. */
		pair: method(Pair),
		/** Takes `host` out; it opens the fallback app then. */
		unpair: method(obj({ host: Host })),
		/** Makes `app` what every other domain opens. */
		setFallback: method(obj({ app: ViewId })),
	},
	ticks: {
		read: { label: messages.message("tickRead"), for: "people", gives: ["pairs", "fallback"], atLeast: viewer },
		// No rung: an Admin's, as Public address's.
		edit: { label: messages.message("tickEdit"), for: "people", gives: ["read", "pair", "unpair", "setFallback"] },
	},
});

export type DomainsId = IdOf<typeof DomainsKind>;

/** What `host` opens: its own app (`null`: it has none) and the fallback app. */
export const HostApp = domainsPlugin.remote("host-app", {
	version: 1,
	params: { host: Host },
	hostAddress: () => Server(),
	admission: obj({}),
	state: { app: union([ViewId, nul()]), fallback: ViewId },
});
